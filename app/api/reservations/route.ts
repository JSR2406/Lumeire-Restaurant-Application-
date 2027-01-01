import { handlePreview } from "@/lib/reviewer-reservations.mjs"
export const dynamic = "force-dynamic"
export function GET(request: Request) { return handlePreview(request, "list") }
export function POST(request: Request) { return handlePreview(request, "reserve") }
export function DELETE(request: Request) { return handlePreview(request, "remove") }
