<!-- docs/rfcs/0007-rental-status-via-events.md -->
# RFC-0007: Rental status via events instead of polling

| Field         | Content                                  |
|---------------|------------------------------------------|
| Status        | Draft                                    |
| Author        | Mira (Rentals team)                      |
| Decides       | Jonas (Tech Lead Rentals)                |
| Reviewers     | Aylin (App team), Ben (Billing team)     |
| Comments by   | 2027-01-16                               |

## 1. Problem
The app polls the status of every active rental every 10 seconds.
On sunny weekends that adds up to more than 40,000 requests per hour, almost
all of them answered with "unchanged". The database is reaching its limits.

## 2. Goals and non-goals
Goals: Status changes reach the app in under 3 seconds.

## 3. Proposal
The rental service publishes a "RentalChanged" event. A small service
forwards it via WebSocket to the affected app.

## 4. Alternatives
a) Raise the polling interval to 30 seconds: cheap, but users see the
status too late.

## 5. Risks and open questions
How many concurrent WebSocket connections can we handle?

## 6. Cross-cutting concerns
Cost: WebSocket connections are billed per minute, but this should be cheaper.

## 7. Plan
Android first, then iOS.
