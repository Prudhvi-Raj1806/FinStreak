/**
 * The six financial lessons behind the FinScore "Financial Learning" part.
 * Each lesson is read in the app and marked done. Completing lessons earns the
 * performance points for that part (see FinScore Framework v3.0).
 */
export interface Lesson {
  id: string;
  title: string;
  body: string;
  question: string;
  options: readonly string[];
  /** Index into options of the right answer. */
  answer: number;
}

export const LESSONS: readonly Lesson[] = [
  {
    id: 'budget',
    title: 'Why a monthly budget beats guessing',
    body:
      'Most people know roughly what they earn but not where it goes. A budget sets a limit for each category before the month starts, so you can see a problem on day 10 instead of day 30. A few minutes at the start of the month is usually enough to set one.',
    question: 'What does a monthly budget give you that guessing does not?',
    options: ['A limit to check against before you spend', 'A higher salary', 'Lower bank charges'],
    answer: 0,
  },
  {
    id: 'emergency-fund',
    title: 'How much to keep for emergencies',
    body:
      'An emergency fund is money kept apart for sudden costs, such as a hospital bill or a gap between jobs. Work it out from your monthly expenses, not your salary. If you spend Rs 40,000 a month, three months is Rs 1,20,000 and six months is Rs 2,40,000. Start with one month and build from there.',
    question: 'If your monthly expenses are Rs 40,000, how much is a three-month emergency fund?',
    options: ['Rs 40,000', 'Rs 1,20,000', 'Rs 2,40,000'],
    answer: 1,
  },
  {
    id: 'sip',
    title: 'How a SIP works',
    body:
      'A SIP is a fixed amount you invest in a mutual fund on a set date each month. When prices fall, the same Rs 5,000 buys more units, and when prices rise it buys fewer. Over the years this spreads out the price you pay. The gains come from staying invested, not from guessing when to start.',
    question: 'What does a SIP do when prices fall?',
    options: ['It stops automatically', 'It buys more units for the same amount', 'It returns your money'],
    answer: 1,
  },
  {
    id: 'minimum-due',
    title: 'What the minimum due really means',
    body:
      'The minimum due is the smallest amount you must pay by the due date to avoid a late fee. Paying only that amount leaves the rest on the card, and interest is charged on what remains. Paying the full statement balance on time avoids interest on your purchases.',
    question: 'What happens if you pay only the minimum due on a credit card?',
    options: ['The card is closed', 'Interest is charged on the rest of the balance', 'Your credit limit doubles'],
    answer: 1,
  },
  {
    id: 'reconcile',
    title: 'Why you reconcile your transactions',
    body:
      'Reconciling means checking the records in the app against your bank statement. A missing or duplicate entry shows up as a gap between the two totals. Doing it regularly keeps your balance and your budget honest, so the numbers mean what they say.',
    question: 'Why reconcile your transactions?',
    options: ['To find the gap between your records and your bank', 'To raise your credit limit', 'To change your bank'],
    answer: 0,
  },
  {
    id: 'emi',
    title: 'What an EMI really costs',
    body:
      'An EMI is a fixed monthly payment that covers part of a loan and its interest. On a long loan, the interest can add up to a large share of what you borrowed. A Rs 10 lakh loan at 10 percent over 5 years comes to about Rs 21,250 a month, and about Rs 2.75 lakh of interest in total.',
    question: 'On a Rs 10 lakh loan at 10 percent for 5 years, roughly how much is the interest?',
    options: ['About Rs 50,000', 'About Rs 2.75 lakh', 'About Rs 10 lakh'],
    answer: 1,
  },
];

/** The share of lessons completed, from 0 to 1. */
export function lessonProgress(completedIds: readonly string[]): number {
  const done = LESSONS.filter((l) => completedIds.includes(l.id)).length;
  return LESSONS.length === 0 ? 0 : done / LESSONS.length;
}
