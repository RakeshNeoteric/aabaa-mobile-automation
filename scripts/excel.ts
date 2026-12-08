/**
 * Builds docs/Aabaa-QA-Test-Management.xlsx from test-cases/**\/*.yaml, plus run results.
 *
 *   npm run excel           # rebuild workbook from YAML + run history
 *   npm run excel:update    # record the latest run (reports/results.json) in history, then rebuild
 *
 * A case is "Passed" only if a test (or a test.step) carrying its ID passed in the latest run
 * that executed it. Cases never executed stay "Not Run"; planned Blocked/Manual cases keep that status.
 */
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { parse } from 'yaml';

const ROOT = path.resolve(__dirname, '..');
const CASES_DIR = path.join(ROOT, 'test-cases');
const RESULTS = path.join(ROOT, 'reports/results.json');
const HISTORY = path.join(ROOT, 'docs/execution-history.json');
const OUT = path.join(ROOT, 'docs/Aabaa-QA-Test-Management.xlsx');
const TC_ID = /TC-[A-Z]?\d+(?:\.\d+)+/g;

type Case = {
  id: string; story: string; type: string; priority: string; scenario: string; description: string;
  preconditions: string; data: string; steps: Step[] | string; expected: string;
  status: 'Ready' | 'Blocked' | 'Manual' | 'On Hold'; blockedReason?: string; automation?: string; creates?: boolean;
  module: string; app: string; sheet: 'Test Cases' | 'Multilingual'; language?: string;
};
type Story = { id: string; title: string; acceptance: string; module: string };
type Defect = Record<string, string>;
type RunCase = { status: 'Passed' | 'Failed' | 'Skipped' | 'Not Run'; actual: string; screenshot: string; duration: number; project: string };
type Run = { id: string; date: string; summary: Record<string, number>; cases: Record<string, RunCase> };

// ---------- load YAML ----------
function loadCases() {
  const cases: Case[] = [];
  const stories: Story[] = [];
  const files = fs.readdirSync(CASES_DIR, { recursive: true }) as string[];
  for (const rel of files.filter((f) => f.endsWith('.yaml') && !f.endsWith('defects.yaml')).sort()) {
    const doc = parse(fs.readFileSync(path.join(CASES_DIR, rel), 'utf8'), { merge: true, maxAliasCount: -1 });
    const sheet = doc.sheet === 'Multilingual' ? 'Multilingual' : 'Test Cases';
    for (const s of doc.stories ?? []) if (!stories.some((x) => x.id === s.id)) stories.push({ ...s, module: doc.module });
    for (const c of doc.cases ?? []) cases.push({ ...c, module: doc.module, app: doc.app ?? 'KUT', sheet });
  }
  const ids = new Set<string>();
  for (const c of cases) {
    if (ids.has(c.id)) throw new Error(`Duplicate test case id ${c.id}`);
    ids.add(c.id);
  }
  return { cases, stories };
}

// ---------- read a Playwright JSON report ----------
type PwStep = { title: string; error?: { message?: string }; steps?: PwStep[] };
type PwResult = { status: string; duration: number; error?: { message?: string }; steps?: PwStep[]; attachments?: { name: string; path?: string }[] };
type PwTest = { projectName: string; results: PwResult[] };
type PwSpec = { title: string; tests: PwTest[] };
type PwSuite = { title: string; specs?: PwSpec[]; suites?: PwSuite[] };

const firstLine = (m?: string) => (m ?? '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').find((l) => l.trim())?.trim().slice(0, 300) ?? '';

function collectRun(report: { suites: PwSuite[]; stats?: { startTime?: string } }): Run {
  const cases: Record<string, RunCase> = {};
  const set = (id: string, rc: RunCase) => {
    const prev = cases[id];
    // Failed beats Passed beats Skipped/Not Run when one case appears in several tests/projects.
    const rank = { Failed: 3, Passed: 2, Skipped: 1, 'Not Run': 0 } as const;
    if (!prev || rank[rc.status] > rank[prev.status]) cases[id] = rc;
  };
  const walk = (suite: PwSuite) => {
    for (const spec of suite.specs ?? []) {
      const ids = spec.title.match(TC_ID) ?? [];
      for (const t of spec.tests) {
        const r = t.results[t.results.length - 1];
        if (!r) continue;
        const shot = r.attachments?.find((a) => a.name.startsWith('screenshot'))?.path ?? '';
        const shotRel = shot ? path.relative(ROOT, shot) : '';
        const testStatus = r.status === 'passed' ? 'Passed' : r.status === 'skipped' ? 'Skipped' : 'Failed';
        // Step-level status for multi-case tests: steps titled with a TC id.
        const stepStatus: Record<string, RunCase['status']> = {};
        const stepError: Record<string, string> = {};
        const visit = (steps: PwStep[] = []) => {
          for (const s of steps) {
            for (const id of s.title.match(TC_ID) ?? []) {
              stepStatus[id] = s.error ? 'Failed' : stepStatus[id] === 'Failed' ? 'Failed' : 'Passed';
              if (s.error) stepError[id] = firstLine(s.error.message);
            }
            visit(s.steps);
          }
        };
        visit(r.steps);
        const failedAt = firstLine(r.error?.message);
        for (const id of ids) {
          let status: RunCase['status'] = testStatus;
          let actual = testStatus === 'Passed' ? 'As expected' : testStatus === 'Skipped' ? 'Skipped' : failedAt;
          if (testStatus === 'Failed' && ids.length > 1 && !Object.keys(stepStatus).length) {
            // Multi-case test that failed before its first case step (setup/fixture error).
            status = 'Not Run';
            actual = `Not executed: setup failed (${failedAt})`;
          } else if (testStatus === 'Failed' && Object.keys(stepStatus).length) {
            // Steps that passed before the failure count as passed; steps never reached are Not Run.
            status = stepStatus[id] ?? 'Not Run';
            actual = status === 'Passed' ? 'As expected' : status === 'Failed' ? (stepError[id] || failedAt) : 'Not reached: an earlier step failed';
          }
          set(id, { status, actual, screenshot: status === 'Failed' ? shotRel : '', duration: Math.round(r.duration / 1000), project: t.projectName });
        }
      }
    }
    for (const s of suite.suites ?? []) walk(s);
  };
  for (const s of report.suites) walk(s);
  const summary: Record<string, number> = {};
  for (const c of Object.values(cases)) summary[c.status] = (summary[c.status] ?? 0) + 1;
  const date = report.stats?.startTime ?? new Date().toISOString();
  return { id: `RUN-${date.replace(/[-:T]/g, '').slice(0, 12)}`, date, summary, cases };
}

function readHistory(): Run[] {
  try { return JSON.parse(fs.readFileSync(HISTORY, 'utf8')); } catch { return []; }
}

// ---------- workbook ----------
const HEADER_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } };
const INPUT_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
const TOTAL_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDEBF7' } };
const THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFBFBFBF' } }, left: { style: 'thin', color: { argb: 'FFBFBFBF' } },
  bottom: { style: 'thin', color: { argb: 'FFBFBFBF' } }, right: { style: 'thin', color: { argb: 'FFBFBFBF' } },
};
type Step = string | { do: string; expect?: string };

/** Fonts/borders like the team workbook; yellow "fill-in" columns; status dropdown + colours. */
function styleCaseSheet(ws: ExcelJS.Worksheet, statusKey: string, inputKeys: string[]) {
  ws.getRow(1).font = { name: 'Arial', bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  ws.getRow(1).height = 22;
  ws.views = [{ state: 'frozen', xSplit: 2, ySplit: 1 }];
  const inputCols = inputKeys.map((k) => ws.getColumn(k).number);
  ws.eachRow((row, i) => {
    if (i === 1) return;
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cell.font = cell.font?.bold ? cell.font : { name: 'Arial', size: 10 };
      cell.border = THIN;
      cell.alignment = { vertical: 'top', wrapText: true, horizontal: typeof cell.value === 'number' ? 'center' : 'left' };
      if (inputCols.includes(col)) cell.fill = INPUT_FILL;
    });
  });
  colourStatus(ws, statusKey);
  return ws;
}

function styleSummaryRow(r: ExcelJS.Row, total: boolean) {
  for (let col = 1; col <= 10; col++) {
    const cell = r.getCell(col);
    cell.font = { name: 'Arial', size: 11, bold: total };
    cell.border = THIN;
    cell.alignment = { horizontal: col === 1 ? 'left' : 'center', vertical: 'middle' };
    if (total) cell.fill = TOTAL_FILL;
  }
  r.getCell(10).numFmt = '0.0%';
}
const STATUS_FILL: Record<string, string> = {
  Passed: 'FFC6EFCE', Failed: 'FFFFC7CE', Blocked: 'FFFFEB9C', 'On Hold': 'FFFCE4D6', Skipped: 'FFDDEBF7',
};

function addSheet(wb: ExcelJS.Workbook, name: string, columns: { header: string; key: string; width: number }[], rows: Record<string, unknown>[]) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = columns;
  ws.addRows(rows);
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = HEADER_FILL;
  head.alignment = { vertical: 'middle', wrapText: true };
  ws.eachRow((row, i) => { if (i > 1) row.alignment = { vertical: 'top', wrapText: true }; });
  if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return ws;
}

function colourStatus(ws: ExcelJS.Worksheet, key: string) {
  const col = ws.getColumn(key);
  col.eachCell((cell, row) => {
    if (row === 1) return;
    const argb = STATUS_FILL[String(cell.value)];
    if (argb) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
  });
  // Dropdown so reviewers can set Blocked/Skipped by hand on manual cases.
  for (let r = 2; r <= ws.rowCount; r++) {
    ws.getCell(r, col.number).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Passed,Failed,Blocked,Not Run,On Hold,Skipped"'] };
  }
}

async function build() {
  const { cases, stories } = loadCases();
  const defects: Defect[] = parse(fs.readFileSync(path.join(CASES_DIR, 'defects.yaml'), 'utf8')).defects;
  const history = readHistory();

  // Latest known result per case across all runs (most recent run that executed it wins).
  const latest: Record<string, RunCase & { run: string; date: string }> = {};
  for (const run of history) {
    for (const [id, rc] of Object.entries(run.cases)) {
      if (rc.status === 'Not Run' && latest[id]) continue;
      latest[id] = { ...rc, run: run.id, date: run.date.slice(0, 10) };
    }
  }
  const statusOf = (c: Case) =>
    c.status === 'Blocked' ? 'Blocked' : latest[c.id]?.status ?? (c.status === 'On Hold' ? 'On Hold' : 'Not Run');

  const wb = new ExcelJS.Workbook();
  wb.creator = 'mobile-tests';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true; // Summary formulas recalculate when opened

  // Summary goes first; it is filled in after the case sheets exist (see below).
  const summarySheet = wb.addWorksheet('Summary', { views: [{ state: 'frozen', ySplit: 4 }] });
  summarySheet.columns = [{ width: 46 }, ...Array(9).fill({ width: 12 })];
  summarySheet.getCell('A1').value = 'Test Suite: Aabaa Kut, mobile UI automation (Mobilewright, Android)';
  summarySheet.getCell('A1').font = { name: 'Arial', bold: true, size: 16, color: { argb: 'FF1F3864' } };
  summarySheet.getCell('A2').font = { name: 'Arial', italic: true, size: 10, color: { argb: 'FF595959' } };
  const sh = summarySheet.getRow(4);
  sh.values = ['Section', 'Total', 'Automated', 'Manual', 'On Hold', 'Pass', 'Fail', 'Blocked', 'Not Run', 'Pass %'];
  sh.eachCell((c) => { c.font = { name: 'Arial', bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HEADER_FILL; c.alignment = { horizontal: 'center', vertical: 'middle' }; c.border = THIN; });

  // Dashboard
  const all = cases.map((c) => ({ c, s: statusOf(c) }));
  const count = (pred: (x: { c: Case; s: string }) => boolean) => all.filter(pred).length;
  const statuses = ['Passed', 'Failed', 'Blocked', 'Not Run', 'Skipped'];
  const modules = [...new Set(cases.map((c) => c.module))];
  const dash = wb.addWorksheet('Dashboard');
  dash.columns = [{ width: 34 }, ...statuses.map(() => ({ width: 12 })), { width: 10 }, { width: 14 }];
  dash.addRow(['Aabaa QA: KUT mobile UI automation (Mobilewright, Android)']).font = { bold: true, size: 14 };
  dash.addRow([`Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · last run: ${history.at(-1)?.id ?? 'none yet'}`]);
  dash.addRow([]);
  const hdr = dash.addRow(['Module', ...statuses, 'Total', 'Pass rate']);
  hdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hdr.fill = HEADER_FILL;
  for (const m of [...modules, 'TOTAL']) {
    const inM = (x: { c: Case }) => m === 'TOTAL' || x.c.module === m;
    const vals = statuses.map((s) => count((x) => inM(x) && x.s === s));
    const executed = vals[0] + vals[1];
    const row = dash.addRow([m, ...vals, count(inM), executed ? `${Math.round((vals[0] / executed) * 100)}%` : '-']);
    if (m === 'TOTAL') row.font = { bold: true };
  }
  dash.addRow([]);
  dash.addRow(['Open defects', defects.filter((d) => d.status !== 'Fixed').length]).font = { bold: true };
  dash.addRow(['Automated cases', cases.filter((c) => c.automation).length]);
  dash.addRow(['Rule', 'A case is Passed only if it was executed and verified in a run.']);

  addSheet(wb, 'User Stories', [
    { header: 'Story ID', key: 'id', width: 10 }, { header: 'Module', key: 'module', width: 22 },
    { header: 'Title', key: 'title', width: 34 }, { header: 'Acceptance criteria', key: 'acceptance', width: 80 },
    { header: '# Cases', key: 'n', width: 9 },
  ], stories.map((s) => ({ ...s, n: cases.filter((c) => c.story === s.id).length })));

  // ---------- Test Cases / Multilingual (layout of the team's "01-new-user-signup" workbook) ----------
  const storyTitle = new Map(stories.map((st) => [st.id, st.title]));
  const sectionOf = (c: Case) => `${c.sheet === 'Multilingual' ? 'L10N ' : ''}${c.story} ${storyTitle.get(c.story) ?? ''}`.trim();
  const PRIORITY: Record<string, string> = { P1: 'High', P2: 'Medium', P3: 'Low' };
  const defectsFor = (id: string) => defects.filter((d) => String(d.cases ?? '').split(/[,\s]+/).includes(id)).map((d) => d.id).join(', ');
  const stepText = (st: Step) => (typeof st === 'string' ? st : st.do);
  const tcCols = [
    { header: 'S.No', key: 'sno', width: 6 }, { header: 'Test Case ID', key: 'id', width: 13 },
    { header: 'Feature', key: 'feature', width: 18 }, { header: 'Section', key: 'section', width: 30 },
    { header: 'Test Case Title', key: 'scenario', width: 40 }, { header: 'Priority', key: 'priority', width: 9 },
    { header: 'Type', key: 'kind', width: 11 }, { header: 'Creates Data', key: 'creates', width: 9 },
    { header: 'Preconditions', key: 'preconditions', width: 34 }, { header: 'Test Data', key: 'data', width: 24 },
    { header: 'Test Steps', key: 'steps', width: 50 }, { header: 'Expected Result', key: 'expected', width: 46 },
    { header: 'Actual Result', key: 'actual', width: 40 }, { header: 'Status', key: 'status', width: 10 },
    { header: 'Defect ID', key: 'defect', width: 10 }, { header: 'Tested By', key: 'testedBy', width: 16 },
    { header: 'Test Date', key: 'testDate', width: 12 }, { header: 'Remarks', key: 'remarks', width: 40 },
  ];
  const tcRow = (c: Case, i: number) => {
    const r = latest[c.id];
    const status = statusOf(c);
    const executed = r && (r.status === 'Passed' || r.status === 'Failed');
    const notes = [c.blockedReason, r?.screenshot ? `Screenshot: ${r.screenshot}` : '', c.automation ? `Script: ${c.automation}` : '']
      .filter(Boolean).join('\n');
    return {
      sno: i + 1, id: c.id, feature: c.module, section: sectionOf(c), scenario: c.scenario,
      priority: PRIORITY[c.priority] ?? c.priority, kind: c.automation ? 'Automated' : 'Manual',
      creates: c.creates ? 'Yes' : 'No', preconditions: c.preconditions, data: c.data,
      steps: Array.isArray(c.steps) ? c.steps.map((st, n) => `${n + 1}. ${stepText(st)}`).join('\n') : c.steps,
      expected: c.expected, actual: c.status === 'Blocked' ? '' : r?.actual ?? '', status,
      defect: defectsFor(c.id), testedBy: executed ? 'Automation (Mobilewright)' : '', testDate: executed ? r.date : '',
      remarks: notes, language: c.language ?? '',
    };
  };
  const tcCases = cases.filter((c) => c.sheet === 'Test Cases');
  const mlCases = cases.filter((c) => c.sheet === 'Multilingual');
  const tcSheet = styleCaseSheet(addSheet(wb, 'Test Cases', tcCols, tcCases.map(tcRow)), 'status', ['actual', 'status', 'defect', 'testedBy', 'testDate', 'remarks']);
  const mlSheet = styleCaseSheet(addSheet(wb, 'Multilingual Testing', [...tcCols, { header: 'Language', key: 'language', width: 10 }], mlCases.map(tcRow)),
    'status', ['actual', 'status', 'defect', 'testedBy', 'testDate', 'remarks']);

  // ---------- Test Steps: one row per step ----------
  const stepRows: Record<string, unknown>[] = [];
  const firstStepRows: number[] = [];
  for (const c of cases) {
    const steps: Step[] = Array.isArray(c.steps) ? c.steps : [c.steps];
    const status = statusOf(c);
    const r = latest[c.id];
    steps.forEach((st, n) => {
      const last = n === steps.length - 1;
      if (n === 0) firstStepRows.push(stepRows.length + 2);
      stepRows.push({
        id: c.id, title: n === 0 ? c.scenario : '', step: n + 1, action: stepText(st),
        expected: typeof st === 'string' ? (last ? c.expected : '') : st.expect ?? (last ? c.expected : ''),
        actual: last && c.status !== 'Blocked' ? r?.actual ?? '' : '', status,
      });
    });
  }
  const stepsSheet = styleCaseSheet(addSheet(wb, 'Test Steps', [
    { header: 'Test Case ID', key: 'id', width: 13 }, { header: 'Test Case Title', key: 'title', width: 36 },
    { header: 'Step #', key: 'step', width: 7 }, { header: 'Step Action', key: 'action', width: 50 },
    { header: 'Expected Result (step)', key: 'expected', width: 50 }, { header: 'Actual Result', key: 'actual', width: 36 },
    { header: 'Step Status', key: 'status', width: 11 },
  ], stepRows), 'status', ['actual', 'status']);
  for (const r of firstStepRows) { stepsSheet.getCell(r, 1).font = { name: 'Arial', bold: true, size: 10 }; stepsSheet.getCell(r, 2).font = { name: 'Arial', bold: true, size: 10 }; }

  // ---------- Summary (first sheet): one row per section, live COUNTIFS so manual edits recalculate ----------
  const summary = wb.getWorksheet('Summary')!;
  summary.getCell('A2').value = `App: Aabaa Kut (debug APK, com.aabaa.kut.dev) · Source: test-cases/kut/*.yaml · generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · last run: ${history.at(-1)?.id ?? 'none yet'}`;
  const sections = [...new Set([...tcCases, ...mlCases].map(sectionOf))];
  const ref = (sheet: string, col: string) => `'${sheet}'!$${col}:$${col}`;
  const countIfs = (row: number, extra?: [string, string]) =>
    ['Test Cases', 'Multilingual Testing'].map((sh) =>
      `COUNTIFS(${ref(sh, 'D')},$A${row}${extra ? `,${ref(sh, extra[0])},"${extra[1]}"` : ''})`).join('+');
  let row = 5;
  for (const sec of sections) {
    const inSec = all.filter((x) => sectionOf(x.c) === sec);
    const n = (pred: (x: { c: Case; s: string }) => boolean) => inSec.filter(pred).length;
    const vals = {
      total: inSec.length, auto: n((x) => !!x.c.automation), manual: n((x) => !x.c.automation),
      hold: n((x) => x.s === 'On Hold'), pass: n((x) => x.s === 'Passed'), fail: n((x) => x.s === 'Failed'),
      blocked: n((x) => x.s === 'Blocked'), notRun: n((x) => x.s === 'Not Run' || x.s === 'Skipped'),
    };
    const r = summary.getRow(row);
    r.values = [
      sec,
      { formula: countIfs(row), result: vals.total },
      { formula: countIfs(row, ['G', 'Automated']), result: vals.auto },
      { formula: countIfs(row, ['G', 'Manual']), result: vals.manual },
      { formula: countIfs(row, ['N', 'On Hold']), result: vals.hold },
      { formula: countIfs(row, ['N', 'Passed']), result: vals.pass },
      { formula: countIfs(row, ['N', 'Failed']), result: vals.fail },
      { formula: countIfs(row, ['N', 'Blocked']), result: vals.blocked },
      { formula: `${countIfs(row, ['N', 'Not Run'])}+${countIfs(row, ['N', 'Skipped'])}`, result: vals.notRun },
      { formula: `IF(B${row}=0,0,F${row}/B${row})`, result: vals.total ? vals.pass / vals.total : 0 },
    ];
    styleSummaryRow(r, false);
    row++;
  }
  const totalRow = summary.getRow(row);
  const sum = (col: string) => ({ formula: `SUM(${col}5:${col}${row - 1})` });
  totalRow.values = ['Total', sum('B'), sum('C'), sum('D'), sum('E'), sum('F'), sum('G'), sum('H'), sum('I'),
    { formula: `IF(B${row}=0,0,F${row}/B${row})` }];
  styleSummaryRow(totalRow, true);
  row += 2;
  summary.getCell(`A${row}`).value = 'How to use this workbook';
  summary.getCell(`A${row}`).font = { name: 'Arial', bold: true, size: 12, color: { argb: 'FF1F3864' } };
  [
    'Test Cases: one row per case. Yellow columns (Actual Result … Remarks) are filled by the automation after each run, or by a tester for manual cases.',
    'Test Steps: the same cases broken into numbered steps with the expected result of each step.',
    'Status values: Passed, Failed, Blocked, Not Run, On Hold, Skipped. A case is Passed only if it was executed and verified.',
    'This Summary counts the Status column with formulas, so a manual status change updates it automatically.',
    'Dashboard: the same numbers per module. Defect ID refers to test-cases/defects.yaml.',
    'Regenerate with: npm run excel  ·  after a test run: npm run excel:update',
  ].forEach((line, i) => { const c = summary.getCell(`A${row + 1 + i}`); c.value = `• ${line}`; c.font = { name: 'Arial', size: 10 }; });
  void tcSheet; void mlSheet;

  addSheet(wb, 'Test Data', [
    { header: 'Item', key: 'item', width: 30 }, { header: 'Value / source', key: 'value', width: 60 }, { header: 'Used by', key: 'used', width: 40 },
  ], [
    { item: 'Main test account', value: 'TEST_USER_PHONE / TEST_USER_OTP in .env (not stored here)', used: 'All main-account scenarios; same account for every language' },
    { item: 'New users', value: 'Random 10-digit 9xxxxxxxxx + "QA First Last" (test-data/generators.ts)', used: 'Signup, real join (only when a scenario needs a new user)' },
    { item: 'Join target Kutcom', value: 'QA Lotus Residency (owned by main account), existing house 12A', used: 'TC-3.1.03, TC-3.1.08' },
    { item: 'GPS', value: 'Hyderabad 17.3850, 78.4867 · no-Kutcom spot: Leh 34.1526, 77.5771', used: 'Epic 2, Epic 3' },
    { item: 'Dummy contacts', value: 'QA Neighbour Anil/Bhavna/Chetan, QA Tud Plumber/Electrician/Milkman (random numbers)', used: 'Invite neighbours, Add Tuds' },
    { item: 'Gallery image', value: 'test-assets/kutcom-avatar.jpg → /sdcard/Pictures', used: 'Kutcom avatar' },
  ]);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await wb.xlsx.writeFile(OUT);
  console.log(`Wrote ${path.relative(ROOT, OUT)}: ${cases.length} cases, ${stories.length} stories, ${defects.length} defects, ${history.length} runs.`);
}

async function main() {
  if (process.argv.includes('--update')) {
    if (!fs.existsSync(RESULTS)) throw new Error(`No ${path.relative(ROOT, RESULTS)}: run the tests first.`);
    const run = collectRun(JSON.parse(fs.readFileSync(RESULTS, 'utf8')));
    const history = readHistory().filter((r) => r.id !== run.id);
    history.push(run);
    fs.mkdirSync(path.dirname(HISTORY), { recursive: true });
    fs.writeFileSync(HISTORY, JSON.stringify(history, null, 2));
    console.log(`Recorded ${run.id}: ${JSON.stringify(run.summary)}`);
  }
  await build();
}

main().catch((e) => { console.error(e); process.exit(1); });
