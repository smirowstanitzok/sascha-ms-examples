# DynamoDB

## Queries by date

A sort key with an ISO date works well for range queries. A scan over the whole table is expensive and slow.

## Avoiding duplicate processing

A conditional write (attribute_not_exists) makes sure an order is only created once.
