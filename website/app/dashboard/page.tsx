"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { Logo } from "@/components/site-chrome";

// undefined = still checking, null = signed out, User = signed in
type AuthState = User | null | undefined;

// Firebase is initialised lazily, inside effects and handlers, so the page can
// be prerendered without any Firebase configuration present. A signed-in
// dashboard has no useful static HTML anyway, and building it at build time
// made the whole build depend on the auth config being available there.
const loadAuth = () => import("@/lib/firebase").then((mod) => mod.auth);

export default function DashboardPage() {
  const [user, setUser] = useState<AuthState>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    loadAuth()
      .then((auth) => {
        if (cancelled) return;
        unsubscribe = onAuthStateChanged(auth, setUser);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    try {
      const auth = await loadAuth();
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      const code = (e as { code?: string }).code ?? "unknown";
      console.error("FinStreak sign-in failed:", e);
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      if (code === "auth/popup-blocked") {
        setError("Your browser blocked the sign-in window. Allow pop-ups for this site and try again.");
        return;
      }
      setError(`Sign-in did not complete (${code}). Please try again.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    const auth = await loadAuth();
    await signOut(auth);
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Logo />
          {user ? (
            <button
              onClick={handleSignOut}
              className="rounded-full border border-rule px-4 py-2 text-sm font-medium hover:bg-bg"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-6 py-16">
        {user === undefined ? (
          <p className="text-dim">Loading…</p>
        ) : user === null ? (
          <div className="w-full max-w-md rounded-3xl border border-rule bg-surface p-10 text-center shadow-sm">
            <Image
              src="/brand/finstreak-app-icon.svg"
              alt=""
              width={56}
              height={56}
              unoptimized
              className="mx-auto"
            />
            <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink">Sign in to FinStreak</h1>
            <p className="mt-2 text-sm text-dim">
              Use the Google account you use in the app.
            </p>
            <button
              onClick={handleSignIn}
              disabled={busy}
              className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-full bg-accent font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Continue with Google"}
            </button>
            {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
          </div>
        ) : (
          <div className="w-full max-w-2xl rounded-3xl border border-rule bg-surface p-10 shadow-sm">
            <p className="text-sm text-dim">Signed in as</p>
            <p className="mt-1 font-semibold text-ink">{user.email ?? user.displayName ?? "Your account"}</p>
            <h1 className="mt-8 text-2xl font-bold tracking-tight text-ink">
              The web version is coming soon
            </h1>
            <p className="mt-3 leading-7 text-dim">
              Your full FinStreak app will open here in your browser. Until then, use the app on
              your phone. Everything you add there is tied to this same account.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
