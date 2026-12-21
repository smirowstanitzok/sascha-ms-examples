// test/handler.test.ts
import { BatchGetCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("TABLE_NAME", "Tickets");
const ddb = mockClient(DynamoDBDocumentClient);
const { handler, parseCodes } = await import("../src/handler.js");

const request = (body: unknown) =>
  ({ body: JSON.stringify(body) }) as unknown as APIGatewayProxyEventV2;

beforeEach(() => ddb.reset());

describe("parseCodes", () => {
  it("rejects empty lists and invalid codes", () => {
    expect(parseCodes('{"codes":[]}')).toMatch(/non-empty list/);
    expect(parseCodes('{"codes":["abc"]}')).toMatch(/Invalid codes/);
    expect(parseCodes("not json")).toMatch(/not valid JSON/);
  });
});

describe("handler", () => {
  it("returns the tickets in request order", async () => {
    ddb.on(BatchGetCommand).resolves({
      Responses: {
        Tickets: [
          { ticketCode: "TICKET-0002", status: "USED", eventName: "Jazz in the Courtyard" },
          { ticketCode: "TICKET-0001", status: "VALID", eventName: "Jazz in the Courtyard" },
        ],
      },
    });

    const response = await handler(request({ codes: ["TICKET-0001", "TICKET-0002", "TICKET-0003"] }));
    const body = JSON.parse(response.body as string);

    expect(response.statusCode).toBe(200);
    expect(body.tickets.map((t: { ticketCode: string; status: string }) => t.status)).toEqual([
      "VALID",
      "USED",
      "UNKNOWN",
    ]);
  });

  it("responds with 503 when keys remain open", async () => {
    ddb.on(BatchGetCommand).resolves({
      Responses: { Tickets: [] },
      UnprocessedKeys: { Tickets: { Keys: [{ ticketCode: "TICKET-0001" }] } },
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Math, "random").mockReturnValue(0);

    const response = await handler(request({ codes: ["TICKET-0001"] }));

    expect(response.statusCode).toBe(503);
    expect(response.headers?.["retry-after"]).toBe("2");
  });
});
