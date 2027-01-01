export function GET() { return Response.json({ mode: "synthetic-preview", success: true, events: [], total: 0 }, { headers: { "Cache-Control": "no-store" } }) }
