# Lumeire · Restaurant Web Application

A Next.js restaurant experience with menu, event and reservation routes. The implementation includes API routes and a documented Teable reservation configuration.

`Next.js` · `React` · `TypeScript` · `Tailwind CSS` · `Teable integration`

[Hosted preview](https://lumeire-restaurant-application.vercel.app)

## Engineering map

| Path | Role |
| --- | --- |
| [`app/menu/`](app/menu) and [`app/events/`](app/events) | Menu and event views |
| [`app/reservations/`](app/reservations) and [`app/confirm-reservation/`](app/confirm-reservation) | Reservation journeys |
| [`app/api/`](app/api) | Server-side route handlers |
| [`components/`](components) and [`lib/`](lib) | Shared UI and utility modules |
| [`docs/teable-setup-guide.md`](docs/teable-setup-guide.md) | Reservation-table and email automation setup |

## Local development

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Use `npm run lint` and `npm run build` to inspect the current lint/build status. Configure Teable with a separate test account and test recipients; this guide does not verify any live booking or email delivery.

## Contributing

Review the implementation before proposing changes. Keep changes scoped to reservation routes, validation, UI, or documented integration setup, include a reproducible example or validation step, and submit a pull request against the default branch. Never commit credentials or real user data.
