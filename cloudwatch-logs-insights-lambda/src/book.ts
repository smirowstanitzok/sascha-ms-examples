// src/book.ts
import type { APIGatewayProxyHandlerV2 } from "aws-lambda";

// One line of JSON per event: Logs Insights discovers the fields automatically.
function logEvent(data: Record<string, unknown>): void {
  console.log(JSON.stringify(data));
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const start = Date.now();
  const body = JSON.parse(event.body ?? "{}") as { stationId?: string; bikeType?: string };

  if (!body.stationId) {
    logEvent({ event: "booking_rejected", reason: "stationId missing" });
    return { statusCode: 400, body: JSON.stringify({ error: "stationId missing" }) };
  }

  try {
    // This is where the booking would be stored, e.g. in DynamoDB.
    const bookingId = crypto.randomUUID();
    logEvent({
      event: "booking_created",
      bookingId,
      stationId: body.stationId,
      bikeType: body.bikeType ?? "city",
      durationMs: Date.now() - start,
    });
    return { statusCode: 201, body: JSON.stringify({ bookingId }) };
  } catch (err) {
    // console.error with the Error object writes type, message and stack trace to the log.
    console.error("Booking failed", err);
    throw err;
  }
};
