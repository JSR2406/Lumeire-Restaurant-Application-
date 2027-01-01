import assert from "node:assert/strict"
import { spawn } from "node:child_process"
const origin = "http://127.0.0.1:17281"
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "17281"], {
  stdio: "ignore", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", PREVIEW_ORIGIN: "" },
})
try {
  let ready = false
  for (let i = 0; i < 40; i++) {
    if (child.exitCode !== null) throw new Error("Local preview server failed to start")
    try { if ((await fetch(origin + "/reservations")).ok) { ready = true; break } } catch {}
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  assert.ok(ready)
  const open = async () => {
    const r = await fetch(origin + "/api/available-dates"); assert.equal(r.status, 200)
    return { cookie: r.headers.get("set-cookie").split(";")[0], dates: (await r.json()).dates }
  }
  const a = await open(), b = await open()
  const query = await fetch(origin + "/api/reservation-slots?date=" + a.dates[0].date, { headers: { cookie: a.cookie } })
  assert.equal(query.status, 200)
  const slot = (await query.json()).slots[0]
  const req = (method, cookie, body) => fetch(origin + "/api/reservations", {
    method, headers: { cookie, origin, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const payload = { date: a.dates[0].date, timeSlot: slot.time, numberOfGuests: 20, requestId: crypto.randomUUID() }
  const first = await req("POST", a.cookie, payload); assert.equal(first.status, 201)
  const id = (await first.json()).reservation.id
  assert.equal((await req("POST", a.cookie, payload)).status, 200)
  assert.equal((await req("POST", a.cookie, { ...payload, requestId: crypto.randomUUID() })).status, 409)
  assert.deepEqual((await (await req("GET", b.cookie)).json()).reservations, [])
  assert.equal((await req("DELETE", b.cookie, { id })).status, 404)
  assert.equal((await req("DELETE", a.cookie, { id })).status, 200)
  assert.equal((await fetch(origin + "/api/confirm-reservation?id=placeholder")).status, 410)
  console.log("PASS: actual local Next routes share scoped preview state; replay, conflict, removal and legacy disable verified.")
} finally { child.kill("SIGTERM") }
