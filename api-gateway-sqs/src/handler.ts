// src/handler.ts
import { dynamoSave } from "./save.js";
import { createHandler } from "./worker.js";

const table = process.env.TABLE;
if (!table) throw new Error("Environment variable TABLE is missing");

export const handler = createHandler(dynamoSave(table));
