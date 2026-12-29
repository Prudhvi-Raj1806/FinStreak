import { parseEmail } from '@/import/parsers/email';
import type { ParsedTransaction } from '@/import/types';
import { fetchBankEmail, GmailAuthError, listBankEmailIds } from './api';

/**
 * Reads the transactions out of many bank emails, no faster than Gmail allows.
 * Gmail gives each user 6,000 units a minute and a full email costs 60, so the
 * limit is 100 emails a minute. This stays a little under it.
 */
const PER_MINUTE = 90;
const MINUTE_MS = 60_000;
/** Emails read side by side. */
const AT_ONCE = 5;
/** Waits before trying a failed read again. After the last one, the read fails. */
const RETRY_MS = [2_000, 4_000, 8_000, 16_000, 32_000];

/**
 * What each email held, by id: its transaction, or null for none. Kept in memory
 * only, so that a read cut short by the app lock or a lost connection goes on
 * from where it stopped.
 */
let read = new Map<string, ParsedTransaction | null>();
/** When the last emails were read. Gmail's limit is per user, so it spans separate reads. */
let starts: number[] = [];

/** Forgets every email read so far. Called when Gmail is disconnected and at sign-out. */
export function forgetReadEmails(): void {
  read = new Map();
}

/** Whole minutes that [count] more emails take, or 0 when there is no wait worth showing. */
export function minutesLeft(count: number): number {
  return count > PER_MINUTE ? Math.ceil(count / PER_MINUTE) : 0;
}

export interface ReadOptions {
  /** Ids of emails already saved as transactions. They are not read again. */
  saved?: ReadonlySet<string>;
  onProgress?: (done: number, total: number) => void;
  /** Return true to stop. What was read so far is returned. */
  stopped?: () => boolean;
  fetchImpl?: typeof fetch;
  wait?: (ms: number) => Promise<void>;
  now?: () => number;
}

/** The transactions in the bank emails for [day], or for the financial year so far when null. Newest first. */
export async function readBankTransactions(
  token: string,
  day: Date | null,
  {
    saved = new Set(),
    onProgress = () => undefined,
    stopped = () => false,
    fetchImpl = fetch,
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now = Date.now,
  }: ReadOptions = {},
): Promise<{ transactions: ParsedTransaction[]; complete: boolean }> {
  // Held here, so a read that ends after sign-out writes to the old map and not the next person's.
  const mine = read;
  let failed = false;
  const halted = () => failed || stopped();

  async function retrying<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await action();
      } catch (e) {
        if (e instanceof GmailAuthError || attempt >= RETRY_MS.length || halted()) throw e;
        await wait(RETRY_MS[attempt]);
      }
    }
  }

  /** Waits until one more email fits under the limit. */
  async function takeTurn(): Promise<void> {
    while (!halted()) {
      const t = now();
      starts = starts.filter((s) => t - s < MINUTE_MS);
      if (starts.length < PER_MINUTE) {
        starts.push(t);
        return;
      }
      await wait(Math.min(1_000, starts[0] + MINUTE_MS - t));
    }
  }

  const ids = (await retrying(() => listBankEmailIds(token, day, fetchImpl))).filter((id) => !saved.has(id));
  const todo = ids.filter((id) => !mine.has(id));
  let done = ids.length - todo.length;
  onProgress(done, ids.length);

  let next = 0;
  async function work(): Promise<void> {
    while (!halted() && next < todo.length) {
      const id = todo[next++];
      try {
        const email = await retrying(async () => {
          await takeTurn();
          return halted() ? undefined : fetchBankEmail(token, id, fetchImpl);
        });
        if (email === undefined) return;
        mine.set(
          id,
          email &&
            parseEmail({
              body: email.body,
              emailId: email.id,
              emailDate: email.internalDate ? new Date(Number(email.internalDate)) : null,
              senderEmail: email.from,
            }),
        );
      } catch (e) {
        // A read that fails after the user pressed stop must not hide what was already found.
        if (stopped()) return;
        failed = true;
        throw e;
      }
      onProgress(++done, ids.length);
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));

  return {
    transactions: ids.flatMap((id) => mine.get(id) ?? []),
    complete: ids.every((id) => mine.has(id)),
  };
}
