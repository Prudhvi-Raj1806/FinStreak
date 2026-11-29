"use client";

import { useState } from "react";
import { Car, Laptop, Storefront, GraduationCap } from "@phosphor-icons/react";

const people = [
  {
    name: "Gig Workers",
    Icon: Car,
    body: "Ola, Swiggy, Urban Company: your income varies daily. FinStreak tracks it without needing a salary slip.",
  },
  {
    name: "Freelancers",
    Icon: Laptop,
    body: "Designers, developers, writers: manage variable project income and build the financial discipline the hustle demands.",
  },
  {
    name: "Small Business Owners",
    Icon: Storefront,
    body: "Know where your business money ends and your personal money begins. Build better financial hygiene from day one.",
  },
  {
    name: "First-Time Earners",
    Icon: GraduationCap,
    body: "First job or first gig: build the habits now that compound over a lifetime. FinStreak makes starting easy.",
  },
];

export function Personas() {
  const [i, setI] = useState(0);
  const P = people[i];
  return (
    <div>
      <div role="tablist" aria-label="Who FinStreak is for" className="flex flex-wrap gap-2">
        {people.map((p, n) => (
          <button
            key={p.name}
            role="tab"
            id={`tab-${n}`}
            aria-selected={i === n}
            aria-controls="persona-panel"
            onClick={() => setI(n)}
            className={`btn !min-h-11 ${i === n ? "btn-primary" : "btn-ghost"}`}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div
        id="persona-panel"
        role="tabpanel"
        aria-labelledby={`tab-${i}`}
        className="mt-10 grid items-start gap-8 rounded-[var(--r)] bg-soft p-8 sm:p-12 md:grid-cols-[auto_1fr] md:gap-12"
      >
        <span className="grid h-16 w-16 place-items-center rounded-[var(--r)] bg-accent text-on-accent">
          <P.Icon size={32} weight="regular" aria-hidden />
        </span>
        <p className="max-w-[28ch] text-3xl font-medium leading-tight tracking-tight sm:text-4xl">{P.body}</p>
      </div>
    </div>
  );
}
