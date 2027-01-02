import test from "node:test"
import assert from "node:assert/strict"
import { createPreviewStore, createHandlers } from "../lib/reviewer-reservations.mjs"
import { randomUUID } from "node:crypto"
const origin = "http://preview.test"
const fixed = Date.parse("2027-01-01T09:00:00Z")
function fixture() {
  let now = fixed
  const handle = createHandlers(createPreviewStore(() => now), true)
  const req = (operation, cookie, body, opts = {}) => handle(new Request(origin + "/api/preview" + (opts.query || ""), {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { "content-type": "application/json", origin }), ...opts.headers },
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  }), operation)
  async function open() {
    const res = await req("dates"); assert.equal(res.status, 200)
    const raw = res.headers.get("set-cookie"); assert.match(raw, /HttpOnly; SameSite=Strict; Path=\/api; Max-Age=3600; Secure/)
    return raw.split(";")[0]
  }
  return { req, open, advance: ms => { now += ms } }
}
const selection = (patch = {}) => ({ date: "2027-01-01", timeSlot: "10:00", numberOfGuests: 10, requestId: randomUUID(), ...patch })
test("schedule validates date, past, closure, and opening hours", async () => {
  const f = fixture(), c = await f.open()
  const dates = await (await f.req("dates", c)).json()
  assert.equal(dates.dates[0].date, "2027-01-01")
  assert.ok(!dates.dates.some(d => d.date === "2027-01-04"))
  for (const date of ["2027-01-04", "2027-02-30", "2026-12-31", "2027-04-02"]) {
    assert.equal((await f.req("slots", c, undefined, { query: "?date=" + date })).status, 400)
  }
  const fri = await (await f.req("slots", c, undefined, { query: "?date=2027-01-01" })).json()
  assert.equal(fri.slots[0].time, "10:00"); assert.equal(fri.slots.at(-1).time, "22:00")
  const tue = await (await f.req("slots", c, undefined, { query: "?date=2027-01-05" })).json()
  assert.equal(tue.slots.at(-1).time, "21:00")
})
test("capacity conflict, idempotency and removal release without replay resurrection", async () => {
  const f = fixture(), c = await f.open(), body = selection({ numberOfGuests: 20 })
  const first = await f.req("reserve", c, body); assert.equal(first.status, 201)
  const record = (await first.json()).reservation
  for (let i=0;i<2;i++) {
    const replay = await f.req("reserve", c, body); assert.equal(replay.status, 200)
    assert.equal((await replay.json()).reservation.id, record.id)
  }
  assert.equal((await f.req("reserve", c, selection())).status, 409)
  assert.equal((await f.req("reserve", c, { ...body, numberOfGuests: 19 })).status, 409)
  assert.equal((await f.req("remove", c, { id: record.id })).status, 200)
  assert.equal((await f.req("remove", c, { id: record.id })).status, 200)
  assert.equal((await (await f.req("reserve", c, body)).json()).reservation.status, "removed")
  assert.equal((await f.req("reserve", c, selection({ numberOfGuests:20 }))).status, 201)
})
test("separate browser capability cannot list or remove another hold", async () => {
  const f = fixture(), a = await f.open(), b = await f.open()
  const record = (await (await f.req("reserve", a, selection())).json()).reservation
  assert.deepEqual((await (await f.req("list", b)).json()).reservations, [])
  assert.equal((await f.req("remove", b, { id:record.id })).status, 404)
  assert.equal((await f.req("list")).status, 401)
  assert.equal((await f.req("list", "lumiere_preview=" + "a".repeat(64))).status, 401)
  assert.equal((await f.req("reserve", b, selection({ numberOfGuests:20 }))).status, 201)
  f.advance(3600_001); assert.equal((await f.req("list", a)).status, 401)
})
test("reject malicious or invalid fields, third party origin, oversized and legacy actions", async () => {
  const f = fixture(), c = await f.open()
  for (const body of [selection({ email:"fake@example.test" }), selection({ numberOfGuests:0 }), selection({numberOfGuests:1.5}), selection({numberOfGuests:21}), selection({numberOfGuests:"2"}), selection({ timeSlot:"23:00" }), selection({ date:"2027-01-04" }), selection({ requestId:"bad" }), []]) {
    assert.equal((await f.req("reserve", c, body)).status,400)
  }
  assert.equal((await f.req("reserve", c, selection(), {headers:{origin:"https://third-party.test"}})).status,403)
  assert.equal((await f.req("reserve", c, selection(), {headers:{"content-type":"text/plain"}})).status,415)
  assert.equal((await f.req("reserve", c, " ".repeat(3000))).status,413)
  assert.equal((await f.req("reserve", c, "{")).status,400)
  assert.equal((await f.req("legacy", c)).status,410)
  assert.equal((await f.req("legacy", c, {id:"untrusted"})).status,410)
  assert.deepEqual((await (await f.req("list",c)).json()).reservations, [])
})
test("simultaneous holds cannot oversubscribe in one process", async () => {
  const f = fixture(), c = await f.open()
  const res = await Promise.all(Array.from({length:5},()=>f.req("reserve",c,selection({numberOfGuests:6}))))
  assert.equal(res.filter(r=>r.status===201).length,3)
  assert.equal(res.filter(r=>r.status===409).length,2)
})
test("bounded record count includes cancelled tombstones", async () => {
  const f=fixture(), c=await f.open()
  for(let i=0;i<50;i++){
    const result=await f.req("reserve",c,selection({numberOfGuests:1}));assert.equal(result.status,201)
    const id=(await result.json()).reservation.id
    assert.equal((await f.req("remove",c,{id})).status,200)
  }
  assert.equal((await f.req("reserve",c,selection())).status,409)
})

test("duplicate capability cookies and exact expiry fail closed without mutating other workspaces", async () => {
  const f = fixture(), a = await f.open(), b = await f.open()
  const payload = selection({date:"2027-01-02"})
  assert.equal((await f.req("reserve", a + "; " + b, payload)).status, 401)
  assert.deepEqual((await (await f.req("list", a)).json()).reservations, [])
  assert.deepEqual((await (await f.req("list", b)).json()).reservations, [])
  f.advance(3599_999)
  const beforeExpiry = await f.req("reserve", a, payload)
  assert.equal(beforeExpiry.status, 201)
  f.advance(1)
  assert.equal((await f.req("reserve", a, payload)).status, 401)
  assert.equal((await f.req("list", a)).status, 401)
  const fresh = await f.open()
  assert.notEqual(fresh, a)
  assert.deepEqual((await (await f.req("list", fresh)).json()).reservations, [])
})
