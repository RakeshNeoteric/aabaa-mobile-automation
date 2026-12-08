/**
 * Fill docs/01-new-user-signup.xlsx with the results of a run of
 * tests/kut/flows/01-new-user-signup.test.ts, as a copy per platform (the original is not changed):
 *
 *   npm run excel:signup -- ios        # → docs/results/01-new-user-signup-ios.xlsx
 *   npm run excel:signup -- android    # → docs/results/01-new-user-signup-android.xlsx
 *   (optional 2nd arg: path to a Playwright JSON report; default reports/results.json)
 *
 * Status values follow the workbook's drop-down: Pass, Fail, Blocked, Skipped, Not Run.
 * Only cases the run executed are changed; everything else keeps the workbook's value.
 */
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';

const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(ROOT, 'docs/01-new-user-signup.xlsx');
const platform = (process.argv[2] ?? 'android').toLowerCase();
const report = path.resolve(ROOT, process.argv[3] ?? 'reports/results.json');
const OUT_DIR = path.join(ROOT, 'docs/results');
const OUT = path.join(OUT_DIR, `01-new-user-signup-${platform}.xlsx`);

type Ann = { type: string; description?: string };
type PwResult = { status: string; error?: { message?: string }; startTime?: string };
type PwTest = { projectName: string; annotations?: Ann[]; results: PwResult[] };
type PwSpec = { title: string; tests: PwTest[] };
type PwSuite = { specs?: PwSpec[]; suites?: PwSuite[] };

const clean = (m?: string) =>
  (m ?? '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 2).join(' ').slice(0, 300);

type Outcome = { status: 'Pass' | 'Fail' | 'Skipped'; actual: string; remarks: string; date: Date };

function readOutcomes(): Map<string, Outcome> {
  if (!fs.existsSync(report)) throw new Error(`No report at ${report}. Run the suite first.`);
  const json = JSON.parse(fs.readFileSync(report, 'utf8')) as { suites: PwSuite[] };
  const out = new Map<string, Outcome>();
  const visit = (s: PwSuite) => {
    for (const spec of s.specs ?? []) {
      const id = /^SGN-\d+/.exec(spec.title)?.[0];
      if (!id) continue;
      for (const t of spec.tests) {
        if (!t.projectName.startsWith(platform)) continue;
        const r = t.results[t.results.length - 1];
        if (!r) continue;
        const notes = (t.annotations ?? []).filter((a) => a.type === 'Actual').map((a) => a.description).join('; ');
        const skipWhy = (t.annotations ?? []).filter((a) => a.type === 'skip').map((a) => a.description).join('; ');
        const date = r.startTime ? new Date(r.startTime) : new Date();
        if (r.status === 'passed') out.set(id, { status: 'Pass', actual: notes || 'As expected', remarks: `Automated run on ${platform}`, date });
        else if (r.status === 'skipped') out.set(id, { status: 'Skipped', actual: '', remarks: skipWhy || 'Skipped', date });
        else out.set(id, { status: 'Fail', actual: [notes, clean(r.error?.message)].filter(Boolean).join(' | '), remarks: `Automated run on ${platform}; see HTML report`, date });
      }
    }
    s.suites?.forEach(visit);
  };
  json.suites.forEach(visit);
  return out;
}

/** Column number by header text in row 1. */
function columns(ws: ExcelJS.Worksheet): Record<string, number> {
  const map: Record<string, number> = {};
  ws.getRow(1).eachCell((cell, col) => (map[String(cell.value ?? '').trim()] = col));
  return map;
}

(async () => {
  const outcomes = readOutcomes();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(SOURCE);
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');

  const cases = wb.getWorksheet('Test Cases')!;
  const c = columns(cases);
  let updated = 0;
  cases.eachRow((row, i) => {
    if (i === 1) return;
    const o = outcomes.get(String(row.getCell(c['Test Case ID']).value ?? '').trim());
    if (!o) return;
    row.getCell(c['Actual Result']).value = o.actual;
    row.getCell(c['Status']).value = o.status;
    row.getCell(c['Tested By']).value = 'Automation (Mobilewright)';
    row.getCell(c['Test Date']).value = fmt(o.date);
    row.getCell(c['Remarks']).value = o.remarks;
    updated++;
  });

  const steps = wb.getWorksheet('Test Steps');
  if (steps) {
    const s = columns(steps);
    steps.eachRow((row, i) => {
      if (i === 1) return;
      const o = outcomes.get(String(row.getCell(s['Test Case ID']).value ?? '').trim());
      if (o && s['Step Status']) row.getCell(s['Step Status']).value = o.status;
    });
  }

  const summary = wb.getWorksheet('Summary');
  if (summary) summary.getCell('A2').value = `${summary.getCell('A2').value ?? ''} · Results: automated run on ${platform}, ${fmt(new Date())}`;
  wb.calcProperties.fullCalcOnLoad = true; // recount the Summary formulas when opened

  fs.mkdirSync(OUT_DIR, { recursive: true });
  await wb.xlsx.writeFile(OUT);
  const count = (st: string) => [...outcomes.values()].filter((o) => o.status === st).length;
  console.log(`Wrote ${path.relative(ROOT, OUT)}: ${updated} cases updated (Pass ${count('Pass')}, Fail ${count('Fail')}, Skipped ${count('Skipped')})`);
})();
