// test/fixtures.ts
// This is what an issue created from the form looks like (fictional bookshop).
export const goodIssue = `### Goal

Customers can filter the book search by year of publication, e.g. only books from 2020 onwards.

### Context

The search lives in src/search/. Filters follow the pattern of src/search/filters/genre.ts.
We decided not to introduce a new library for query parameters.

### Done when

- \`npm test -- search\` passes
- New test "filters by year from 2020" in src/search/filters/year.test.ts

### Off limits

infra/**
package-lock.json

### Diff budget (changed lines)

200`;

export const vagueIssue = `### Goal

Improve search

### Context

_No response_

### Done when

Works somehow better.

### Off limits

none

### Diff budget (changed lines)

approx. 500`;
