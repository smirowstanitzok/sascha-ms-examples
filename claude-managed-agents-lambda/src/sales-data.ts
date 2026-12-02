// src/sales-data.ts
// Fictional sales figures of the "Tailwind" bookshop. In real life this would come from your database.
export interface SalesRow {
  isbn: string;
  title: string;
  sold: number;
  stock: number;
}

const demo: SalesRow[] = [
  { isbn: "978-3-00-000001-1", title: "The Lighthouse on the Dyke", sold: 42, stock: 8 },
  { isbn: "978-3-00-000002-8", title: "Cooking with Residual Heat", sold: 31, stock: 3 },
  { isbn: "978-3-00-000003-5", title: "Hiking Trails in the Harz", sold: 17, stock: 25 },
  { isbn: "978-3-00-000004-2", title: "TypeScript for the Curious", sold: 9, stock: 12 },
  { isbn: "978-3-00-000005-9", title: "The Riddle of the Teapot", sold: 0, stock: 19 },
  { isbn: "978-3-00-000006-6", title: "Balcony Gardening", sold: 1, stock: 22 },
];

export function getWeeklySales(week: string): { week: string; rows: SalesRow[] } {
  return { week, rows: demo };
}

// ISO calendar week, e.g. "2026-W49"
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
