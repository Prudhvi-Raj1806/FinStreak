import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal-layout";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updated="December 22, 2026">
      <h2>Using FinStreak</h2>
      <p>
        FinStreak is a personal finance tool. By signing in, you agree to these terms. If you do
        not agree, please do not use FinStreak.
      </p>

      <h2>Your account</h2>
      <p>
        You can sign in with a Google account, an email address and password, or as a guest. You
        are responsible for activity under your account. Keep your sign-in secure.
      </p>

      <h2>Not financial advice</h2>
      <p>
        FinStreak shows information and estimates to help you plan. It does not provide financial,
        investment, tax or legal advice. Check important decisions with a qualified professional.
      </p>

      <h2>Your content</h2>
      <p>
        You keep ownership of the data you add. You give us permission to process it only to
        provide FinStreak to you.
      </p>

      <h2>Premium</h2>
      <p>
        Premium is a paid plan, bought on the FinStreak website. The price is shown before you pay,
        and payments are processed by Razorpay. Premium runs for the period you paid for.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Do not try to access other people&apos;s data or interfere with the service.</li>
        <li>Do not use FinStreak for anything unlawful.</li>
      </ul>

      <h2>Availability</h2>
      <p>
        We work to keep FinStreak available, but it may be interrupted or change.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the extent the law allows, FinStreak is provided as it is, and we are not liable for
        losses that come from decisions you make based on it.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms. We will show the new date at the top of this page.</p>

      <h2>Contact</h2>
      <p>
        <a className="underline" href="mailto:finstreak1203@gmail.com">finstreak1203@gmail.com</a>
      </p>
    </LegalLayout>
  );
}
