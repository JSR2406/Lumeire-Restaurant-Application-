"use client"
import { useEffect, useState } from "react"
type Hold = { id: string; date: string; timeSlot: string; numberOfGuests: number; status: "held" | "removed" }
type Slot = { time: string; remaining: number }
type DateOption = { date: string; formattedDate: string }
async function request(path: string, init?: RequestInit) {
  const response = await fetch(path, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) })
  const data = await response.json()
  if (!response.ok || data.mode !== "synthetic-preview") throw new Error(data.error || "Preview unavailable.")
  return data
}
export default function ReservationForm() {
  const [dates, setDates] = useState<DateOption[]>([])
  const [slots, setSlots] = useState<Slot[]>([])
  const [holds, setHolds] = useState<Hold[]>([])
  const [date, setDate] = useState("")
  const [time, setTime] = useState("")
  const [guests, setGuests] = useState(1)
  const [requestId, setRequestId] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [ready, setReady] = useState(false)
  async function refresh() { setHolds((await request("/api/reservations")).reservations) }
  useEffect(() => { let active = true; (async () => {
    try { const data = await request("/api/available-dates"); if (!active) return; setDates(data.dates); await refresh(); if (active) setReady(true) }
    catch { if (active) setMessage("Unable to start preview. Reload to retry.") }
  })(); return () => { active = false } }, [])
  useEffect(() => { let active = true; setSlots([]); setTime(""); setRequestId(""); if (date) {
    request("/api/reservation-slots?date=" + encodeURIComponent(date)).then(data => { if (active) setSlots(data.slots) }).catch(() => { if (active) setMessage("Unable to load slots.") })
  } return () => { active = false } }, [date])
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (busy) return; setBusy(true); setMessage("")
    const id = requestId || crypto.randomUUID(); setRequestId(id)
    try {
      const data = await request("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, timeSlot: time, numberOfGuests: guests, requestId: id }) })
      setMessage(data.reservation.status === "removed" ? "This earlier preview hold was removed." : "Synthetic hold recorded. No real reservation or email was created.")
      await refresh(); setSlots((await request("/api/reservation-slots?date=" + encodeURIComponent(date))).slots)
      setRequestId(""); setTime("")
    } catch (err) { setMessage(err instanceof Error ? err.message : "Preview unavailable.") } finally { setBusy(false) }
  }
  async function remove(id: string) {
    if (busy) return; setBusy(true)
    try { await request("/api/reservations", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }); await refresh()
      if (date) setSlots((await request("/api/reservation-slots?date=" + encodeURIComponent(date))).slots)
      setMessage("Synthetic hold removed.")
    } catch (err) { setMessage(err instanceof Error ? err.message : "Preview unavailable.") } finally { setBusy(false) }
  }
  return <section className="border rounded p-5 space-y-5">
    <p role="status" className="font-semibold">Demo only. No real booking, payment, customer information or email. Holds are isolated to this temporary browser workspace and expire after one hour or restart.</p>
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={!ready || busy} className="space-y-4">
        <label htmlFor="preview-date" className="block">Preview date</label>
        <select id="preview-date" required value={date} onChange={e => setDate(e.target.value)} className="block border p-2 w-full bg-background"><option value="">Choose date</option>{dates.map(d => <option key={d.date} value={d.date}>{d.formattedDate}</option>)}</select>
        <label htmlFor="preview-time" className="block">Seating time (UTC)</label>
        <select id="preview-time" required value={time} onChange={e => { setTime(e.target.value); setRequestId("") }} className="block border p-2 w-full bg-background"><option value="">Choose time</option>{slots.map(s => <option key={s.time} value={s.time} disabled={s.remaining < guests}>{s.time} · {s.remaining} synthetic seats left</option>)}</select>
        <label htmlFor="preview-guests" className="block">Number of synthetic guests</label>
        <input id="preview-guests" required type="number" min="1" max="20" value={guests} onChange={e => { setGuests(Number(e.target.value)); setRequestId("") }} className="block border p-2 w-full" />
        <button className="bg-primary text-primary-foreground px-5 py-3" disabled={!date || !time || !Number.isInteger(guests) || guests < 1 || guests > 20}>Create synthetic hold</button>
      </fieldset>
    </form>
    <p role="status">{message}</p>
    <h2 className="text-xl font-serif">This workspace's preview holds</h2>
    {holds.length === 0 && <p>No synthetic holds yet.</p>}
    <ul className="space-y-3">{holds.map(hold => <li key={hold.id} className="border p-3">
      {hold.date} · {hold.timeSlot} UTC · {hold.numberOfGuests} guests · {hold.status === "held" ? "Synthetic hold" : "Removed"}
      {hold.status === "held" && <button type="button" disabled={busy} className="block underline mt-2" onClick={() => remove(hold.id)}>Remove preview hold</button>}
    </li>)}</ul>
  </section>
}
