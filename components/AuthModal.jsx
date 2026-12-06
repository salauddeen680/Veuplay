"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/AuthContext";
import { Mail, Lock, User as UserIcon, Chrome, Loader2 } from "lucide-react";

export default function AuthModal({ open, onClose }) {
  const {
    loginWithEmail,
    signupWithEmail,
    loginWithGoogle,
    resetPassword,
  } = useAuth();
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reset = () => {
    setError("");
    setNotice("");
    setPassword("");
  };

  const switchMode = (m) => {
    setMode(m);
    reset();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "login") {
        await loginWithEmail(email.trim(), password);
        onClose();
      } else {
        if (!name.trim()) {
          setError("Please enter your name.");
          setBusy(false);
          return;
        }
        await signupWithEmail(email.trim(), password, name.trim());
        onClose();
      }
    } catch (err) {
      const msg = err?.message || "Something went wrong.";
      setError(
        msg.includes("auth/invalid-credential")
          ? "Incorrect email or password."
          : msg.includes("auth/email-already-in-use")
          ? "This email is already registered. Try logging in."
          : msg.includes("auth/weak-password")
          ? "Password must be at least 6 characters."
          : msg.replace("Firebase: ", "")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setBusy(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      setError(err?.message?.replace("Firebase: ", "") || "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      setError("Enter your email first to reset password.");
      return;
    }
    try {
      await resetPassword(email.trim());
      setNotice("Password reset email sent. Check your inbox.");
    } catch {
      setError("Could not send reset email.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-[#101018] border-white/10 text-white max-w-[95vw] sm:max-w-md rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5 mb-1">
            <img
              src="/logo.png"
              alt="VEU"
              className="h-9 w-9 rounded-lg object-cover border border-white/10 shadow-[0_0_12px_rgba(229,9,20,0.3)]"
            />
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold"><span className="text-white">VEU</span><span className="text-[#E50914]">Play</span></span>
              <span className="inline-flex items-center rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/40 text-[11px] font-bold px-2 py-0.5">Ticket9</span>
            </div>
          </div>
          <DialogTitle className="text-2xl font-bold">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </DialogTitle>
          <DialogDescription className="text-zinc-400">
            {mode === "login"
              ? "Log in to manage your Ticket9 passes."
              : "Sign up to buy Ticket9 passes and start watching."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name" className="text-zinc-300 text-xs">
                Name
              </Label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <Input
                  id="auth-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-zinc-600"
                  autoComplete="name"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-email" className="text-zinc-300 text-xs">
              Email
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <Input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-zinc-600"
                autoComplete="email"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="auth-pass" className="text-zinc-300 text-xs">
              Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <Input
                id="auth-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-zinc-600"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
              {notice}
            </p>
          )}

          <Button
            type="submit"
            disabled={busy}
            className="w-full bg-[#E50914] hover:bg-[#c40810] text-white font-semibold rounded-lg"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === "login" ? (
              "Log In"
            ) : (
              "Sign Up"
            )}
          </Button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-xs text-zinc-500">or</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogle}
            disabled={busy}
            className="w-full bg-white/5 border-white/15 text-white hover:bg-white/10 rounded-lg"
          >
            <Chrome className="h-4 w-4 mr-2" /> Continue with Google
          </Button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => switchMode(mode === "login" ? "signup" : "login")}
              className="text-[#F59E0B] hover:underline"
            >
              {mode === "login"
                ? "New here? Create account"
                : "Already have an account? Log in"}
            </button>
            {mode === "login" && (
              <button
                type="button"
                onClick={handleReset}
                className="text-zinc-400 hover:text-zinc-200"
              >
                Forgot password?
              </button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
