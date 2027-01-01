import { handlePreview } from "@/lib/reviewer-reservations.mjs"
export const dynamic = "force-dynamic"
export function GET(request: Request) { return handlePreview(request, "legacy") }
export function POST(request: Request) { return handlePreview(request, "legacy") }
