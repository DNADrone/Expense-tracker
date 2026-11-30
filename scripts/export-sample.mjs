// Builds an Excel export of the hand-worked example year (tests/helpers.mjs) for the LibreOffice check.
// Usage: node scripts/export-sample.mjs [out.xlsx]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Ledger } from '../dist/js/core/model.js';
import { exportYearWorkbook } from '../dist/js/export/xlsx.js';
import { exampleYear } from '../tests/helpers.mjs';

const out = process.argv[2] ?? 'build-test/sample-export.xlsx';
const ledger = new Ledger([exampleYear()], '2027-12-31');
const template = new Uint8Array(await readFile(new URL('../public/template/expenditure-tracker-v2.xlsx', import.meta.url)));
const { bytes, notes } = await exportYearWorkbook(ledger, 2027, template);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, bytes);
console.log(`Wrote ${out} (${bytes.length} bytes)${notes.length ? '\n' + notes.join('\n') : ''}`);
