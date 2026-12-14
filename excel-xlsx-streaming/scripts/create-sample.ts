// scripts/create-sample.ts
import ExcelJS from 'exceljs';

/** Creates a sample price list with typical pitfalls. */
export async function createSample(path: string, extraRows = 0): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Price list');
  sheet.addRow(['Supplier: Sunfield Mill (fictional)']); // title row above the header
  sheet.addRow(['Item number', 'Description', 'Unit', 'Price (€)', 'Valid from', 'Organic']);

  const rows: ExcelJS.CellValue[][] = [
    ['MH-1001', 'Wheat flour type 550', '25 kg', 18.9, new Date(Date.UTC(2027, 0, 1)), 'No'],
    ['MH-1002', { richText: [{ text: 'Spelt flour ', font: { bold: true } }, { text: 'type 630' }] }, '25 kg', 31.5, new Date(Date.UTC(2027, 0, 1)), 'Yes'],
    ['MH-1003', 'Rye flour type 1150', '25 kg', '22,40', '15.01.2027', 'yes'], // price and date as text
    ['MH-1004', 'Sunflower seeds', '5 kg', { formula: 'D3/2', result: 15.75 }, new Date(Date.UTC(2027, 1, 1)), 'x'],
    ['MH-1005', 'Fresh yeast', '1 kg', { error: '#N/A' }, new Date(Date.UTC(2027, 0, 1)), 'No'], // error cell
    [], // blank row
    ['mh-1006', 'Salt', '10 kg', 4.2, new Date(Date.UTC(2027, 0, 1)), 'No'], // wrong item number
    ['MH-1001', 'Wheat flour type 550', '25 kg', 18.9, new Date(Date.UTC(2027, 0, 1)), 'No'], // duplicate
  ];
  for (let i = 0; i < extraRows; i++) {
    const prefix = String.fromCharCode(65 + Math.floor(i / 10_000) % 26, 65 + Math.floor(i / 260_000) % 26);
    rows.push([`${prefix}-${String(i % 10_000).padStart(4, '0')}`, `Test item ${i}`, 'piece', 1 + (i % 50) / 10, new Date(Date.UTC(2027, 0, 1)), 'No']);
  }
  for (const values of rows) sheet.addRow(values);
  sheet.getColumn(5).numFmt = 'dd.mm.yyyy';
  await workbook.xlsx.writeFile(path);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const path = process.argv[2] ?? 'price-list.xlsx';
  await createSample(path, Number(process.argv[3] ?? 0));
  console.log(`Created ${path}`);
}
