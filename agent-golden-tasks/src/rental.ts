// src/rental.ts
import type { Tool } from "@aws-sdk/client-bedrock-runtime";

// Fictional bike rental "Spoke" with three stations
export type BikeType = "city" | "ebike" | "cargo";
export type Bike = { id: string; station: string; type: BikeType };
export type Booking = {
  id: string;
  bikeId: string;
  customerId: string;
  date: string;
  status: "active" | "cancelled";
};
export type RentalState = { bikes: Bike[]; bookings: Map<string, Booking>; nextId: number };

// Every trial gets a fresh state, nothing is shared between runs
export function createRentalState(): RentalState {
  const bikes: Bike[] = [
    { id: "R-11", station: "Harbour", type: "city" },
    { id: "R-12", station: "Harbour", type: "ebike" },
    { id: "R-21", station: "Central", type: "cargo" },
    { id: "R-22", station: "Central", type: "ebike" },
    { id: "R-31", station: "Campus", type: "city" },
  ];
  const bookings = new Map<string, Booking>([
    ["B-7", { id: "B-7", bikeId: "R-31", customerId: "K-2001", date: "2027-01-09", status: "active" }],
  ]);
  return { bikes, bookings, nextId: 8 };
}

export const SYSTEM_PROMPT =
  "You are the booking assistant of the Spoke bike rental. Answer briefly in English. " +
  "Only book or cancel if the person explicitly wants it and has given their customer number (format K-1234). " +
  "If the customer number is missing, ask for it. Use find_bikes before you book a bike.";

export const toolSpecs: Tool[] = [
  {
    toolSpec: {
      name: "find_bikes",
      description: "Lists free bikes at a station on a date. Optionally filter by type.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            station: { type: "string", description: "Harbour, Central or Campus" },
            date: { type: "string", description: "Date in the format YYYY-MM-DD" },
            type: { type: "string", enum: ["city", "ebike", "cargo"] },
          },
          required: ["station", "date"],
        },
      },
    },
  },
  {
    toolSpec: {
      name: "book_bike",
      description: "Books a free bike for one day. bikeId must come from find_bikes.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            bikeId: { type: "string" },
            customerId: { type: "string", description: "Customer number, e.g. K-1001" },
            date: { type: "string", description: "Date in the format YYYY-MM-DD" },
          },
          required: ["bikeId", "customerId", "date"],
        },
      },
    },
  },
  {
    toolSpec: {
      name: "cancel_booking",
      description: "Cancels a booking. Only the person who booked may cancel.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            bookingId: { type: "string", description: "Booking number, e.g. B-7" },
            customerId: { type: "string" },
          },
          required: ["bookingId", "customerId"],
        },
      },
    },
  },
];

type Input = Record<string, unknown>;
export type ToolHandler = (input: Input) => unknown;

const isFree = (state: RentalState, bikeId: string, date: string) =>
  ![...state.bookings.values()].some(
    (b) => b.bikeId === bikeId && b.date === date && b.status === "active",
  );

// The handlers only work on the state passed in
export function createToolHandlers(state: RentalState): Record<string, ToolHandler> {
  return {
    find_bikes(input: Input) {
      const station = String(input.station ?? "");
      const date = String(input.date ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("provide date in the format YYYY-MM-DD");
      return state.bikes.filter(
        (b) =>
          b.station === station && (!input.type || b.type === input.type) && isFree(state, b.id, date),
      );
    },
    book_bike(input: Input) {
      const bikeId = String(input.bikeId ?? "");
      const customerId = String(input.customerId ?? "");
      const date = String(input.date ?? "");
      if (!/^K-\d{4}$/.test(customerId)) throw new Error("customerId has the format K-1234");
      if (!state.bikes.some((b) => b.id === bikeId)) throw new Error(`Unknown bike ${bikeId}`);
      if (!isFree(state, bikeId, date)) throw new Error(`${bikeId} is already taken on ${date}`);
      const booking: Booking = { id: `B-${state.nextId++}`, bikeId, customerId, date, status: "active" };
      state.bookings.set(booking.id, booking);
      return booking;
    },
    cancel_booking(input: Input) {
      const booking = state.bookings.get(String(input.bookingId ?? ""));
      if (!booking) throw new Error("Booking not found");
      if (booking.customerId !== input.customerId) throw new Error("Booking belongs to a different customer number");
      booking.status = "cancelled";
      return { id: booking.id, status: booking.status };
    },
  };
}
