// src/corpus.ts
import type { SourceDoc } from "./types.js";

// Fictional help pages of a bike rental. Every heading is its own section.
export const corpus: SourceDoc[] = [
  {
    id: "rental",
    title: "Rental and return",
    markdown: `# Rental and return

## Renting with the app
You unlock a bike by scanning the QR code on the handlebar with the app. The lock opens after about three seconds.
Without a smartphone you can also rent a bike at any station with your customer card.

## Returning at a station
Put the bike into a free stand and push the lock shut until it clicks audibly. Only then does the rental end in the app.
If the station is full, you may park the bike within 50 metres and upload a photo in the app.

## Returning outside a station
Parking outside the stations costs a service fee of 15 euros. The bike must still be locked.`,
  },
  {
    id: "prices",
    title: "Prices and plans",
    markdown: `# Prices and plans

## Single ride
Every started half hour costs 1.50 euros. The maximum daily charge is 18 euros.

## Monthly subscription
With the monthly subscription for 12 euros the first 30 minutes of every ride are free. After that the normal rate applies.
The subscription renews automatically and can be cancelled at the end of any month.

## Reduced rate for learners
With a valid university ID you pay only 7 euros for the monthly subscription. You upload the proof once per semester in the app.`,
  },
  {
    id: "ebike",
    title: "E-bikes",
    markdown: `# E-bikes

## Charge level and range
A full charge is enough for about 60 kilometres. You can see the charge level in the app before renting.
If the charge drops below 15 percent, the e-bike is locked for new rentals.

## Prices for e-bikes
E-bikes cost 2.50 euros per started half hour. For e-bikes the monthly subscription only covers the first 15 minutes.

## Minimum age
E-bikes have a minimum age of 16 years. The app asks for your date of birth when you register.`,
  },
  {
    id: "damage",
    title: "Damage and defects",
    markdown: `# Damage and defects

## Flat tyre or defect on the road
Report the defect in the app under "Report a problem" and end the rental right where you are. You only pay for the time until the report.
Please do not keep riding on a flat tyre, it damages the rim.

## Accident
In an accident with injuries, call the emergency number 112 first. Then report the accident in the app so we can inform the insurance.

## Liability
You are not liable for normal wear and tear. In case of gross negligence the deductible is at most 150 euros.`,
  },
  {
    id: "account",
    title: "Account and payment",
    markdown: `# Account and payment

## Payment methods
We accept credit card, direct debit and PayPal. You can top up prepaid credit in steps of 10 euros.

## Invoice
The monthly invoice arrives by email on the third working day of the following month. Single receipts are in the app under "Rides".

## Deleting your account
You can delete your account in the app under "Profile". Open amounts are settled first, remaining credit is refunded within 14 days.`,
  },
  {
    id: "groups",
    title: "Groups and companies",
    markdown: `# Groups and companies

## Group rental
With one account you can rent up to four bikes at the same time. Every additional person needs their own account.

## Company accounts
Companies get a collective invoice and can set budgets per employee. From 20 users there is a ten percent discount on all rides.`,
  },
];
