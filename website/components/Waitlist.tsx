"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";

type State = "idle" | "loading" | "done" | "error";

/** Waitlist capture, styled for the accent-colored final section. No backend yet: validates and confirms locally. */
export function Waitlist() {
  const [state, setState] = useState<State>("idle");
  const [email, setEmail] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setState("error");
      return;
    }
    setState("loading");
    // TODO: POST to the real waitlist endpoint.
    await new Promise((r) => setTimeout(r, 700));
    setState("done");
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
            Enter a valid email address, like name@example.com.
          </>
        ) : (
          "We'll email you when the app is ready."
        )}
      </p>
    </form>
  );
}
