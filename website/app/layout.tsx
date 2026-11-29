import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "FinStreak - Your money habits, built one day at a time",
  description:
    "FinStreak is a daily money-habit app for how India actually earns. Spend two minutes a day on your R-Streak and watch your FinScore rise.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={geist.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
