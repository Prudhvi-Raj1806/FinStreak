"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";

type State = "idle" | "loading" | "done" | "error";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Waitlist capture, styled for the accent-colored final section. Saves the email through /api/waitlist. */
export function Waitlist() {
  const [state, setState] = useState<State>("idle");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("We'll email you when the app is ready.");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setMessage("Enter a valid email address, like name@example.com.");
      setState("error");
      return;
    }
    setState("loading");
    try {
      // `company` is a honeypot: hidden from people, so only bots fill it in.
      const company = new FormData(e.currentTarget).get("company");
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), company: typeof company === "string" ? company : "" }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMessage(data.error ?? "Could not save your email. Try again.");
        setState("error");
        return;
      }
      setState("done");
    } catch {
      setMessage("Could not save your email. Check your connection and try again.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p role="status" className="flex items-center gap-3 text-xl font-semibold text-white">
        <CheckCircle size={30} weight="fill" aria-hidden />
        You&apos;re on the list. We&apos;ll email you when FinStreak is ready.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="w-full max-w-xl">
      <label htmlFor="wl-email" className="mb-2 block text-sm font-semibold text-white">
        Email address
      </label>
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="wl-company">Company (leave empty)</label>
        <input id="wl-company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="wl-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === "error") setState("idle");
          }}
          aria-invalid={state === "error"}
          aria-describedby="wl-help"
          placeholder="you@example.com"
          className="min-h-12 flex-1 rounded-full border-2 border-transparent bg-white px-5 text-[#06251a] placeholder:text-[#4f5f56] aria-[invalid=true]:border-[#b42318]"
        />
        <button type="submit" className="btn btn-white" disabled={state === "loading"}>
          {state === "loading" ? "Joining…" : "Join the Waitlist"}
        </button>
      </div>
      <p id="wl-help" role={state === "error" ? "alert" : undefined} className="mt-3 flex items-center gap-2 text-sm text-white">
        {state === "error" ? (
          <>
            <WarningCircle size={18} weight="fill" aria-hidden />
            {message}
          </>
        ) : (
          message
        )}
      </p>
    </form>
  );
}
