import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import ToastProvider from "@/components/ToastProvider";
import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/lib/AuthContext";

export const metadata = {
  title: "VeuPlay — Trending Movies Only",
  description:
    "Pay-Per-View OTT streaming. Watch trending movies starting at ₹9 with Ticket9 rental passes.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  themeColor: "#0A0A0F",
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    viewportFit: "cover",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#0A0A0F" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="icon" href="/logo.png" />
        <link rel="apple-touch-icon" href="/logo.png" />
      </head>
      <body className="min-h-screen bg-[#0A0A0F] text-white antialiased">
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <main
              className="min-h-[calc(100vh-4rem)]"
              style={{
                paddingTop: "env(safe-area-inset-top)",
                paddingBottom: "env(safe-area-inset-bottom)",
              }}
            >
              {children}
            </main>
            <footer className="border-t border-white/5 py-6 text-center text-xs text-zinc-600">
              <span className="text-white font-extrabold tracking-wide">VEU</span><span className="text-[#E50914] font-extrabold">Play</span><span className="mx-1.5 text-zinc-700">•</span>Trending Movies Only — Watch Starting at ₹9
            </footer>
            <Toaster />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
