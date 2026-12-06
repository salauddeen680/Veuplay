"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import {
  Ticket,
  Home,
  LayoutDashboard,
  LogOut,
  User,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import AuthModal from "./AuthModal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Navbar() {
  const { user, userProfile, isAdmin, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/my-passes", label: "My Passes", icon: Ticket },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: LayoutDashboard }] : []),
  ];

  const initials = (userProfile?.name || user?.email || "V")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <nav
        className={`sticky top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#0A0A0F]/90 backdrop-blur-xl border-b border-white/10"
            : "bg-gradient-to-b from-black/80 to-transparent"
        }`}
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/logo.png"
              alt="VEU"
              className="h-9 w-9 rounded-lg object-cover border border-white/10 shadow-[0_0_12px_rgba(229,9,20,0.25)]"
            />
            <span className="text-xl leading-none tracking-wide">
              <span className="text-white font-extrabold">VEU</span><span className="text-[#E50914] font-extrabold">Play</span>
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/40 text-[11px] font-bold px-2 py-0.5">
              Ticket9
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === l.href
                    ? "text-white bg-white/10"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 rounded-full focus:outline-none focus:ring-2 focus:ring-[#E50914]">
                    <Avatar className="h-9 w-9 border border-white/20">
                      <AvatarImage src={userProfile?.photoURL || user.photoURL} />
                      <AvatarFallback className="bg-[#1a1a24] text-white text-xs">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="bg-[#141420] border-white/10 text-white"
                >
                  <DropdownMenuLabel className="text-xs text-zinc-400">
                    {user.email}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-white/10" />
                  {navLinks.map((l) => (
                    <DropdownMenuItem
                      key={l.href}
                      onClick={() => router.push(l.href)}
                      className="md:hidden cursor-pointer"
                    >
                      <l.icon className="h-4 w-4 mr-2" /> {l.label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem
                    onClick={() => router.push("/my-passes")}
                    className="cursor-pointer"
                  >
                    <Ticket className="h-4 w-4 mr-2" /> My Passes
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem
                      onClick={() => router.push("/admin")}
                      className="cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4 mr-2" /> Admin Panel
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="bg-white/10" />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="cursor-pointer text-red-400 focus:text-red-300"
                  >
                    <LogOut className="h-4 w-4 mr-2" /> Log Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                onClick={() => setShowAuthModal(true)}
                className="bg-[#E50914] hover:bg-[#c40810] text-white font-semibold rounded-lg px-4"
              >
                <User className="h-4 w-4 mr-1.5" /> Login
              </Button>
            )}

            {/* Mobile menu toggle */}
            <button
              className="md:hidden p-2 text-zinc-300"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile nav dropdown */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0A0A0F]/95 backdrop-blur-xl px-4 py-3 space-y-1">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  pathname === l.href
                    ? "bg-white/10 text-white"
                    : "text-zinc-400"
                }`}
              >
                <l.icon className="h-4 w-4" /> {l.label}
              </Link>
            ))}
          </div>
        )}
      </nav>

      <AuthModal open={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  );
}
