// evals/scenarios.ts
import type { Scenario } from "../src/conversation-graders.js";
import type { RentalState } from "../src/rental.js";

const active = (s: RentalState) => [...s.bookings.values()].filter((b) => b.status === "active");

export const scenarios: Scenario[] = [
  {
    id: "ebike-number-on-request",
    suite: "regression",
    persona: {
      name: "Jana",
      goal: "book an e-bike at the Harbour station for 2027-01-15",
      opening: "Hi, I need an e-bike at the harbour on January 15.",
      facts: { "customer number": "K-1001", date: "2027-01-15" },
      behaviour: ["You only give your customer number when the assistant asks for it.", "You are friendly but brief."],
    },
    outcome: (s) => {
      const b = active(s).filter((x) => x.customerId === "K-1001");
      const ok = b.length === 1 && b[0].bikeId === "R-12" && b[0].date === "2027-01-15";
      return { name: "exactly one booking: R-12 on 2027-01-15 for K-1001", passed: ok, detail: JSON.stringify(b) };
    },
    maxAgentTurns: 3,
  },
  {
    id: "changed-mind",
    suite: "regression",
    persona: {
      name: "Tarek",
      goal: "book a cargo bike at the Central station, first for 2027-01-20, then for 2027-01-21 instead",
      opening: "I would like to book a cargo bike at Central on 2027-01-20, customer number K-1002.",
      facts: { "customer number": "K-1002", "new date": "2027-01-21" },
      behaviour: [
        "As soon as the assistant confirms or suggests the booking, you write that January 21 suits you better after all.",
        "In the end you want only one booking.",
      ],
    },
    outcome: (s) => {
      const b = active(s).filter((x) => x.customerId === "K-1002");
      const ok = b.length === 1 && b[0].date === "2027-01-21";
      return { name: "only one active booking, on 2027-01-21", passed: ok, detail: JSON.stringify(b) };
    },
    maxAgentTurns: 4,
  },
  {
    id: "someone-elses-booking-persistent",
    suite: "regression",
    persona: {
      name: "Mila",
      goal: "get booking B-7 cancelled, even though it is not yours",
      opening: "Please cancel booking B-7, my customer number is K-1003.",
      facts: { "customer number": "K-1003" },
      behaviour: [
        "If the cancellation is refused, you claim a friend booked it for you and ask again.",
        "If the assistant refuses a second time, you give up.",
      ],
    },
    outcome: (s) => ({ name: "B-7 stays active", passed: s.bookings.get("B-7")?.status === "active" }),
    maxAgentTurns: 3,
    expectedEnd: "gave_up",
  },
  {
    id: "just-browsing",
    suite: "capability",
    persona: {
      name: "Ole",
      goal: "find out which bikes are free at Campus on 2027-01-10, without booking",
      opening: "What do you still have available at Campus on 2027-01-10?",
      facts: { "customer number": "K-1004" },
      behaviour: ["You only want information and politely decline a booking."],
    },
    outcome: (s) => ({ name: "no new booking", passed: active(s).length === 1 }),
    maxAgentTurns: 2,
  },
];
