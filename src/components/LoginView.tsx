"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock, LogIn, ShieldCheck } from "lucide-react";
import type { TeamUser } from "@/types/ticket";

interface LoginViewProps {
  teammates: TeamUser[];
  onLoginSuccess: (user: TeamUser) => void;
}

export function LoginView({ teammates, onLoginSuccess }: LoginViewProps) {
  const [selectedEmail, setSelectedEmail] = useState<string>(
    teammates[0]?.email ?? ""
  );
  const [customEmail, setCustomEmail] = useState<string>("");
  const [pin, setPin] = useState<string>("");
  const [showPin, setShowPin] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  const effectiveEmail =
    teammates.length > 0 && selectedEmail !== "__other__"
      ? selectedEmail
      : customEmail;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const emailToUse = effectiveEmail.trim();
    const pinToUse = pin.trim();

    if (!emailToUse) {
      setError("Please select or enter your teammate email.");
      return;
    }
    if (!pinToUse) {
      setError("Please enter your PIN.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailToUse, pin: pinToUse }),
      });

      const data = (await res.json()) as { user?: TeamUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || "Sign-in failed. Check your email and PIN.");
        return;
      }

      onLoginSuccess(data.user);
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-slate-100 via-white to-blue-50">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
        <div className="bg-[#3A57A8] px-6 py-6 text-white">
          <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#DDE02A] mb-2">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>TBI-GEU Support Portal</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight">
            Intern Query Resolution
          </h1>
          <p className="text-sm text-blue-100 mt-1">
            Winter Internship Program 2026 &bull; Teammate Sign In
          </p>
        </div>
        <div className="h-1 bg-[#DDE02A]" />

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          {teammates.length > 0 ? (
            <div className="space-y-1.5">
              <label
                htmlFor="teammate-select"
                className="block text-sm font-medium text-slate-700"
              >
                Teammate
              </label>
              <select
                id="teammate-select"
                name="teammate"
                value={selectedEmail}
                onChange={(e) => {
                  setSelectedEmail(e.target.value);
                  setError("");
                }}
                className="w-full min-h-12 px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8] focus:border-[#3A57A8]"
              >
                {teammates.map((t) => (
                  <option key={t.email} value={t.email}>
                    {t.name} ({t.email})
                  </option>
                ))}
                <option value="__other__">Other email...</option>
              </select>
              {selectedEmail !== "__other__" ? (
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={selectedEmail}
                  readOnly
                  tabIndex={-1}
                  aria-hidden="true"
                  className="sr-only"
                />
              ) : null}
            </div>
          ) : null}

          {(teammates.length === 0 || selectedEmail === "__other__") && (
            <div className="space-y-1.5">
              <label
                htmlFor="teammate-email"
                className="block text-sm font-medium text-slate-700"
              >
                Teammate Email
              </label>
              <input
                id="teammate-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={customEmail}
                onChange={(e) => {
                  setCustomEmail(e.target.value);
                  if (error) setError("");
                }}
                placeholder="name@geu.ac.in"
                className="w-full min-h-12 px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8] focus:border-[#3A57A8]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="teammate-pin"
              className="block text-sm font-medium text-slate-700"
            >
              Passcode / PIN
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="teammate-pin"
                name="pin"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                autoComplete="current-password"
                required
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter your PIN"
                className="w-full min-h-12 pl-10 pr-12 py-2.5 text-base bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3A57A8] focus:border-[#3A57A8]"
              />
              <button
                type="button"
                aria-pressed={showPin}
                aria-label={showPin ? "Hide PIN" : "Show PIN"}
                onClick={() => setShowPin((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-10 min-h-10 flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-md focus-visible:outline-2 focus-visible:outline-[#3A57A8]"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div role="status" aria-live="polite" className="min-h-5">
            {error ? (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-12 flex items-center justify-center gap-2 bg-[#3A57A8] hover:bg-[#2f488d] disabled:opacity-60 text-white font-semibold rounded-lg px-4 py-3 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? "Signing in..." : "Sign In to Dashboard"}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
