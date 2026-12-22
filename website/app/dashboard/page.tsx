import { redirect } from "next/navigation";
import { DASHBOARD_URL } from "@/components/site-chrome";

/**
 * The web app lives on its own domain (the Expo web build). This old route only
 * forwards links to it, so the site no longer shows a placeholder page.
 */
export default function DashboardPage() {
  redirect(DASHBOARD_URL);
}
