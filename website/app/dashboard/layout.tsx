import type { Metadata } from "next";

/** The sign-in area is for the app's own users, so search engines are asked to skip it. */
export const metadata: Metadata = {
  title: "Dashboard",
  description: "Sign in to your FinStreak dashboard.",
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return children;
}
