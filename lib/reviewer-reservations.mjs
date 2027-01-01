
import { randomBytes, randomUUID } from "node:crypto"

const DAY = 86_400_000
const TTL = 60 * 60 * 1000
const MAX_WORKSPACES = 256
const MAX_RECORDS = 50
const CAPACITY = 20
const COOKIE = "lumiere_preview"
const KEY = /^[a-f0-9]{64}$/
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
class PreviewError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
const fail = (status, message) => { throw new PreviewError(status, message) }
const dateString = ms => new Date(ms).toISOString().slice(0, 10)
const hours = date => {
  const day = new Date(date + "T00:00:00Z").getUTCDay()
  if (day === 1) return []
  const close = day === 0 || day >= 5 ? 23 : 22
  // One-hour non-overlapping synthetic seating windows.
  return Array.from({ length: close - 10 }, (_, i) => String(i + 10).padStart(2, "0") + ":00")
}
function dateIsValid(date, now) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const ms = Date.parse(date + "T00:00:00Z")
  if (!Number.isFinite(ms) || dateString(ms) !== date) return false
  const today = Date.parse(dateString(now) + "T00:00:00Z")
  return ms >= today && ms <= today + 90 * DAY && hours(date).length > 0
}
function futureSlot(date, time, now) {
  return Date.parse(date + "T" + time + ":00Z") > now
}
const exact = (body, keys) => body && typeof body === "object" && !Array.isArray(body) &&
  Object.keys(body).length === keys.length && keys.every(key => Object.hasOwn(body, key))

export function createPreviewStore(clock = Date.now) {
  const workspaces = new Map()
  function workspace(token, create = false) {
    const now = clock()
    for (const [key, item] of workspaces) if (item.expires <= now) workspaces.delete(key)
    if (typeof token === "string" && KEY.test(token) && workspaces.has(token)) {
      return { key: token, item: workspaces.get(token), created: false }
    }
    if (!create) fail(401, "Preview expired. Reload to start a new workspace.")
    if (workspaces.size >= MAX_WORKSPACES) fail(503, "Preview is at capacity. Try later.")
    const key = randomBytes(32).toString("hex")
    const item = { expires: now + TTL, records: new Map(), requests: new Map() }
    workspaces.set(key, item)
    return { key, item, created: true }
  }
  function dates() {
    const now = clock()
    const start = Date.parse(dateString(now) + "T00:00:00Z")
    return Array.from({ length: 91 }, (_, i) => dateString(start + i * DAY))
      .filter(date => dateIsValid(date, now) && hours(date).some(time => futureSlot(date, time, now)))
  }
  function slots(item, date) {
    const now = clock()
    if (!dateIsValid(date, now)) fail(400, "Choose an open preview date within 90 days.")
    return hours(date).filter(time => futureSlot(date, time, now)).map(time => {
      const used = [...item.records.values()].filter(r => r.date === date && r.timeSlot === time && r.status === "held")
        .reduce((sum, r) => sum + r.numberOfGuests, 0)
      return { time, remaining: CAPACITY - used }
    })
  }
  function reserve(item, body) {
    if (!exact(body, ["date", "timeSlot", "numberOfGuests", "requestId"]) ||
      typeof body.requestId !== "string" || !UUID.test(body.requestId) ||
      !Number.isInteger(body.numberOfGuests) || body.numberOfGuests < 1 || body.numberOfGuests > CAPACITY ||
      typeof body.timeSlot !== "string" || !/^\d{2}:00$/.test(body.timeSlot) ||
      typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      fail(400, "Only a preview date, hourly time, 1–20 guests and request ID are accepted.")
    }
    const fingerprint = JSON.stringify([body.date, body.timeSlot, body.numberOfGuests])
    const old = item.requests.get(body.requestId)
    if (old) {
      if (old.fingerprint !== fingerprint) fail(409, "Request ID already used for different selections.")
      return { reservation: { ...item.records.get(old.id) }, replay: true }
    }
    const slot = slots(item, body.date).find(s => s.time === body.timeSlot)
    if (!slot) fail(400, "Choose an available future seating time.")
    if (slot.remaining < body.numberOfGuests) fail(409, "Not enough synthetic seats remain.")
    if (item.records.size >= MAX_RECORDS) fail(409, "Preview workspace record limit reached.")
    const record = { id: randomUUID(), date: body.date, timeSlot: body.timeSlot, numberOfGuests: body.numberOfGuests, status: "held" }
    item.records.set(record.id, record)
    item.requests.set(body.requestId, { fingerprint, id: record.id })
    return { reservation: { ...record }, replay: false }
  }
  function remove(item, body) {
    if (!exact(body, ["id"]) || typeof body.id !== "string" || !UUID.test(body.id)) fail(400, "A preview ID is required.")
    const record = item.records.get(body.id)
    if (!record) fail(404, "Preview hold not found.")
    record.status = "removed"
    return { ...record }
  }
  function list(item) { return [...item.records.values()].map(record => ({ ...record })) }
  return { workspace, dates, slots, reserve, remove, list }
}

const globalKey = Symbol.for("lumiere.synthetic.preview.v1")
const store = globalThis[globalKey] ??= createPreviewStore()
function cookieFrom(request) {
  const matches = (request.headers.get("cookie") || "").split(";").map(v => v.trim())
    .filter(v => v.startsWith(COOKIE + "="))
  return matches.length === 1 ? matches[0].slice(COOKIE.length + 1) : null
}
async function bodyFrom(request) {
  const requestUrl = new URL(request.url)
  // Next may normalize its internal URL hostname. Compare the browser Origin
  // against the actual Host plus transport scheme (or an explicitly configured
  // trusted public origin for a reverse-proxy reviewer).
  const host = request.headers.get("host") || requestUrl.host
  const expectedOrigin = process.env.PREVIEW_ORIGIN || requestUrl.protocol + "//" + host
  if (request.headers.get("origin") !== expectedOrigin) fail(403, "Same-origin preview requests only.")
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") fail(415, "JSON required.")
  if (!request.body) fail(400, "JSON body required.")
  const reader = request.body.getReader()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let bytes = 0, text = ""
  const end = Date.now() + 5000
  try {
    while (true) {
      let timeout
      const chunk = await Promise.race([reader.read(), new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new PreviewError(408, "Preview request timed out.")), Math.max(0, end - Date.now()))
      })]).finally(() => clearTimeout(timeout))
      if (chunk.done) break
      bytes += chunk.value.byteLength
      if (bytes > 2048) fail(413, "Preview body too large.")
      text += decoder.decode(chunk.value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } catch (err) {
    void reader.cancel().catch(() => {})
    if (err instanceof PreviewError) throw err
    fail(400, "Invalid JSON body.")
  } finally { reader.releaseLock() }
}
const response = (data, status = 200, cookie = undefined) => Response.json({ mode: "synthetic-preview", ...data }, {
  status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", ...(cookie ? { "Set-Cookie": cookie } : {}) },
})
export function createHandlers(engine = store, secure = process.env.NODE_ENV === "production") {
  return async function handle(request, operation) {
    try {
      if (operation === "legacy") return response({ error: "Real confirmations are disabled." }, 410)
      const { key, item, created } = engine.workspace(cookieFrom(request), operation === "dates")
      if (operation === "dates") {
        return response({ dates: engine.dates().map(date => ({ date, formattedDate: date + " (UTC)" })) }, 200,
          created ? COOKIE + "=" + key + "; HttpOnly; SameSite=Strict; Path=/api; Max-Age=3600" + (secure ? "; Secure" : "") : undefined)
      }
      if (operation === "slots") return response({ slots: engine.slots(item, new URL(request.url).searchParams.get("date")) })
      if (operation === "list") return response({ reservations: engine.list(item) })
      if (operation === "reserve") {
        const body = await bodyFrom(request)
        const current = engine.workspace(key).item
        const result = engine.reserve(current, body)
        return response(result, result.replay ? 200 : 201)
      }
      if (operation === "remove") {
        const body = await bodyFrom(request)
        return response({ reservation: engine.remove(engine.workspace(key).item, body) })
      }
      return response({ error: "Unsupported preview operation." }, 404)
    } catch (err) {
      return err instanceof PreviewError ? response({ error: err.message }, err.status) : response({ error: "Preview unavailable." }, 500)
    }
  }
}
export const handlePreview = createHandlers()
