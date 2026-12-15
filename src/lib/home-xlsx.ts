import { PHASE_META, type HomeAnalyticsSummary } from "@/lib/home-tracker";
import type { Profile } from "@/lib/types";

/**
 * Pure TypeScript, zero-dependency Microsoft Excel (.xlsx) OpenXML workbook
 * builder. Produces a genuine multi-sheet .xlsx file with styled headers,
 * borders, currency/percent formatting, frozen header panes, auto column
 * widths, and live Excel formulas (=SUM, =percent, =variance, running total).
 */

type CellStyle =
  | "default"
  | "title"
  | "subtitle"
  | "header"
  | "text"
  | "textBold"
  | "muted"
  | "currency"
  | "currencyBold"
  | "currencyPositive"
  | "currencyNegative"
  | "percent"
  | "percentBold"
  | "int"
  | "intBold"
  | "totalLabel"
  | "totalCurrency"
  | "totalInt"
  | "totalPercent";

interface CellSpec {
  v?: string | number | null;
  f?: string; // Excel formula without leading '='
  s?: CellStyle;
}

interface SheetSpec {
  name: string;
  colWidths: number[];
  freezeRow?: number;
  rows: (CellSpec | null)[][];
}

const STYLE_INDEX: Record<CellStyle, number> = {
  default: 0,
  title: 1,
  subtitle: 2,
  header: 3,
  text: 4,
  textBold: 5,
  muted: 6,
  currency: 7,
  currencyBold: 8,
  currencyPositive: 9,
  currencyNegative: 10,
  percent: 11,
  percentBold: 12,
  int: 13,
  intBold: 14,
  totalLabel: 15,
  totalCurrency: 16,
  totalInt: 17,
  totalPercent: 18,
};

function colLetter(colIdx0: number): string {
  let n = colIdx0 + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip control chars invalid in XML 1.0
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, " ");
}

function buildWorksheetXml(sheet: SheetSpec): string {
  const colsXml = sheet.colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join("");

  const sheetViewsXml = sheet.freezeRow
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sheet.freezeRow}" topLeftCell="A${
        sheet.freezeRow + 1
      }" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;

  const rowsXml: string[] = [];
  for (let r = 0; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    if (!row || row.length === 0) continue;
    const rowNum = r + 1;
    const isTitle = row[0]?.s === "title";
    const isHeader = row.some((c) => c?.s === "header");
    const ht = isTitle ? ` ht="26" customHeight="1"` : isHeader ? ` ht="22" customHeight="1"` : "";
    const cells: string[] = [];

    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (!cell) continue;
      const ref = `${colLetter(c)}${rowNum}`;
      const sIdx = STYLE_INDEX[cell.s ?? "default"];
      if (cell.f) {
        const cachedVal = typeof cell.v === "number" && Number.isFinite(cell.v) ? `<v>${cell.v}</v>` : "";
        cells.push(`<c r="${ref}" s="${sIdx}"><f>${xmlEscape(cell.f)}</f>${cachedVal}</c>`);
      } else if (typeof cell.v === "number" && Number.isFinite(cell.v)) {
        cells.push(`<c r="${ref}" s="${sIdx}"><v>${cell.v}</v></c>`);
      } else if (cell.v !== undefined && cell.v !== null && cell.v !== "") {
        cells.push(
          `<c r="${ref}" s="${sIdx}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(
            String(cell.v)
          )}</t></is></c>`
        );
      } else if (cell.s) {
        cells.push(`<c r="${ref}" s="${sIdx}"/>`);
      }
    }
    rowsXml.push(`<row r="${rowNum}"${ht}>${cells.join("")}</row>`);
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${sheetViewsXml}
<cols>${colsXml}</cols>
<sheetData>${rowsXml.join("")}</sheetData>
</worksheet>`;
}

function buildStylesXml(currencySymbol: string): string {
  const sym = xmlEscape(currencySymbol);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="&quot;${sym}&quot;#,##0"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
    <numFmt numFmtId="166" formatCode="#,##0"/>
  </numFmts>
  <fonts count="7">
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><b/><sz val="16"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF059669"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFDC2626"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE2E8F0"/></left>
      <right style="thin"><color rgb="FFE2E8F0"/></right>
      <top style="thin"><color rgb="FFE2E8F0"/></top>
      <bottom style="thin"><color rgb="FFE2E8F0"/></bottom>
      <diagonal/>
    </border>
    <border>
      <top style="medium"><color rgb="FF0F766E"/></top>
      <bottom style="double"><color rgb="FF0F766E"/></bottom>
      <left/><right/><diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="19">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="4" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>`;
}

/* ---------- Minimal PKZIP (STORE, method 0) Builder ---------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(files: { path: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBytes = enc.encode(f.path);
    const crc = crc32(f.data);
    const size = f.data.length;

    const local = new Uint8Array(30 + nameBytes.length + size);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x21, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    local.set(f.data, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    out.set(p, pos);
    pos += p.length;
  }
  out.set(eocd, pos);
  return out;
}

/* ---------- Public Workbook Generator ---------- */

export function buildHomeTrackerXlsx({
  householdName,
  rangeLabel,
  currency,
  summary,
  members,
  projectBudget,
}: {
  householdName: string;
  rangeLabel: string;
  currency: string;
  summary: HomeAnalyticsSummary;
  members: Profile[];
  projectBudget: number | null;
}): Uint8Array {
  const sym = currency === "INR" ? "₹" : `${currency} `;
  const memberById = new Map(members.map((m) => [m.id, m] as const));

  // ---------------- Sheet 1: Executive Summary ----------------
  const execRows: (CellSpec | null)[][] = [
    [{ v: `${householdName} — Home Purchase & Renovation Master Tracker`, s: "title" }],
    [
      {
        v: `Window: ${rangeLabel} · Generated live from Duddify on ${new Date().toISOString().slice(0, 10)} · ${summary.items.length} entries`,
        s: "subtitle",
      },
    ],
    [],
    [
      { v: "Key Financial Metric", s: "header" },
      { v: "Amount", s: "header" },
      { v: "Share / Status", s: "header" },
      { v: "Notes", s: "header" },
    ],
    [
      { v: "Total Home Project Outlay", s: "textBold" },
      { v: summary.totalProjectSpend, s: "currencyBold" },
      { v: 1, s: "percentBold" },
      { v: "Complete purchase, loan, registration, legal & renovation spend", s: "muted" },
    ],
    [
      { v: "Couple's Net Contribution", s: "textBold" },
      { v: summary.coupleNetOutOfPocket, s: "currencyPositive" },
      {
        v: summary.totalProjectSpend
          ? summary.coupleNetOutOfPocket / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      { v: "Paid directly by couple (excluding parents' contributions)", s: "muted" },
    ],
    [
      { v: "Parents' Contributions (Appayya / Maava / Ajji)", s: "textBold" },
      { v: summary.parentsContributionTotal, s: "currencyPositive" },
      {
        v: summary.totalProjectSpend
          ? summary.parentsContributionTotal / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      {
        v:
          summary.familyContributors.length > 0
            ? summary.familyContributors.map((c) => `${c.label} (${c.count})`).join(", ")
            : "Explicit parent/family contributions only",
        s: "muted",
      },
    ],
    [
      { v: "Down Payment & Purchase", s: "text" },
      { v: summary.downpaymentTotal, s: "currency" },
      {
        v: summary.totalProjectSpend
          ? summary.downpaymentTotal / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      { v: "Booking token, down payment & purchase payments", s: "muted" },
    ],
    [
      { v: "Loan & EMI Paid", s: "text" },
      { v: summary.loanTotal, s: "currency" },
      {
        v: summary.totalProjectSpend
          ? summary.loanTotal / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      { v: "Home loan EMIs, prepayments & bank charges", s: "muted" },
    ],
    [
      { v: "Registration & Stamp Duty", s: "text" },
      { v: summary.registrationTotal, s: "currency" },
      {
        v: summary.totalProjectSpend
          ? summary.registrationTotal / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      { v: "Property registration, stamp duty, sale deed, khata & EC", s: "muted" },
    ],
    [
      { v: "Legal & Advocate Fees", s: "text" },
      { v: summary.legalTotal, s: "currency" },
      {
        v: summary.totalProjectSpend
          ? summary.legalTotal / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      { v: "Lawyer / advocate fees, legal opinion, notary & drafting", s: "muted" },
    ],
    [
      { v: "Renovation, Interiors & Works", s: "text" },
      { v: summary.renovationPhaseTotal, s: "currency" },
      {
        v: summary.totalProjectSpend
          ? summary.renovationPhaseTotal / summary.totalProjectSpend
          : 0,
        s: "percent",
      },
      { v: "Water, plumbing, carpentry, electrical, civil, paint, appliances & more", s: "muted" },
    ],
  ];

  if (projectBudget && projectBudget > 0) {
    const remaining = projectBudget - summary.totalProjectSpend;
    execRows.push(
      [],
      [
        { v: "Target Project Budget", s: "textBold" },
        { v: projectBudget, s: "currencyBold" },
        {
          v: summary.totalProjectSpend / projectBudget,
          s: "percentBold",
        },
        {
          v: remaining >= 0 ? "Within target budget" : "Over target budget",
          s: "muted",
        },
      ],
      [
        { v: "Budget Variance (Remaining)", s: "textBold" },
        {
          v: remaining,
          s: remaining >= 0 ? "currencyPositive" : "currencyNegative",
        },
        null,
        { v: "Target Budget minus Total Home Project Outlay", s: "muted" },
      ]
    );
  }

  // ---------------- Sheet 2: Category Breakdown (with Live Excel Formulas!) ----------------
  const catRows: (CellSpec | null)[][] = [
    [
      { v: "S.No", s: "header" },
      { v: "Phase", s: "header" },
      { v: "Home Category", s: "header" },
      { v: "Entries", s: "header" },
      { v: "Total Amount", s: "header" },
      { v: "% Share", s: "header" },
      { v: "Target Budget", s: "header" },
      { v: "Variance (Budget - Actual)", s: "header" },
      { v: "Avg / Entry", s: "header" },
      { v: "Largest Entry", s: "header" },
      { v: "Latest Date", s: "header" },
    ],
  ];

  const activeBuckets = summary.bucketSummaries.filter(
    (b) => b.bucket.id !== "parents" && (b.count > 0 || b.budget)
  );
  const firstDataRow = 2;
  const lastDataRow = firstDataRow + Math.max(0, activeBuckets.length - 1);
  const totalRowNum = lastDataRow + 1;

  activeBuckets.forEach((bs, idx) => {
    const rNum = firstDataRow + idx;
    const maxAmt = bs.items.length
      ? Math.max(...bs.items.map((x) => Number(x.tx.amount)))
      : 0;
    const avgAmt = bs.count ? bs.total / bs.count : 0;
    const budget = bs.budget ?? null;
    catRows.push([
      { v: idx + 1, s: "int" },
      { v: PHASE_META[bs.bucket.phase].shortLabel, s: "muted" },
      { v: bs.bucket.label, s: "textBold" },
      { v: bs.count, s: "int" },
      { v: bs.total, s: "currencyBold" },
      {
        v: summary.grossDocumentedTotal ? bs.total / summary.grossDocumentedTotal : 0,
        f: `IF($E$${totalRowNum}>0,E${rNum}/$E$${totalRowNum},0)`,
        s: "percent",
      },
      budget ? { v: budget, s: "currency" } : { v: "", s: "muted" },
      budget
        ? {
            v: budget - bs.total,
            f: `G${rNum}-E${rNum}`,
            s: budget - bs.total >= 0 ? "currencyPositive" : "currencyNegative",
          }
        : { v: "", s: "muted" },
      {
        v: avgAmt,
        f: `IF(D${rNum}>0,E${rNum}/D${rNum},0)`,
        s: "currency",
      },
      { v: maxAmt, s: "currency" },
      { v: bs.latestDate ?? "—", s: "muted" },
    ]);
  });

  if (activeBuckets.length > 0) {
    catRows.push([
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "GRAND TOTAL (DOCUMENTED)", s: "totalLabel" },
      {
        v: summary.items.length,
        f: `SUM(D${firstDataRow}:D${lastDataRow})`,
        s: "totalInt",
      },
      {
        v: summary.grossDocumentedTotal,
        f: `SUM(E${firstDataRow}:E${lastDataRow})`,
        s: "totalCurrency",
      },
      {
        v: 1,
        f: `SUM(F${firstDataRow}:F${lastDataRow})`,
        s: "totalPercent",
      },
      {
        v: activeBuckets.reduce((s, b) => s + (b.budget ?? 0), 0),
        f: `SUM(G${firstDataRow}:G${lastDataRow})`,
        s: "totalCurrency",
      },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
    ]);
  }

  // ---------------- Sheet 3: Monthly Matrix (Pivot) ----------------
  const months = summary.monthlyMatrix.months;
  const matrixHeader: CellSpec[] = [
    { v: "Category", s: "header" },
    { v: "Phase", s: "header" },
    ...months.map((m) => ({ v: m.label, s: "header" as CellStyle })),
    { v: "Row Total", s: "header" },
    { v: "% Share", s: "header" },
  ];
  const matrixSheetRows: (CellSpec | null)[][] = [matrixHeader];

  const mRows = summary.monthlyMatrix.rows;
  const mFirst = 2;
  const mLast = mFirst + Math.max(0, mRows.length - 1);
  const mTotalRow = mLast + 1;
  const firstMonthColIdx = 2; // Column C
  const lastMonthColIdx = firstMonthColIdx + Math.max(0, months.length - 1);
  const rowTotalColIdx = lastMonthColIdx + 1;

  mRows.forEach((mr, idx) => {
    const rNum = mFirst + idx;
    const cells: CellSpec[] = [
      { v: mr.bucket.label, s: "textBold" },
      { v: PHASE_META[mr.bucket.phase].shortLabel, s: "muted" },
    ];
    for (const m of months) {
      cells.push({ v: mr.byMonth[m.key] ?? 0, s: "currency" });
    }
    const rowSumFormula =
      months.length > 0
        ? `SUM(${colLetter(firstMonthColIdx)}${rNum}:${colLetter(lastMonthColIdx)}${rNum})`
        : undefined;
    cells.push({
      v: mr.total,
      f: rowSumFormula,
      s: "currencyBold",
    });
    const totColLetter = colLetter(rowTotalColIdx);
    cells.push({
      v: summary.grossDocumentedTotal ? mr.total / summary.grossDocumentedTotal : 0,
      f: `IF($${totColLetter}$${mTotalRow}>0,${totColLetter}${rNum}/$${totColLetter}$${mTotalRow},0)`,
      s: "percent",
    });
    matrixSheetRows.push(cells);
  });

  if (mRows.length > 0) {
    const totalCells: CellSpec[] = [
      { v: "MONTHLY TOTAL", s: "totalLabel" },
      { v: "", s: "totalLabel" },
    ];
    months.forEach((m, mIdx) => {
      const colL = colLetter(firstMonthColIdx + mIdx);
      totalCells.push({
        v: m.total,
        f: `SUM(${colL}${mFirst}:${colL}${mLast})`,
        s: "totalCurrency",
      });
    });
    const totColL = colLetter(rowTotalColIdx);
    totalCells.push({
      v: summary.grossDocumentedTotal,
      f: `SUM(${totColL}${mFirst}:${totColL}${mLast})`,
      s: "totalCurrency",
    });
    totalCells.push({ v: 1, s: "totalPercent" });
    matrixSheetRows.push(totalCells);
  }

  // ---------------- Sheet 4: Partner & Family Split ----------------
  const splitRows: (CellSpec | null)[][] = [
    [{ v: "Couple vs Parents' Contribution Summary", s: "title" }],
    [],
    [
      { v: "Contributor", s: "header" },
      { v: "Role / Group", s: "header" },
      { v: "Entries", s: "header" },
      { v: "Total Contributed", s: "header" },
      { v: "% of Total", s: "header" },
    ],
  ];

  const combinedTotal = summary.coupleNetOutOfPocket + summary.parentsContributionTotal;
  for (const m of summary.memberBreakdown) {
    splitRows.push([
      { v: m.name, s: "textBold" },
      { v: "Couple (Direct)", s: "text" },
      { v: m.count, s: "int" },
      { v: m.total, s: "currencyBold" },
      { v: combinedTotal ? m.total / combinedTotal : 0, s: "percent" },
    ]);
  }
  for (const fc of summary.familyContributors) {
    splitRows.push([
      { v: fc.label, s: "textBold" },
      { v: "Parents / Family Contribution", s: "text" },
      { v: fc.count, s: "int" },
      { v: fc.total, s: "currencyPositive" },
      { v: combinedTotal ? fc.total / combinedTotal : 0, s: "percent" },
    ]);
  }

  const parentItems = summary.parentContributionItems;
  if (parentItems.length > 0) {
    splitRows.push(
      [],
      [{ v: "1. Contributed by Parents (Salary / Income Entries)", s: "textBold" }],
      [
        { v: "Date", s: "header" },
        { v: "Contributor", s: "header" },
        { v: "Exact Note", s: "header" },
        { v: "Amount", s: "header" },
        { v: "Category", s: "header" },
      ]
    );
    for (const pi of parentItems) {
      splitRows.push([
        { v: pi.tx.occurred_on, s: "text" },
        { v: pi.familyContributor ?? "Parents", s: "textBold" },
        { v: pi.tx.note ?? "", s: "text" },
        { v: Number(pi.tx.amount), s: "currencyPositive" },
        { v: pi.category?.name ?? "Salary", s: "muted" },
      ]);
    }
  }

  if (summary.parentUsedExpenseItems.length > 0) {
    splitRows.push(
      [],
      [{ v: "2. Home Expenses Where Parents' Money Was Used", s: "textBold" }],
      [
        { v: "Date", s: "header" },
        { v: "Used Funds From", s: "header" },
        { v: "Exact Note", s: "header" },
        { v: "Amount", s: "header" },
        { v: "Spent On Category", s: "header" },
      ]
    );
    for (const pi of summary.parentUsedExpenseItems) {
      splitRows.push([
        { v: pi.tx.occurred_on, s: "text" },
        { v: pi.usedParentFund ?? "Parents", s: "textBold" },
        { v: pi.tx.note ?? "", s: "text" },
        { v: Number(pi.tx.amount), s: "currency" },
        { v: pi.bucket.label, s: "muted" },
      ]);
    }
  }

  // ---------------- Sheet 5: Master Transactions Ledger ----------------
  const chronological = [...summary.items].sort((a, b) =>
    a.tx.occurred_on.localeCompare(b.tx.occurred_on)
  );
  const ledgerRows: (CellSpec | null)[][] = [
    [
      { v: "S.No", s: "header" },
      { v: "Date", s: "header" },
      { v: "Phase", s: "header" },
      { v: "Category", s: "header" },
      { v: "Room / Area", s: "header" },
      { v: "Note / Description", s: "header" },
      { v: "Matched Rule", s: "header" },
      { v: "Paid By", s: "header" },
      { v: "Type", s: "header" },
      { v: "Amount", s: "header" },
      { v: "Running Total", s: "header" },
    ],
  ];

  let running = 0;
  chronological.forEach((item, idx) => {
    const rNum = idx + 2;
    const amt = Number(item.tx.amount);
    running += amt;
    const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
    ledgerRows.push([
      { v: idx + 1, s: "int" },
      { v: item.tx.occurred_on, s: "text" },
      { v: PHASE_META[item.bucket.phase].shortLabel, s: "muted" },
      { v: item.bucket.label, s: "textBold" },
      { v: item.room?.label ?? "", s: "muted" },
      { v: item.tx.note ?? "", s: "text" },
      { v: item.matchedReason ?? "", s: "muted" },
      { v: payer?.display_name ?? payer?.email ?? "—", s: "text" },
      { v: item.tx.type, s: "muted" },
      {
        v: amt,
        s: item.bucket.id === "parents" ? "currencyPositive" : "currency",
      },
      {
        v: running,
        f: idx === 0 ? `J2` : `K${rNum - 1}+J${rNum}`,
        s: "currencyBold",
      },
    ]);
  });

  if (chronological.length > 0) {
    const lastR = chronological.length + 1;
    ledgerRows.push([
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "TOTAL", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: `${chronological.length} entries`, s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      {
        v: running,
        f: `SUM(J2:J${lastR})`,
        s: "totalCurrency",
      },
      { v: "", s: "totalLabel" },
    ]);
  }

  const sheets: SheetSpec[] = [
    {
      name: "1 Executive Summary",
      colWidths: [38, 22, 16, 52],
      rows: execRows,
    },
    {
      name: "2 Category Breakdown",
      colWidths: [8, 20, 32, 11, 20, 12, 18, 22, 18, 18, 14],
      freezeRow: 1,
      rows: catRows,
    },
    {
      name: "3 Monthly Matrix",
      colWidths: [30, 18, ...months.map(() => 15), 18, 12],
      freezeRow: 1,
      rows: matrixSheetRows,
    },
    {
      name: "4 Partner & Family",
      colWidths: [26, 28, 36, 20, 18],
      rows: splitRows,
    },
    {
      name: "5 Master Ledger",
      colWidths: [8, 13, 18, 28, 20, 44, 22, 18, 12, 18, 20],
      freezeRow: 1,
      rows: ledgerRows,
    },
  ];

  // Assemble OpenXML package
  const enc = new TextEncoder();
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join("\n  ")}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map(
        (s, i) =>
          `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("\n    ")}
  </sheets>
</workbook>`;

  const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${
          i + 1
        }.xml"/>`
    )
    .join("\n  ")}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const zipFiles: { path: string; data: Uint8Array }[] = [
    { path: "[Content_Types].xml", data: enc.encode(contentTypesXml) },
    { path: "_rels/.rels", data: enc.encode(rootRelsXml) },
    { path: "xl/workbook.xml", data: enc.encode(workbookXml) },
    { path: "xl/_rels/workbook.xml.rels", data: enc.encode(wbRelsXml) },
    { path: "xl/styles.xml", data: enc.encode(buildStylesXml(sym)) },
    ...sheets.map((s, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      data: enc.encode(buildWorksheetXml(s)),
    })),
  ];

  return buildZip(zipFiles);
}
