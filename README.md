# Lumière restaurant reviewer preview

This draft is a synthetic prototype, not a restaurant booking or ordering system. All active Teable, external writes, email, analytics/error reporting and private-record retrieval paths are disabled. The previously committed credential bootstrap was removed from current source; because historical Git exposure remains, revoke/rotate that credential and review provider logs before any future integration. Do not reuse it.

## Preview
- Date/time: UTC, Tue–Thu 10–22, Fri–Sun 10–23, closed Monday; starts hourly, one-hour windows, future slots within 90 days.
- 20 synthetic seats per slot, independent temporary browser capability workspace; no name, phone, email, payment, provider IDs or real availability. HttpOnly Strict cookie (Secure in production), 1h non-renewing expiry.
- Replay key bound to the selection; exact repeat does not create a second hold; changed selection with same key conflicts. Removal releases capacity and keeps a tombstone so an old replay cannot recreate a hold. 50 records/workspace, 256 workspaces/process, 2 KiB JSON and 5s read deadline.
- No real confirmation, order or payment. Process-local ephemeral state only: does not guarantee cross-process persistence or capacity, authentication, durable idempotency, actual table inventory, availability, abuse controls, trusted proxy-origin handling (set PREVIEW_ORIGIN to the exact reviewed HTTPS public origin if a proxy terminates TLS), provider security or regulatory compliance. Do not deploy as production. Require durable transactional storage, real auth, restaurant-local hours/timezone and operator confirmation before implementing real bookings.

Run `npm ci --ignore-scripts`, `npm test`, `npm run build`, then `npm run test:smoke` (local built Next server on loopback port 17281). Tests use fixed time and synthetic request fixtures only. Existing schema/docs/email templates are historical references, not connected.

Dependency audit: Next 16.5.3 and exact compatible transitive pins; unused analytics, Zod and resolver dependencies removed. Fresh unsuppressed npm audit reported 0 vulnerabilities at review time; this is not proof of application security. Full tests, typechecked build and loopback smoke rerun on the patched lockfile.
