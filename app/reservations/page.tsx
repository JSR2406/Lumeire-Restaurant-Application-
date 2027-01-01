import ReservationForm from "@/components/reservation-form"
export default function ReservationsPage() {
  return <main className="max-w-4xl mx-auto pt-28 pb-20 px-5">
    <h1 className="text-4xl font-serif mb-4">Reservation reviewer preview</h1>
    <p className="mb-6 text-muted-foreground">Synthetic UTC schedule only. Tuesday–Thursday 10:00–22:00; Friday–Sunday 10:00–23:00. Monday closed. Hourly seating windows, up to 20 demo guests per window, within 90 days.</p>
    <ReservationForm />
  </main>
}
