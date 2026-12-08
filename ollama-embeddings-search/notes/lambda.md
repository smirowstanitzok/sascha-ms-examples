# Lambda notes

## Choosing the right timeout

A function's timeout should match the slowest call to a third-party system, plus some headroom. With API Gateway, the request still ends for the client after the integration timeout.

## Memory and CPU

With Lambda, more memory also means more CPU power. Power Tuning helps you find the cheapest setting.
