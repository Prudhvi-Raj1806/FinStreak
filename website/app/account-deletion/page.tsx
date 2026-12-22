import type { Metadata } from "next";
import { LegalLayout } from "@/components/legal-layout";

export const metadata: Metadata = { title: "Delete your account" };

export default function AccountDeletionPage() {
  return (
    <LegalLayout title="Delete your account" updated="December 22, 2026">
      <p>
        You can delete your FinStreak account and the data stored with it. Deleting your account
        cannot be undone.
      </p>

      <h2>Delete from the app</h2>
      <ul>
        <li>Open FinStreak and go to Settings.</li>
        <li>Under Account, choose Delete account, then confirm.</li>
        <li>Your account, its data and your sign-in are removed straight away.</li>
      </ul>

      <h2>Request deletion by email</h2>
      <p>
        If you can&apos;t access the app, email{" "}
        <a className="underline" href="mailto:finstreak1203@gmail.com">finstreak1203@gmail.com</a>{" "}
        from the email address on your account. Include the words &quot;delete my account&quot;. We
        will delete your account and confirm by email once it is done.
      </p>

      <h2>What gets deleted</h2>
      <p>
        Your profile, accounts, transactions, budgets, goals, recurring payments, loans, investments,
        savings rules, categories, tags, split bills and streak history, stored on our server and on
        your devices, along with your sign-in.
      </p>

      <h2>What we keep</h2>
      <p>
        Payment records for premium purchases. We keep these for accounting and tax purposes, as the
        law requires. They are not linked to your app data after deletion.
      </p>
    </LegalLayout>
  );
}
