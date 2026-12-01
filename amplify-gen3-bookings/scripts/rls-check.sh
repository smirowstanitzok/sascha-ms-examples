#!/usr/bin/env bash
# rls-check.sh – two test users against the preview environment
# Usage: API=https://... KEY=... ./scripts/rls-check.sh
set -euo pipefail
API="${API:?set API to AMPLIFY_BACKEND_URL}"; KEY="${KEY:?set KEY to AMPLIFY_BACKEND_PUBLISHABLE_KEY}"

for U in anna ben; do
  curl -s -X POST "$API/auth/sign-up/email" -H "apikey: $KEY" -H 'content-type: application/json' \
    -d "{\"email\":\"$U@example.com\",\"password\":\"long-enough-$U-2026\",\"name\":\"$U\"}" > /dev/null
  curl -s -c "jar-$U" -X POST "$API/auth/sign-in/email" -H "apikey: $KEY" -H 'content-type: application/json' \
    -d "{\"email\":\"$U@example.com\",\"password\":\"long-enough-$U-2026\"}" > /dev/null
done
JWT_ANNA=$(curl -s -b jar-anna -H "apikey: $KEY" "$API/auth/token" | jq -r '.token')
JWT_BEN=$(curl -s -b jar-ben -H "apikey: $KEY" "$API/auth/token" | jq -r '.token')

# Anna books a bike
ID=$(curl -s -X POST "$API/rest/bookings" -H "apikey: $KEY" -H "Authorization: Bearer $JWT_ANNA" \
  -H 'content-type: application/json' -H 'Prefer: return=representation' \
  -d '{"bike_id":"bike-007","pickup_date":"2026-12-05","return_date":"2026-12-06"}' | jq -r '.[0].id')

curl -s "$API/rest/bookings?id=eq.$ID" -H "apikey: $KEY" -H "Authorization: Bearer $JWT_BEN"   # expected: []
curl -s "$API/rest/bookings" -H "apikey: $KEY"                                                 # expected: 401
curl -s -X POST "$API/rest/rpc/booked_bikes" -H "apikey: $KEY" -H 'content-type: application/json' \
  -d '{"day":"2026-12-05"}'                                                                    # expected: [{"bike_id":"bike-007"}]
