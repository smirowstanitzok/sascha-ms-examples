// src/make-sample.ts
import { mkdirSync, writeFileSync } from 'node:fs';

// Windows-1252 encodes ä, ö, ü, ß and € as exactly one byte
const CP1252: Record<string, number> = { '€': 0x80, 'ä': 0xe4, 'ö': 0xf6, 'ü': 0xfc, 'ß': 0xdf, 'Ä': 0xc4, 'Ö': 0xd6, 'Ü': 0xdc };

export function encodeCp1252(text: string): Buffer {
  return Buffer.from(
    [...text].map((ch) => {
      const code = CP1252[ch] ?? ch.charCodeAt(0);
      if (code > 0xff) throw new Error(`Character "${ch}" is missing from the sample table`);
      return code;
    }),
  );
}

export const SAMPLE = [
  'Artikelnummer;Bezeichnung;Preis (€);Gültig ab;Mindestmenge',
  '412;Weizenmehl Type 550, 25 kg;18,90;01.01.2027;10',
  '00413;"Roggenmehl ""Type 1150"", 25 kg";21,40;01.01.2027;5',
  '00920;Butter süß, 10 kg;1.084,50;01.02.2027;1',
  '01107;Hefe frisch, 1 kg;2,35;46388;20',
  '01200;Mohn blau;;01.01.2027;1',
  '01310;Sesam geschält, 5 kg;12.5;31.02.2027;1',
].join('\r\n');

if (import.meta.main) {
  mkdirSync('data', { recursive: true });
  writeFileSync('data/price-list-ansi.csv', encodeCp1252(SAMPLE + '\r\n'));
  writeFileSync('data/price-list-utf8.csv', '\uFEFF' + SAMPLE + '\r\n');
  console.log('Sample files written to data/');
}
