import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal-layout";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="December 22, 2026">
      <p>
        This policy explains what FinStreak collects, how we use it, and the choices you have. It
        applies to the FinStreak website, the web app at dashboard.finstreak.app, and the FinStreak
        mobile app.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account details:</strong> your name, email address and profile photo from the
          Google account you sign in with, or the email address you sign up with. Guest accounts
          need no details.
        </li>
        <li>
          <strong>Financial information you add:</strong> accounts, transactions, budgets, goals,
          recurring payments, loans, investments, savings rules, categories, tags and split bills.
        </li>
        <li>
          <strong>Purchase details:</strong> if you buy premium on the website, the plan, the order
          and payment IDs, and the expiry date. Razorpay processes your payment; we never see your
          card details.
        </li>
        <li>
          <strong>Technical data:</strong> basic device and usage information needed to run and
          secure the service.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        We use this information to run FinStreak: to show your dashboard, calculate budgets and
        scores, track loans and streaks, sync your data between your devices, and give you AI
        insights when you ask for them. We do not sell your personal information.
      </p>

      <h2>Where it is stored and who processes it</h2>
      <ul>
        <li>
          Your account and sign-in are handled by Google Firebase Authentication.
        </li>
        <li>
          Your synced data is stored in a managed Postgres database. Each account&apos;s data is kept
          under that account and can only be read by that signed-in user.
        </li>
        <li>
          When you ask for AI insights, the question and the summary of your transactions needed to
          answer it are sent to Google&apos;s Gemini service to generate a response.
        </li>
        <li>Premium payments are processed by Razorpay.</li>
      </ul>

      <h2>Keeping and deleting your data</h2>
      <p>
        You can delete your account and its data at any time, in the app under Settings, or on the{" "}
        <a className="underline" href="/account-deletion">account deletion page</a>. Deletion
        removes your data and your sign-in straight away. We keep payment records for accounting and
        tax purposes, as the law requires.
      </p>

      <h2>Your choices and rights</h2>
      <p>
        You can edit or delete your data in the app, export a copy of it from Backup and Restore in
        Settings, and delete your account. To ask about any other right you have under the law where
        you live, email us at the address below.
      </p>

      <h2>Children</h2>
      <p>FinStreak is not intended for anyone under 18.</p>

      <h2>Changes to this policy</h2>
      <p>We will show the new date at the top of this page when we change it.</p>

      <h2>Contact us</h2>
      <p>
        Questions about this policy? Email{" "}
        <a className="underline" href="mailto:finstreak1203@gmail.com">finstreak1203@gmail.com</a>.
      </p>
    </LegalLayout>
  );
}
