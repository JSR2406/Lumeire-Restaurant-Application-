// Live Teable access is deliberately disabled in this reviewer release.
// Restore only through a reviewed, server-side adapter after credential rotation,
// access control, tenancy, transaction and timeout requirements are verified.
const disabled = async () => { throw new Error("Live Teable access is disabled.") }
export const getDishes = disabled
export const getFeaturedDishes = disabled
export const getEvents = disabled
export const getReservation = disabled
export const createReservation = disabled
export const confirmReservation = disabled
