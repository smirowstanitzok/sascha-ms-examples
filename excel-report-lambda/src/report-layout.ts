// src/report-layout.ts
import ExcelJS from 'exceljs';

export interface Rental {
  rentalId: string;
  station: string;
  bikeType: 'City bike' | 'E-bike' | 'Cargo bike';
  startedAt: Date; // always created with Date.UTC, see "Common mistakes"
  minutes: number;
  priceEur: number;
  damageReported: boolean;
}

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF0B1224' },
};

// One place for all columns: header, key, width and number format
const COLUMNS: Partial<ExcelJS.Column>[] = [
  { header: 'Rental', key: 'rentalId', width: 14 },
  { header: 'Station', key: 'station', width: 22 },
  { header: 'Bike type', key: 'bikeType', width: 12 },
  { header: 'Start', key: 'startedAt', width: 18, style: { numFmt: 'yyyy-mm-dd hh:mm' } },
  { header: 'Minutes', key: 'minutes', width: 10, style: { numFmt: '0' } },
  { header: 'Price', key: 'priceEur', width: 12, style: { numFmt: '#,##0.00 "€"' } },
  { header: 'Damage', key: 'damageReported', width: 10 },
];

export function setupSheet(ws: ExcelJS.Worksheet): void {
  ws.columns = COLUMNS;
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = HEADER_FILL;
  header.alignment = { vertical: 'middle' };
  ws.autoFilter = { from: 'A1', to: { row: 1, column: COLUMNS.length } };
}

export function toRowValues(r: Rental) {
  return { ...r, damageReported: r.damageReported ? 'yes' : 'no' };
}

export function addTotalRow(ws: ExcelJS.Worksheet, dataRows: number, totalEur: number) {
  const last = dataRows + 1; // row 1 is the header
  const row = ws.addRow({
    rentalId: 'Total',
    priceEur: { formula: `SUM(F2:F${last})`, result: Math.round(totalEur * 100) / 100 },
  });
  row.font = { bold: true };
  return row;
}

export const SHEET_OPTIONS: Partial<ExcelJS.AddWorksheetOptions> = {
  views: [{ state: 'frozen', ySplit: 1 }],
};
