import type React from "react"
import type { Metadata } from "next"
import { Toaster } from "@/components/ui/toaster"
import "./globals.css"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"

export const metadata: Metadata = {
  title: "Lumière | Fine Dining Experience",
  description:
    "Celebrating the grand Art Deco tradition with exceptional cuisine. Synthetic restaurant reviewer demonstration.",
    generator: 'v0.app'
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <Navigation />
        <p className="text-center bg-secondary text-secondary-foreground py-2 px-4 mt-20 text-sm">Fictional reviewer preview · No bookings, orders or payments</p>
        {children}
        <Footer />
        <Toaster />

      </body>
    </html>
  )
}
