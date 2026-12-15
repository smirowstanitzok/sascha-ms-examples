// test/validate.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { validateCsv } from '../src/validate.ts';
import { toExcelCsv } from '../src/report.ts';
import { validateWithZod } from '../src/schema-zod.ts';
import { validateWithValibot } from '../src/schema-valibot.ts';

const HEADER = 'Frame number;Model;Type;Purchase price;Purchase date;Station;Battery (Wh);Service email';
const csv = (...rows: string[]) => Readable.from(['\uFEFF' + [HEADER, ...rows].join('\r\n')]);

for (const [name, validator] of [['Zod', validateWithZod], ['Valibot', validateWithValibot]] as const) {
  describe(`CSV validation with ${name}`, () => {
    it('converts a valid row to cents and an ISO date', async () => {
      const result = await validateCsv(csv('WR104234;Mountain Goat E7;E-Bike;3.249,00;01.03.2025;S02;625;workshop@bikestation.example'), { validator });
      assert.equal(result.errors.length, 0);
      assert.deepEqual(result.valid[0], {
        frameNo: 'WR104234', model: 'Mountain Goat E7', type: 'E-Bike', priceCents: 324900,
        purchasedOn: '2025-03-01', station: 'S02', batteryWh: 625, serviceEmail: 'workshop@bikestation.example',
      });
    });

    it('reports all errors of a row with the Excel line number', async () => {
      const result = await validateCsv(csv(
        'WR104233;City Hopper 3;City;649,00;14.02.2025;S01;;workshop@bikestation.example',
        'wr10423;Pack Mule;Cargo;4.100;30.02.2025;S3;;workshop@bikestation',
      ), { validator });
      assert.equal(result.rowsWithErrors, 1);
      assert.deepEqual(result.errors.map((e) => [e.line, e.column]), [
        [3, 'Frame number'], [3, 'Purchase date'], [3, 'Station'], [3, 'Service email'],
      ]);
      assert.match(result.errors[1].message, /30\.02\.2025 does not exist/);
    });

    it('checks the two-column rule even with other errors', async () => {
      const result = await validateCsv(csv('WR104236;Tourer 28;Trekking;1.249.00;12.05.2025;S01;500;workshop@bikestation.example'), { validator });
      assert.deepEqual(result.errors.map((e) => e.column), ['Purchase price', 'Battery (Wh)']);
    });

    it('falls back to default messages where no custom message exists', async () => {
      const result = await validateCsv(csv('WR104234;Mountain Goat E7;E-Bike;3.249,00;01.03.2025;S02;50;workshop@bikestation.example'), { validator });
      assert.equal(result.errors[0].column, 'Battery (Wh)');
      assert.match(result.errors[0].message, /100/);
    });
  });
}

describe('File and report', () => {
  it('aborts with a clear message if a column is missing', async () => {
    const stream = Readable.from(['Frame number;Model\r\nWR104233;City Hopper 3']);
    await assert.rejects(validateCsv(stream, { validator: validateWithZod }), /missing in the file: Type, Purchase price/);
  });

  it('writes the report with BOM and semicolon for Excel', () => {
    const text = toExcelCsv([{ line: 4, column: 'Station', value: 'S3', message: 'Please enter the station as S and two digits.' }]);
    assert.ok(text.startsWith('\uFEFFLine;Column;'));
    assert.ok(text.includes('\r\n4;Station;S3;'));
  });
});
