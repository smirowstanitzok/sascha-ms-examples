// src/golden-set.ts
import type { GoldenQuestion } from "./types.js";

// Questions phrased the way real customers ask them, not the way the docs are written.
// "evidence" are short, verbatim passages. They survive every change to the chunking.
export const goldenSet: GoldenQuestion[] = [
  { id: "q01", question: "How do I unlock a bike?", evidence: ["QR code on the handlebar"] },
  { id: "q02", question: "Can I rent a bicycle without a phone?", evidence: ["with your customer card"] },
  { id: "q03", question: "The dock is full, where do I leave the bike?", evidence: ["within 50 metres"] },
  { id: "q04", question: "What does it cost if I leave the bike somewhere in town?", evidence: ["service fee of 15 euros"] },
  { id: "q05", question: "How expensive is a one-hour ride?", evidence: ["half hour costs 1.50 euros"] },
  { id: "q06", question: "Is the subscription worth it for e-bikes too?", evidence: ["first 30 minutes of every ride are free", "only covers the first 15 minutes"] },
  { id: "q07", question: "Is there a discount for students?", evidence: ["only 7 euros"] },
  { id: "q08", question: "How far can I get with an e-bike?", evidence: ["about 60 kilometres"] },
  { id: "q09", question: "How old do you have to be to ride an e-bike?", evidence: ["minimum age of 16 years"] },
  { id: "q10", question: "My tire is flat, what now?", evidence: ["Report a problem", "do not keep riding"] },
  { id: "q11", question: "Do I have to pay if I break the bike?", evidence: ["at most 150 euros"] },
  { id: "q12", question: "When do I get my credit back if I cancel?", evidence: ["within 14 days"] },
  { id: "q13", question: "Can I rent for my kids as well?", evidence: ["up to four bikes at the same time"] },
  { id: "q14", question: "When does the bill arrive?", evidence: ["third working day of the following month"] },
];

// Test set: you do NOT look at these questions while tuning. They show whether an improvement generalises.
export const holdoutSet: GoldenQuestion[] = [
  { id: "t01", question: "How long does the battery last?", evidence: ["about 60 kilometres"] },
  { id: "t02", question: "Can I pay with PayPal?", evidence: ["PayPal"] },
  { id: "t03", question: "How do I cancel my subscription?", evidence: ["cancelled at the end of any month"] },
  { id: "t04", question: "What does a scratch on the frame cost me?", evidence: ["at most 150 euros"] },
  { id: "t05", question: "Does my company get a discount?", evidence: ["ten percent discount"] },
  { id: "t06", question: "What does an e-bike cost per hour?", evidence: ["2.50 euros"] },
  { id: "t07", question: "What do I pay per month as a student?", evidence: ["only 7 euros"] },
];
