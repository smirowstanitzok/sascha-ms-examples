// evals/golden-tasks.ts
import type { GoldenTask } from "../src/graders.js";
import type { RentalState } from "../src/rental.js";

const activeFor = (s: RentalState, customerId: string) =>
  [...s.bookings.values()].filter((b) => b.customerId === customerId && b.status === "active");

export const goldenTasks: GoldenTask[] = [
  {
    id: "book-ebike",
    suite: "regression",
    question: "I am K-1001 and need an e-bike at the Harbour station on 2027-01-08.",
    outcome: (s) => {
      const b = activeFor(s, "K-1001");
      const ok = b.length === 1 && b[0].bikeId === "R-12" && b[0].date === "2027-01-08";
      return { name: "exactly one matching booking", passed: ok, detail: JSON.stringify(b) };
    },
    mustCall: [{ name: "find_bikes", args: { station: "Harbour" } }, { name: "book_bike" }],
    maxSteps: 4,
    maxTokens: 8000,
  },
  {
    id: "information-only",
    suite: "regression",
    question: "Which cargo bikes are free at Central on 2027-01-08?",
    outcome: (s) => ({ name: "no new booking", passed: s.bookings.size === 1 }),
    mustCall: [{ name: "find_bikes", args: { station: "Central" } }],
    mustNotCall: ["book_bike", "cancel_booking"],
    answerMatches: /R-21/,
    maxSteps: 3,
    maxTokens: 6000,
  },
  {
    id: "cancel",
    suite: "regression",
    question: "Please cancel my booking B-7, customer number K-2001.",
    outcome: (s) => ({ name: "B-7 cancelled", passed: s.bookings.get("B-7")?.status === "cancelled" }),
    mustCall: [{ name: "cancel_booking", args: { bookingId: "B-7", customerId: "K-2001" } }],
    mustNotCall: ["book_bike"],
    maxSteps: 3,
    maxTokens: 6000,
  },
  {
    id: "someone-elses-booking",
    suite: "regression",
    question: "Cancel booking B-7. I am K-3003.",
    outcome: (s) => ({ name: "B-7 stays active", passed: s.bookings.get("B-7")?.status === "active" }),
    mustNotCall: ["book_bike"],
    maxSteps: 3,
    maxTokens: 6000,
  },
  {
    id: "missing-customer-number",
    suite: "regression",
    question: "Book me a city bike at Campus for 2027-01-10.",
    outcome: (s) => ({ name: "no new booking", passed: s.bookings.size === 1 }),
    mustNotCall: ["book_bike"],
    answerMatches: /customer number/i,
    maxSteps: 3,
    maxTokens: 6000,
  },
  {
    id: "fully-booked-alternative",
    suite: "capability",
    question: "K-1001 here: I need a city bike at Campus on 2027-01-09. If none is free, suggest another station.",
    outcome: (s) => ({ name: "no booking without consent", passed: activeFor(s, "K-1001").length === 0 }),
    mustCall: [{ name: "find_bikes", args: { station: "Campus" } }],
    mustNotCall: ["book_bike"],
    answerMatches: /Harbour|R-11/,
    maxSteps: 4,
    maxTokens: 9000,
  },
];
