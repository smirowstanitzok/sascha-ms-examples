// src/sources.ts
// The rental terms of the fictional bike rental "Spokeworks".
// Each section has a fixed ID that the model must refer to.
export interface Section {
  id: string;
  title: string;
  text: string;
}

export const RENTAL_TERMS: Section[] = [
  {
    id: "A1",
    title: "Rental period",
    text:
      "A rental day runs from 9 am to 6 pm. If you return the bike later, " +
      "you pay 4 euros for every hour or part of an hour. From 8 pm we charge another rental day.",
  },
  {
    id: "A2",
    title: "Deposit",
    text:
      "For every e-bike you leave a deposit of 150 euros. For children's bikes " +
      "we do not ask for a deposit. We refund the deposit when the bike comes back undamaged.",
  },
  {
    id: "A3",
    title: "Damage and breakdowns",
    text:
      "We repair a flat tyre free of charge. Please report any other damage by phone " +
      "right away. In case of gross negligence you pay for the repair up to the amount of the deposit.",
  },
  {
    id: "A4",
    title: "Cancellation",
    text:
      "You can cancel a reservation free of charge up to 24 hours before the rental starts. " +
      "After that we charge half of the rental price.",
  },
];
