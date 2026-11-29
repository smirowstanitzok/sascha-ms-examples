# Speichenwerk Help Center

## Rentals

### How long can I keep a bike?

A standard rental lasts 24 hours. You can extend it in the app up to three times by 24 hours each. An extension is only possible as long as nobody has reserved the bike. After the third extension you have to bring the bike back.

### How much does a cargo bike cost?

| Plan | Price | Deposit |
| --- | --- | --- |
| Hour | 6 euros | none |
| Day | 35 euros | 100 euros |
| Weekend | 79 euros | 100 euros |

## Returns

### Where can I return the bike?

You can return the bike at any station with a free bay. Lock the bike to the stand and wait for the green light. Only then does the rental end. If the station shows a red light, the lock has not engaged.

### What happens if the bike is damaged?

Report damage directly in the app under "Report a problem". Take two photos: one of the whole bike and one of the damage. We do not charge for small scratches. For bigger damage, the workshop team will contact you within two working days.

## For developers

### Query the status via API

The partner API returns the status of a rental:

```bash
curl -H "x-api-key: $SPEICHENWERK_KEY" https://api.speichenwerk.example/rentals/R-1001
```

The response contains the fields status, station and endsAt.
