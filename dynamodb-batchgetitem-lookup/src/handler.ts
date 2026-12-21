// src/handler.ts
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";
import { batchGetAll } from "./batch-get.js";

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME ?? "";

const CODE_PATTERN = /^[A-Z0-9-]{6,20}$/;
const MAX_CODES = 500;

interface Ticket {
  ticketCode: string;
  status: "VALID" | "USED" | "CANCELLED";
  eventName: string;
  seat?: string;
}

type LookupEntry = Ticket | { ticketCode: string; status: "UNKNOWN" };

const json = (
  statusCode: number,
  body: unknown,
  headers: Record<string, string> = {},
): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
});

export function parseCodes(body: string | undefined): string[] | string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body ?? "");
  } catch {
    return "Body is not valid JSON";
  }
  const codes = (parsed as { codes?: unknown }).codes;
  if (!Array.isArray(codes) || codes.length === 0) {
    return "Field codes must be a non-empty list";
  }
  if (codes.length > MAX_CODES) {
    return `At most ${MAX_CODES} codes per request`;
  }
  const invalid = codes.filter((c) => typeof c !== "string" || !CODE_PATTERN.test(c));
  if (invalid.length > 0) {
    return `Invalid codes: ${invalid.slice(0, 5).join(", ")}`;
  }
  return codes as string[];
}

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => {
  const codes = parseCodes(event.body);
  if (typeof codes === "string") return json(400, { message: codes });

  const { items, unprocessedKeys } = await batchGetAll<Ticket>(
    client,
    TABLE_NAME,
    codes.map((ticketCode) => ({ ticketCode })),
    {
      // ticketCode must be included, otherwise the response can't be mapped back
      projection: "ticketCode, #status, eventName, seat",
      names: { "#status": "status" },
    },
  );

  if (unprocessedKeys.length > 0) {
    console.warn(
      JSON.stringify({ message: "BatchGetItem incomplete", open: unprocessedKeys.length }),
    );
    return json(503, { message: "Please try again in a moment" }, { "retry-after": "2" });
  }

  // DynamoDB returns no fixed order: map back by key
  const byCode = new Map(items.map((ticket) => [ticket.ticketCode, ticket]));
  const tickets: LookupEntry[] = codes.map(
    (ticketCode) => byCode.get(ticketCode) ?? { ticketCode, status: "UNKNOWN" },
  );

  return json(200, { tickets });
};
