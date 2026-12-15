import type {
  BucketSummary,
  ClassifiedHomeTx,
  HomeAnalyticsSummary,
  HomeTrackerSettings,
} from "@/lib/home-tracker";
import type { Profile } from "@/lib/types";

/**
 * Executive-grade, zero-dependency OpenXML (.xlsx) workbook generator.
 *
 * Features:
 * - Merged title banners, freeze panes, auto-filters, zebra striping, corporate navy/emerald styling
 * - Dedicated worksheets:
 *    1. Overview & Charts (with 2 genuine embedded native Excel charts: BarChart + PieChart!)
 *    2. Purchase Loan & Legal (combines Initial Down Payment to Prev Owner, Loan & EMI,
 *       Registration & Stamp Duty, Legal Fees, and Property Valuation with live =SUMIF formulas)
 *    3..N. Dedicated worksheet per category (Carpentry, Tiles & Civil, Plumbing, Electrical,
 *       Water, Painting & Ceiling, Grill & Windows, Design & Labour, Appliances & Decor,
 *       Shifting & Society — including 0-entry upcoming tabs pre-wired with =SUM formulas!)
 *    N+1. Funding Split (Sanidhya & Adi vs Appayya / Maava / Ajji Salary inflows & usage)
 *    N+2. Master Ledger (Chronological all-rows audit trail)
 */

type CellStyle =
  | "default"
  | "bannerTitle"
  | "bannerSub"
  | "sectionHeader"
  | "header"
  | "text"
  | "textZebra"
  | "textBold"
  | "muted"
  | "barText"
  | "currency"
  | "currencyZebra"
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
  | "totalPercent"
  | "kpiLabel"
  | "kpiValue";

interface CellSpec {
  v?: string | number | null;
  f?: string; // Excel formula without leading '='
  s?: CellStyle;
}

interface SheetSpec {
  name: string;
  colWidths: number[];
  freezeRow?: number;
  merges?: string[]; // e.g. ["A1:H1", "A2:H2"]
  autoFilterRef?: string; // e.g. "A12:H35"
  hasDrawing1?: boolean;
  rows: (CellSpec | null)[][];
}

const STYLE_INDEX: Record<CellStyle, number> = {
  default: 0,
  bannerTitle: 1,
  bannerSub: 2,
  sectionHeader: 3,
  header: 4,
  text: 5,
  textZebra: 6,
  textBold: 7,
  muted: 8,
  barText: 9,
  currency: 10,
  currencyZebra: 11,
  currencyBold: 12,
  currencyPositive: 13,
  currencyNegative: 14,
  percent: 15,
  percentBold: 16,
  int: 17,
  intBold: 18,
  totalLabel: 19,
  totalCurrency: 20,
  totalInt: 21,
  totalPercent: 22,
  kpiLabel: 23,
  kpiValue: 24,
};

const ACQUISITION_IDS = [
  "downpayment",
  "loan",
  "registration",
  "legal",
  "valuation",
] as const;

const TRADE_TAB_IDS = [
  "carpentry",
  "civil",
  "plumbing",
  "electrical",
  "water",
  "painting",
  "fabrication",
  "design",
  "appliances",
  "shifting",
] as const;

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
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, " ");
}

function sanitizeSheetName(raw: string, used: Set<string>): string {
  let clean = raw.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) clean = "Sheet";
  clean = clean.slice(0, 31).trim();
  let candidate = clean;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) {
    const tail = ` ${suffix++}`;
    candidate = clean.slice(0, 31 - tail.length).trim() + tail;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function makeVisualBar(ratio: number, maxBlocks = 12): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * maxBlocks);
  return "█".repeat(filled) + "░".repeat(maxBlocks - filled);
}

function buildWorksheetXml(sheet: SheetSpec): string {
  const colsXml = sheet.colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join("");

  const sheetViewsXml = sheet.freezeRow
    ? `<sheetViews><sheetView showGridLines="1" workbookViewId="0"><pane ySplit="${
        sheet.freezeRow
      }" topLeftCell="A${
        sheet.freezeRow + 1
      }" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView showGridLines="1" workbookViewId="0"/></sheetViews>`;

  const rowsXml: string[] = [];
  for (let r = 0; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    if (!row || row.length === 0) continue;
    const rowNum = r + 1;
    const s0 = row[0]?.s;
    const isBanner = s0 === "bannerTitle";
    const isBannerSub = s0 === "bannerSub";
    const isHeader = row.some((c) => c?.s === "header");
    const isSection = s0 === "sectionHeader";
    const isTotal = row.some(
      (c) =>
        c?.s === "totalLabel" ||
        c?.s === "totalCurrency" ||
        c?.s === "totalInt"
    );
    const ht = isBanner
      ? ` ht="28" customHeight="1"`
      : isBannerSub
      ? ` ht="19" customHeight="1"`
      : isHeader || isSection || isTotal
      ? ` ht="22" customHeight="1"`
      : ` ht="18" customHeight="1"`;

    const cells: string[] = [];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (!cell) continue;
      const ref = `${colLetter(c)}${rowNum}`;
      const sIdx = STYLE_INDEX[cell.s ?? "default"];
      if (cell.f) {
        const cachedVal =
          typeof cell.v === "number" && Number.isFinite(cell.v)
            ? `<v>${cell.v}</v>`
            : "";
        cells.push(
          `<c r="${ref}" s="${sIdx}"><f>${xmlEscape(cell.f)}</f>${cachedVal}</c>`
        );
      } else if (typeof cell.v === "number" && Number.isFinite(cell.v)) {
        cells.push(`<c r="${ref}" s="${sIdx}" t="n"><v>${cell.v}</v></c>`);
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

  const autoFilterXml = sheet.autoFilterRef
    ? `<autoFilter ref="${sheet.autoFilterRef}"/>`
    : "";

  const mergesXml =
    sheet.merges && sheet.merges.length > 0
      ? `<mergeCells count="${sheet.merges.length}">${sheet.merges
          .map((m) => `<mergeCell ref="${m}"/>`)
          .join("")}</mergeCells>`
      : "";

  const drawingXml = sheet.hasDrawing1
    ? `<drawing xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${sheetViewsXml}
<cols>${colsXml}</cols>
<sheetData>${rowsXml.join("")}</sheetData>
${autoFilterXml}${mergesXml}${drawingXml}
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
  <fonts count="10">
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="9.5"/><color rgb="FFCCFBF1"/><name val="Calibri"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><sz val="9.5"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF0D9488"/><name val="Consolas"/></font>
    <font><b/><sz val="10"/><color rgb="FF059669"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFDC2626"/><name val="Calibri"/></font>
  </fonts>
  <fills count="8">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F3D3E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF115E59"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <top style="medium"><color rgb="FF0F766E"/></top>
      <bottom style="double"><color rgb="FF0F766E"/></bottom>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="25">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="6" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="7" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="8" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="9" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="5" fillId="7" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="5" fillId="7" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="5" fillId="7" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="5" fillId="7" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="5" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

function stripBracketTagForExcel(note: string | null | undefined): string {
  if (!note) return "";
  return note
    .replace(/\s*·?\s*\[[^\]]+\]\s*$/g, "")
    .replace(/^\s*\[[^\]]+\]\s*·?\s*/g, "")
    .trim();
}

/* ---------- Native OpenXML Charts for Overview Sheet ---------- */

interface ChartPoint {
  label: string;
  value: number;
}

function buildBarChartXml(
  sheetName: string,
  firstRow: number,
  lastRow: number,
  points: ChartPoint[],
  totalLabel: string,
  currencySym: string
): string {
  const escSheet = xmlEscape(sheetName.replace(/'/g, "''"));
  const strPts = points
    .map(
      (p, i) => `<c:pt idx="${i}"><c:v>${xmlEscape(p.label)}</c:v></c:pt>`
    )
    .join("");
  const numPts = points
    .map((p, i) => `<c:pt idx="${i}"><c:v>${p.value}</c:v></c:pt>`)
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:roundedCorners val="1"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1150" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:defRPr></a:pPr>
            <a:r><a:rPr lang="en-IN" sz="1150" b="1"/><a:t>${xmlEscape(
              `Categories Taking Most Money (Current Total: ${totalLabel})`
            )}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="bar"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx>
            <c:strRef>
              <c:f>'${escSheet}'!$D$${firstRow - 1}</c:f>
              <c:strCache>
                <c:ptCount val="1"/>
                <c:pt idx="0"><c:v>Spent Amount</c:v></c:pt>
              </c:strCache>
            </c:strRef>
          </c:tx>
          <c:dLbls>
            <c:showLegendKey val="0"/>
            <c:showVal val="1"/>
            <c:showCatName val="0"/>
            <c:showSerName val="0"/>
            <c:showPercent val="0"/>
          </c:dLbls>
          <c:cat>
            <c:strRef>
              <c:f>'${escSheet}'!$B$${firstRow}:$B$${lastRow}</c:f>
              <c:strCache>
                <c:ptCount val="${points.length}"/>
                ${strPts}
              </c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>'${escSheet}'!$D$${firstRow}:$D$${lastRow}</c:f>
              <c:numCache>
                <c:formatCode>&quot;${xmlEscape(currencySym)}&quot;#,##0</c:formatCode>
                <c:ptCount val="${points.length}"/>
                ${numPts}
              </c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:gapWidth val="130"/>
        <c:axId val="10"/>
        <c:axId val="100"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="10"/>
        <c:scaling><c:orientation val="maxMin"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="l"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="100"/>
        <c:crosses val="autoZero"/>
        <c:lblOffset val="100"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="100"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="b"/>
        <c:majorGridlines/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="10"/>
        <c:crosses val="autoZero"/>
      </c:valAx>
    </c:plotArea>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
</c:chartSpace>`;
}

function buildPieChartXml(
  sheetName: string,
  firstRow: number,
  lastRow: number,
  points: ChartPoint[],
  totalLabel: string,
  currencySym: string
): string {
  const escSheet = xmlEscape(sheetName.replace(/'/g, "''"));
  const strPts = points
    .map(
      (p, i) => `<c:pt idx="${i}"><c:v>${xmlEscape(p.label)}</c:v></c:pt>`
    )
    .join("");
  const numPts = points
    .map((p, i) => `<c:pt idx="${i}"><c:v>${p.value}</c:v></c:pt>`)
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:roundedCorners val="1"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1150" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill></a:defRPr></a:pPr>
            <a:r><a:rPr lang="en-IN" sz="1150" b="1"/><a:t>${xmlEscape(
              `Expense Share % (Total: ${totalLabel})`
            )}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:pieChart>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx>
            <c:strRef>
              <c:f>'${escSheet}'!$D$${firstRow - 1}</c:f>
              <c:strCache>
                <c:ptCount val="1"/>
                <c:pt idx="0"><c:v>Spent Amount</c:v></c:pt>
              </c:strCache>
            </c:strRef>
          </c:tx>
          <c:dLbls>
            <c:showLegendKey val="0"/>
            <c:showVal val="0"/>
            <c:showCatName val="0"/>
            <c:showSerName val="0"/>
            <c:showPercent val="1"/>
          </c:dLbls>
          <c:cat>
            <c:strRef>
              <c:f>'${escSheet}'!$B$${firstRow}:$B$${lastRow}</c:f>
              <c:strCache>
                <c:ptCount val="${points.length}"/>
                ${strPts}
              </c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>'${escSheet}'!$D$${firstRow}:$D$${lastRow}</c:f>
              <c:numCache>
                <c:formatCode>&quot;${xmlEscape(currencySym)}&quot;#,##0</c:formatCode>
                <c:ptCount val="${points.length}"/>
                ${numPts}
              </c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:firstSliceAng val="0"/>
      </c:pieChart>
    </c:plotArea>
    <c:legend>
      <c:legendPos val="r"/>
      <c:overlay val="0"/>
    </c:legend>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
</c:chartSpace>`;
}

function buildDrawing1Xml(): string {
  // Place both charts front-and-center in Columns A..G, Rows 11..27 so they are immediately visible!
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>0</xdr:col><xdr:colOff>38100</xdr:colOff><xdr:row>10</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>26</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="2" name="Categories Taking Most Money"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>4</xdr:col><xdr:colOff>76200</xdr:colOff><xdr:row>10</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>7</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>26</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="3" name="Expense Share Pie Chart"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId2"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;
}

/* ---------- PKZIP (STORE) Builder ---------- */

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
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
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

/* ---------- Helper: Build Dedicated Per-Category Sheet ---------- */

function buildDedicatedCategorySheet({
  sheetName,
  bs,
  planned,
  memberById,
}: {
  sheetName: string;
  bs: BucketSummary;
  planned: { title: string; vendor?: string; estimatedAmount: number; done?: boolean }[];
  memberById: Map<string, Profile>;
}): SheetSpec {
  const ascItems = [...bs.items].sort((a, b) =>
    a.tx.occurred_on.localeCompare(b.tx.occurred_on)
  );
  const plannedPending = planned.reduce(
    (s, p) => s + (p.done ? 0 : p.estimatedAmount),
    0
  );

  // Reserve 12 extra blank rows below paid entries so users typing directly in Excel auto-sum!
  const blankBufferCount = 12;
  const headerRowIdx1Based = planned.length > 0 ? 11 + planned.length : 8;
  const firstDataRow = headerRowIdx1Based + 1;
  const lastDataRow = firstDataRow + ascItems.length + blankBufferCount - 1;
  const totalRow = lastDataRow + 1;

  const rows: (CellSpec | null)[][] = [
    [
      { v: `${bs.bucket.label.toUpperCase()} — COST CONTROL WORKSHEET`, s: "bannerTitle" },
      null, null, null, null, null, null,
    ],
    [
      { v: bs.bucket.description, s: "bannerSub" },
      null, null, null, null, null, null,
    ],
    [],
    [
      { v: "Target Budget", s: "kpiLabel" },
      { v: bs.budget ?? 0, s: "kpiValue" },
      { v: "Actual Paid (=SUM)", s: "kpiLabel" },
      {
        v: bs.total,
        f: `SUM(F${firstDataRow}:F${lastDataRow})`,
        s: "kpiValue",
      },
      { v: "Remaining Balance", s: "kpiLabel" },
      {
        v: bs.budget ? bs.budget - bs.total : 0,
        f: `IF(B4>0,B4-D4,0)`,
        s: bs.budget && bs.budget - bs.total < 0 ? "currencyNegative" : "currencyPositive",
      },
      null,
    ],
    [
      { v: "Planned Upcoming Est.", s: "kpiLabel" },
      { v: plannedPending, s: "currency" },
      { v: "Logged Payments", s: "kpiLabel" },
      {
        v: ascItems.length,
        f: `COUNT(F${firstDataRow}:F${lastDataRow})`,
        s: "intBold",
      },
      null,
      null,
      null,
    ],
    [],
  ];

  // Optional Planned Scope Table before Paid Ledger
  if (planned.length > 0) {
    rows.push(
      [
        { v: "PLANNED SCOPE / ITEMS TO BE COVERED", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
      ],
      [
        { v: "#", s: "header" },
        { v: "Status", s: "header" },
        { v: "Scope / Work to Cover", s: "header" },
        { v: "Vendor / Brand", s: "header" },
        { v: "", s: "header" },
        { v: "Estimated Cost", s: "header" },
        { v: "Notes", s: "header" },
      ]
    );
    planned.forEach((p, idx) => {
      rows.push([
        { v: idx + 1, s: "int" },
        { v: p.done ? "Completed" : "Upcoming", s: "muted" },
        { v: p.title, s: "textBold" },
        { v: p.vendor ?? "", s: "muted" },
        { v: "", s: "text" },
        { v: p.estimatedAmount, s: "currency" },
        { v: "", s: "muted" },
      ]);
    });
    rows.push([]);
  }

  rows.push([
    { v: "PAID EXPENSES & FUTURE ENTRY ROWS (Type below — totals auto-update)", s: "sectionHeader" },
    { v: "", s: "sectionHeader" },
    { v: "", s: "sectionHeader" },
    { v: "", s: "sectionHeader" },
    { v: "", s: "sectionHeader" },
    { v: "", s: "sectionHeader" },
    { v: "", s: "sectionHeader" },
  ]);

  // Paid Ledger Header (guaranteed to land on `headerRowIdx1Based`)
  rows.push([
    { v: "S.No", s: "header" },
    { v: "Date", s: "header" },
    { v: "Work / Material Covered (Description)", s: "header" },
    { v: "Room / Zone", s: "header" },
    { v: "Paid By", s: "header" },
    { v: "Amount Paid", s: "header" },
    { v: "Cumulative Total", s: "header" },
  ]);

  let running = 0;
  ascItems.forEach((item, idx) => {
    const rNum = firstDataRow + idx;
    const amt = Number(item.tx.amount);
    running += amt;
    const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
    const zebra = idx % 2 === 1;
    const cleanDesc = stripBracketTagForExcel(item.tx.note) || bs.bucket.shortLabel;
    const noteDisplay = item.usedParentFund
      ? `${cleanDesc} (Used ${item.usedParentFund}'s funds)`.trim()
      : cleanDesc;

    rows.push([
      { v: idx + 1, s: "int" },
      { v: item.tx.occurred_on, s: zebra ? "textZebra" : "text" },
      { v: noteDisplay, s: zebra ? "textZebra" : "text" },
      { v: item.room?.label ?? "", s: "muted" },
      { v: payer?.display_name ?? payer?.email?.split("@")[0] ?? "—", s: zebra ? "textZebra" : "text" },
      { v: amt, s: zebra ? "currencyZebra" : "currency" },
      {
        v: running,
        f: idx === 0 ? `F${rNum}` : `IF(F${rNum}>0,G${rNum - 1}+F${rNum},"")`,
        s: "currencyBold",
      },
    ]);
  });

  // Pre-formatted blank rows for future manual Excel additions
  for (let b = 0; b < blankBufferCount; b++) {
    const idx = ascItems.length + b;
    const rNum = firstDataRow + idx;
    const zebra = idx % 2 === 1;
    rows.push([
      { v: idx + 1, s: "muted" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: null, s: zebra ? "currencyZebra" : "currency" },
      {
        f:
          idx === 0
            ? `IF(F${rNum}>0,F${rNum},"")`
            : `IF(F${rNum}>0,SUM($F$${firstDataRow}:F${rNum}),"")`,
        s: "currencyBold",
      },
    ]);
  }

  // Total Footer Row
  rows.push([
    { v: "", s: "totalLabel" },
    { v: "", s: "totalLabel" },
    { v: `${bs.bucket.shortLabel.toUpperCase()} TOTAL (=SUM)`, s: "totalLabel" },
    { v: "", s: "totalLabel" },
    { v: "", s: "totalLabel" },
    {
      v: bs.total,
      f: `SUM(F${firstDataRow}:F${lastDataRow})`,
      s: "totalCurrency",
    },
    { v: "", s: "totalLabel" },
  ]);
  void totalRow;

  return {
    name: sheetName,
    colWidths: [8, 14, 46, 20, 16, 18, 20],
    freezeRow: headerRowIdx1Based,
    merges: ["A1:G1", "A2:G2"],
    autoFilterRef: `A${headerRowIdx1Based}:G${lastDataRow}`,
    rows,
  };
}

/* ---------- Public Multi-Tab Workbook Generator ---------- */

export function buildHomeTrackerXlsx({
  householdName,
  rangeLabel,
  currency,
  summary,
  members,
  projectBudget,
  settings,
}: {
  householdName: string;
  rangeLabel: string;
  currency: string;
  summary: HomeAnalyticsSummary;
  members: Profile[];
  projectBudget: number | null;
  settings?: HomeTrackerSettings;
}): Uint8Array {
  const sym = currency === "INR" ? "₹" : `${currency} `;
  const memberById = new Map(members.map((m) => [m.id, m] as const));
  const summaryById = new Map(
    summary.bucketSummaries.map((bs) => [bs.bucket.id, bs] as const)
  );
  const usedSheetNames = new Set<string>();

  const overviewSheetName = sanitizeSheetName("Overview & Charts", usedSheetNames);
  const acqSheetName = sanitizeSheetName("Purchase Loan & Legal", usedSheetNames);

  // Prepare Acquisition sub-summaries (5 heads in one sheet)
  const acqBuckets = ACQUISITION_IDS.map((id) => summaryById.get(id)).filter(
    (x): x is BucketSummary => Boolean(x)
  );
  const acqTotal = acqBuckets.reduce((s, b) => s + b.total, 0);
  const acqCount = acqBuckets.reduce((s, b) => s + b.count, 0);
  const acqBudget = acqBuckets.reduce((s, b) => s + (b.budget ?? 0), 0);

  // Prepare Individual Trade Sheets (Carpentry, Tiles & Civil, Plumbing, Electrical, Water, + any custom sub-categories!)
  const tradeBucketList: { sheetName: string; bs: BucketSummary }[] = [];
  const seenTradeIds = new Set<string>(ACQUISITION_IDS);
  seenTradeIds.add("parents");

  for (const id of TRADE_TAB_IDS) {
    const bs = summaryById.get(id);
    if (bs) {
      tradeBucketList.push({
        sheetName: sanitizeSheetName(bs.bucket.shortLabel, usedSheetNames),
        bs,
      });
      seenTradeIds.add(id);
    }
  }
  for (const bs of summary.bucketSummaries) {
    if (seenTradeIds.has(bs.bucket.id) || bs.bucket.id === "other") continue;
    tradeBucketList.push({
      sheetName: sanitizeSheetName(bs.bucket.shortLabel, usedSheetNames),
      bs,
    });
    seenTradeIds.add(bs.bucket.id);
  }
  const otherBs = summaryById.get("other");
  if (otherBs && otherBs.count > 0) {
    tradeBucketList.push({
      sheetName: sanitizeSheetName("Other Home", usedSheetNames),
      bs: otherBs,
    });
  }

  const fundingSheetName = sanitizeSheetName("Funding Split", usedSheetNames);
  const masterSheetName = sanitizeSheetName("Master Ledger", usedSheetNames);

  // =========================================================================
  // SHEET 2: PURCHASE, LOAN, REGISTRATION, LEGAL & VALUATION (COMBINED!)
  // =========================================================================
  const acqItems = acqBuckets
    .flatMap((b) => b.items)
    .sort((a, b) => a.tx.occurred_on.localeCompare(b.tx.occurred_on));
  const acqBlankRows = 12;
  const acqLedgerHeaderRow = 13;
  const acqFirstDataRow = 14;
  const acqLastDataRow = acqFirstDataRow + acqItems.length + acqBlankRows - 1;
  const acqTotalRow = acqLastDataRow + 1;

  const acqRows: (CellSpec | null)[][] = [
    [
      {
        v: "HOUSE ACQUISITION, LOAN, REGISTRATION, LEGAL & VALUATION SHEET",
        s: "bannerTitle",
      },
      null, null, null, null, null, null, null,
    ],
    [
      {
        v: "Includes: Initial Down Payment to Prev Owner · Loan & Loan Downpayment/EMIs · Registration & Stamp Duty · Legal Fees · Property Valuation",
        s: "bannerSub",
      },
      null, null, null, null, null, null, null,
    ],
    [],
    [
      { v: "Code", s: "header" },
      { v: "Acquisition Head", s: "header" },
      { v: "Entries", s: "header" },
      { v: "Target Budget", s: "header" },
      { v: "Actual Paid (=SUMIF)", s: "header" },
      { v: "Variance", s: "header" },
      { v: "% of Acquisition", s: "header" },
      { v: "Scope", s: "header" },
    ],
  ];

  // Rows 5..9: 5 Acquisition Heads with LIVE =SUMIF formulas referencing the ledger below!
  acqBuckets.forEach((bs, idx) => {
    const rNum = 5 + idx;
    const headName = bs.bucket.shortLabel;
    acqRows.push([
      { v: `2.${idx + 1}`, s: "int" },
      { v: headName, s: "textBold" },
      {
        v: bs.count,
        f: `COUNTIF($C$${acqFirstDataRow}:$C$${acqLastDataRow},B${rNum})`,
        s: "int",
      },
      bs.budget ? { v: bs.budget, s: "currency" } : { v: 0, s: "muted" },
      {
        v: bs.total,
        f: `SUMIF($C$${acqFirstDataRow}:$C$${acqLastDataRow},B${rNum},$G$${acqFirstDataRow}:$G$${acqLastDataRow})`,
        s: "currencyBold",
      },
      bs.budget
        ? {
            v: bs.budget - bs.total,
            f: `D${rNum}-E${rNum}`,
            s: bs.budget - bs.total >= 0 ? "currencyPositive" : "currencyNegative",
          }
        : { v: "", s: "muted" },
      {
        v: acqTotal > 0 ? bs.total / acqTotal : 0,
        f: `IF($E$10>0,E${rNum}/$E$10,0)`,
        s: "percent",
      },
      { v: bs.bucket.description, s: "muted" },
    ]);
  });

  // Row 10: Combined Acquisition Sub-Total
  acqRows.push(
    [
      { v: "", s: "totalLabel" },
      { v: "COMBINED ACQUISITION TOTAL", s: "totalLabel" },
      { v: acqCount, f: "SUM(C5:C9)", s: "totalInt" },
      { v: acqBudget, f: "SUM(D5:D9)", s: "totalCurrency" },
      { v: acqTotal, f: "SUM(E5:E9)", s: "totalCurrency" },
      { v: "", s: "totalLabel" },
      { v: 1, f: "SUM(G5:G9)", s: "totalPercent" },
      { v: "", s: "totalLabel" },
    ],
    [],
    [
      { v: "ITEMISED ACQUISITION, LOAN, REGISTRATION, LEGAL & VALUATION LEDGER", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
    ],
    // Row 13 (`acqLedgerHeaderRow`):
    [
      { v: "S.No", s: "header" },
      { v: "Date", s: "header" },
      { v: "Acquisition Head", s: "header" },
      { v: "Particulars / Note", s: "header" },
      { v: "Paid By", s: "header" },
      { v: "Funding Source", s: "header" },
      { v: "Amount", s: "header" },
      { v: "Running Total", s: "header" },
    ]
  );

  let acqRunning = 0;
  acqItems.forEach((item, idx) => {
    const rNum = acqFirstDataRow + idx;
    const amt = Number(item.tx.amount);
    acqRunning += amt;
    const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
    const zebra = idx % 2 === 1;
    acqRows.push([
      { v: idx + 1, s: "int" },
      { v: item.tx.occurred_on, s: zebra ? "textZebra" : "text" },
      { v: item.bucket.shortLabel, s: "textBold" },
      { v: stripBracketTagForExcel(item.tx.note) || item.bucket.shortLabel, s: zebra ? "textZebra" : "text" },
      { v: payer?.display_name ?? payer?.email?.split("@")[0] ?? "—", s: zebra ? "textZebra" : "text" },
      {
        v: item.usedParentFund ? `Used ${item.usedParentFund}'s funds` : "Couple Own Funds",
        s: "muted",
      },
      { v: amt, s: zebra ? "currencyZebra" : "currency" },
      {
        v: acqRunning,
        f: idx === 0 ? `G${rNum}` : `IF(G${rNum}>0,H${rNum - 1}+G${rNum},"")`,
        s: "currencyBold",
      },
    ]);
  });

  for (let b = 0; b < acqBlankRows; b++) {
    const idx = acqItems.length + b;
    const rNum = acqFirstDataRow + idx;
    const zebra = idx % 2 === 1;
    acqRows.push([
      { v: idx + 1, s: "muted" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: zebra ? "textZebra" : "text" },
      { v: "", s: "muted" },
      { v: null, s: zebra ? "currencyZebra" : "currency" },
      {
        f: `IF(G${rNum}>0,SUM($G$${acqFirstDataRow}:G${rNum}),"")`,
        s: "currencyBold",
      },
    ]);
  }

  acqRows.push([
    { v: "", s: "totalLabel" },
    { v: "", s: "totalLabel" },
    { v: "", s: "totalLabel" },
    { v: "TOTAL ACQUISITION LEDGER", s: "totalLabel" },
    { v: "", s: "totalLabel" },
    { v: "", s: "totalLabel" },
    {
      v: acqTotal,
      f: `SUM(G${acqFirstDataRow}:G${acqLastDataRow})`,
      s: "totalCurrency",
    },
    { v: "", s: "totalLabel" },
  ]);
  void acqTotalRow;

  // =========================================================================
  // SHEETS 3..N: DEDICATED PER-CATEGORY WORKSHEETS
  // =========================================================================
  const tradeSheetSpecs: SheetSpec[] = tradeBucketList.map(({ sheetName, bs }) =>
    buildDedicatedCategorySheet({
      sheetName,
      bs,
      planned: settings?.plannedItems?.[bs.bucket.id] ?? [],
      memberById,
    })
  );

  // =========================================================================
  // SHEET 1: OVERVIEW & EXECUTIVE CHARTS (Cross-Sheet Live Links + 2 Native Charts!)
  // =========================================================================
  // Only include categories with >0% spend in charts, sorted biggest to smallest!
  const activeChartItems = summary.bucketSummaries
    .filter((bs) => bs.bucket.id !== "parents" && bs.total > 0)
    .sort((a, b) => b.total - a.total);
  const hasCharts = activeChartItems.length > 0;
  const formattedTotal = `${sym}${Math.round(summary.totalProjectSpend).toLocaleString("en-IN")}`;

  const overviewFirstCatRow = hasCharts ? 31 : 13;
  const totalCatRows = 1 + tradeBucketList.length;
  const overviewLastCatRow = overviewFirstCatRow + totalCatRows - 1;
  const overviewTotalRow = overviewLastCatRow + 1;

  const escRef = (name: string) => `'${name.replace(/'/g, "''")}'`;
  const tradeSheetByBucketId = new Map(
    tradeBucketList.map((t) => [t.bs.bucket.id, t.sheetName] as const)
  );

  const execRows: (CellSpec | null)[][] = [
    [
      {
        v: `${householdName.toUpperCase()} — HOME PURCHASE & RENOVATION MASTER WORKBOOK`,
        s: "bannerTitle",
      },
      null, null, null, null, null, null,
    ],
    [
      {
        v: `Current Total Spend: ${formattedTotal} · Window: ${rangeLabel} · Exported ${new Date().toISOString().slice(0, 10)}`,
        s: "bannerSub",
      },
      null, null, null, null, null, null,
    ],
    [],
    [
      { v: "EXECUTIVE FINANCIAL CONTROL", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      null, null, null,
    ],
    [
      { v: "Current Total House Spend (=SUM of Tabs)", s: "textBold" },
      {
        v: summary.totalProjectSpend,
        f: `E${overviewTotalRow}`,
        s: "currencyBold",
      },
      { v: "Target Overall Budget", s: "textBold" },
      { v: projectBudget ?? 0, s: "currencyBold" },
    ],
    [
      { v: "Couple's Net Own-Pocket (Sanidhya & Adi)", s: "textBold" },
      { v: summary.coupleNetOutOfPocket, s: "currencyPositive" },
      { v: "Budget Remaining / Variance", s: "textBold" },
      projectBudget
        ? {
            v: projectBudget - summary.totalProjectSpend,
            f: `D5-B5`,
            s:
              projectBudget - summary.totalProjectSpend >= 0
                ? "currencyPositive"
                : "currencyNegative",
          }
        : { v: 0, s: "muted" },
    ],
    [
      { v: "Parents' Contributions (Salary / Income)", s: "textBold" },
      { v: summary.parentsContributionTotal, s: "currencyPositive" },
      { v: "Parents' Funds Used in Expenses", s: "textBold" },
      { v: summary.parentsUsedInExpensesTotal, s: "currency" },
    ],
    [
      { v: "Acquisition, Loan, Reg, Legal & Valuation", s: "text" },
      { v: acqTotal, f: `${escRef(acqSheetName)}!E10`, s: "currency" },
      { v: "Renovation & Interiors Total", s: "text" },
      {
        v: summary.renovationPhaseTotal,
        f:
          tradeBucketList.length > 0
            ? `SUM(E${overviewFirstCatRow + 1}:E${overviewLastCatRow})`
            : undefined,
        s: "currency",
      },
    ],
    [],
  ];

  if (hasCharts) {
    // Row 10: Chart Section Header
    execRows.push([
      {
        v: `EXPENSE CHARTS — WHICH CATEGORY IS TAKING MOST MONEY (CURRENT TOTAL: ${formattedTotal})`,
        s: "sectionHeader",
      },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
    ]);
    // Rows 11..27: Clean dedicated canvas right in Columns A..G where Chart 1 & Chart 2 sit side-by-side!
    for (let i = 0; i < 17; i++) {
      execRows.push([]);
    }
    // Row 28: Spacer
    execRows.push([]);
  } else {
    // Row 10: Spacer
    execRows.push([]);
  }

  execRows.push(
    [
      { v: "WORKSHEET-WISE BUDGET VS. ACTUAL CONTROL TABLE", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
      { v: "", s: "sectionHeader" },
    ],
    [
      { v: "#", s: "header" },
      { v: "Worksheet Tab", s: "header" },
      { v: "Entries", s: "header" },
      { v: "Target Budget", s: "header" },
      { v: "Actual Spend", s: "header" },
      { v: "Variance", s: "header" },
      { v: "% Share", s: "header" },
    ]
  );

  // First Cat Row: Purchase, Loan & Legal (cross-sheet live formula!)
  const acqShare = summary.totalProjectSpend
    ? acqTotal / summary.totalProjectSpend
    : 0;
  execRows.push([
    { v: 1, s: "int" },
    { v: acqSheetName, s: "textBold" },
    { v: acqCount, f: `${escRef(acqSheetName)}!C10`, s: "int" },
    { v: acqBudget, f: `${escRef(acqSheetName)}!D10`, s: "currency" },
    { v: acqTotal, f: `${escRef(acqSheetName)}!E10`, s: "currencyBold" },
    {
      v: acqBudget ? acqBudget - acqTotal : 0,
      f: `IF(D${overviewFirstCatRow}>0,D${overviewFirstCatRow}-E${overviewFirstCatRow},0)`,
      s: acqBudget && acqBudget - acqTotal < 0 ? "currencyNegative" : "currencyPositive",
    },
    {
      v: acqShare,
      f: `IF($E$${overviewTotalRow}>0,E${overviewFirstCatRow}/$E$${overviewTotalRow},0)`,
      s: "percent",
    },
  ]);

  // Every Dedicated Trade Sheet (cross-sheet live formula referencing each tab's B4 & D4 & D5!)
  tradeBucketList.forEach(({ sheetName, bs }, i) => {
    const rNum = overviewFirstCatRow + 1 + i;
    const share = summary.totalProjectSpend
      ? bs.total / summary.totalProjectSpend
      : 0;
    const zebra = (i + 1) % 2 === 1;
    execRows.push([
      { v: i + 2, s: "int" },
      { v: sheetName, s: "textBold" },
      { v: bs.count, f: `${escRef(sheetName)}!D5`, s: "int" },
      { v: bs.budget ?? 0, f: `${escRef(sheetName)}!B4`, s: zebra ? "currencyZebra" : "currency" },
      { v: bs.total, f: `${escRef(sheetName)}!D4`, s: "currencyBold" },
      {
        v: bs.budget ? bs.budget - bs.total : 0,
        f: `IF(D${rNum}>0,D${rNum}-E${rNum},0)`,
        s: bs.budget && bs.budget - bs.total < 0 ? "currencyNegative" : "currencyPositive",
      },
      {
        v: share,
        f: `IF($E$${overviewTotalRow}>0,E${rNum}/$E$${overviewTotalRow},0)`,
        s: "percent",
      },
    ]);
  });

  // Grand Total Row on Overview
  execRows.push([
    { v: "", s: "totalLabel" },
    { v: "GRAND PROJECT TOTAL", s: "totalLabel" },
    {
      v: summary.items.filter((x) => x.tx.type !== "income" && x.bucket.id !== "parents")
        .length,
      f: `SUM(C${overviewFirstCatRow}:C${overviewLastCatRow})`,
      s: "totalInt",
    },
    {
      v: acqBudget + tradeBucketList.reduce((s, t) => s + (t.bs.budget ?? 0), 0),
      f: `SUM(D${overviewFirstCatRow}:D${overviewLastCatRow})`,
      s: "totalCurrency",
    },
    {
      v: summary.totalProjectSpend,
      f: `SUM(E${overviewFirstCatRow}:E${overviewLastCatRow})`,
      s: "totalCurrency",
    },
    { v: "", s: "totalLabel" },
    {
      v: 1,
      f: `SUM(G${overviewFirstCatRow}:G${overviewLastCatRow})`,
      s: "totalPercent",
    },
  ]);

  // Active Non-Zero Spend Ranking Table (Excludes 0% Categories — Feeds Embedded Charts!)
  let chartFirstRow = 0;
  let chartLastRow = 0;
  const chartPoints: ChartPoint[] = [];

  if (hasCharts) {
    execRows.push(
      [],
      [
        {
          v: "ACTIVE CATEGORIES RANKED BY SPEND (0% CATEGORIES EXCLUDED · POWERS CHARTS ABOVE)",
          s: "sectionHeader",
        },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
      ],
      [
        { v: "Rank", s: "header" },
        { v: "Active Category", s: "header" },
        { v: "Entries", s: "header" },
        { v: "Spent Amount", s: "header" },
        { v: "% of Total", s: "header" },
        { v: "Visual Share", s: "header" },
        { v: "Worksheet Tab", s: "header" },
      ]
    );

    chartFirstRow = execRows.length + 1;
    activeChartItems.forEach((bs, idx) => {
      const rNum = chartFirstRow + idx;
      const acqIdx = acqBuckets.findIndex((x) => x.bucket.id === bs.bucket.id);
      const tSheet = tradeSheetByBucketId.get(bs.bucket.id);
      const liveFormula =
        acqIdx >= 0
          ? `${escRef(acqSheetName)}!E${5 + acqIdx}`
          : tSheet
          ? `${escRef(tSheet)}!D4`
          : undefined;
      const sourceTab = acqIdx >= 0 ? acqSheetName : tSheet ?? bs.bucket.shortLabel;
      const share = summary.totalProjectSpend
        ? bs.total / summary.totalProjectSpend
        : 0;

      chartPoints.push({ label: bs.bucket.shortLabel, value: bs.total });

      execRows.push([
        { v: idx + 1, s: "int" },
        { v: bs.bucket.shortLabel, s: "textBold" },
        { v: bs.count, s: "int" },
        { v: bs.total, f: liveFormula, s: "currencyBold" },
        {
          v: share,
          f: `IF($B$5>0,D${rNum}/$B$5,0)`,
          s: "percent",
        },
        { v: makeVisualBar(share, 14), s: "barText" },
        { v: sourceTab, s: "muted" },
      ]);
    });
    chartLastRow = execRows.length;

    execRows.push([
      { v: "", s: "totalLabel" },
      { v: "CURRENT TOTAL ACTIVE SPEND", s: "totalLabel" },
      {
        v: activeChartItems.reduce((s, b) => s + b.count, 0),
        f: `SUM(C${chartFirstRow}:C${chartLastRow})`,
        s: "totalInt",
      },
      {
        v: summary.totalProjectSpend,
        f: `SUM(D${chartFirstRow}:D${chartLastRow})`,
        s: "totalCurrency",
      },
      {
        v: 1,
        f: `SUM(E${chartFirstRow}:E${chartLastRow})`,
        s: "totalPercent",
      },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
    ]);
  }

  // =========================================================================
  // SHEET N+1: FUNDING SPLIT (SANIDHYA, ADI & PARENTS)
  // =========================================================================
  const splitRows: (CellSpec | null)[][] = [
    [
      { v: "COUPLE & PARENTS FUNDING RECONCILIATION SHEET", s: "bannerTitle" },
      null, null, null, null,
    ],
    [
      {
        v: "Tracks Sanidhya & Adi's direct contributions alongside Maava, Appayya & Ajji Salary inflows and usage",
        s: "bannerSub",
      },
      null, null, null, null,
    ],
    [],
    [
      { v: "Contributor", s: "header" },
      { v: "Source / Role", s: "header" },
      { v: "Entries", s: "header" },
      { v: "Contributed Amount", s: "header" },
      { v: "Used in Home Expenses", s: "header" },
    ],
  ];

  for (const m of summary.memberBreakdown) {
    splitRows.push([
      { v: m.name, s: "textBold" },
      { v: "Couple Own-Pocket Contribution", s: "text" },
      { v: m.count, s: "int" },
      { v: m.total, s: "currencyBold" },
      { v: m.total, s: "currency" },
    ]);
  }
  for (const fc of summary.familyContributors) {
    splitRows.push([
      { v: fc.label, s: "textBold" },
      { v: "Parents' Contribution (Salary / Income)", s: "text" },
      { v: fc.count, s: "int" },
      { v: fc.total, s: "currencyPositive" },
      { v: fc.usedTotal, s: "currency" },
    ]);
  }

  if (summary.parentContributionItems.length > 0) {
    splitRows.push(
      [],
      [
        { v: "1. CONTRIBUTED BY PARENTS (SALARY / INCOME ENTRIES)", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
      ],
      [
        { v: "Date", s: "header" },
        { v: "Contributor", s: "header" },
        { v: "Exact Note", s: "header" },
        { v: "Amount", s: "header" },
        { v: "Category", s: "header" },
      ]
    );
    for (const pi of summary.parentContributionItems) {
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
      [
        { v: "2. HOME EXPENSES WHERE PARENTS' MONEY WAS USED", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
        { v: "", s: "sectionHeader" },
      ],
      [
        { v: "Date", s: "header" },
        { v: "Used Funds From", s: "header" },
        { v: "Exact Note", s: "header" },
        { v: "Amount", s: "header" },
        { v: "Spent On Sheet", s: "header" },
      ]
    );
    for (const pi of summary.parentUsedExpenseItems) {
      splitRows.push([
        { v: pi.tx.occurred_on, s: "text" },
        { v: pi.usedParentFund ?? "Parents", s: "textBold" },
        { v: pi.tx.note ?? "", s: "text" },
        { v: Number(pi.tx.amount), s: "currency" },
        { v: pi.bucket.shortLabel, s: "muted" },
      ]);
    }
  }

  // =========================================================================
  // SHEET N+2: MASTER CHRONOLOGICAL LEDGER
  // =========================================================================
  const chronological: ClassifiedHomeTx[] = summary.items
    .filter((x) => x.tx.type !== "income" && x.bucket.id !== "parents")
    .sort((a, b) => a.tx.occurred_on.localeCompare(b.tx.occurred_on));

  const ledgerRows: (CellSpec | null)[][] = [
    [
      { v: "MASTER CHRONOLOGICAL HOUSE EXPENSE AUDIT LEDGER", s: "bannerTitle" },
      null, null, null, null, null, null, null,
    ],
    [
      { v: "Every paid house purchase & renovation expense across all sheets", s: "bannerSub" },
      null, null, null, null, null, null, null,
    ],
    [],
    [
      { v: "S.No", s: "header" },
      { v: "Date", s: "header" },
      { v: "Worksheet / Category", s: "header" },
      { v: "Work / Material Covered (Note)", s: "header" },
      { v: "Room / Zone", s: "header" },
      { v: "Paid By", s: "header" },
      { v: "Amount", s: "header" },
      { v: "Running Cumulative Total", s: "header" },
    ],
  ];

  let masterRun = 0;
  chronological.forEach((item, idx) => {
    const rNum = 5 + idx;
    const amt = Number(item.tx.amount);
    masterRun += amt;
    const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
    const zebra = idx % 2 === 1;
    ledgerRows.push([
      { v: idx + 1, s: "int" },
      { v: item.tx.occurred_on, s: zebra ? "textZebra" : "text" },
      { v: item.bucket.shortLabel, s: "textBold" },
      { v: stripBracketTagForExcel(item.tx.note) || item.bucket.shortLabel, s: zebra ? "textZebra" : "text" },
      { v: item.room?.label ?? "", s: "muted" },
      { v: payer?.display_name ?? payer?.email?.split("@")[0] ?? "—", s: zebra ? "textZebra" : "text" },
      { v: amt, s: zebra ? "currencyZebra" : "currency" },
      {
        v: masterRun,
        f: idx === 0 ? `G${rNum}` : `H${rNum - 1}+G${rNum}`,
        s: "currencyBold",
      },
    ]);
  });

  if (chronological.length > 0) {
    const lastR = 4 + chronological.length;
    ledgerRows.push([
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: `MASTER TOTAL (${chronological.length} rows)`, s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: "", s: "totalLabel" },
      { v: masterRun, f: `SUM(G5:G${lastR})`, s: "totalCurrency" },
      { v: "", s: "totalLabel" },
    ]);
  }

  const sheets: SheetSpec[] = [
    {
      name: overviewSheetName,
      colWidths: [8, 30, 11, 18, 18, 18, 22],
      merges: ["A1:G1", "A2:G2"],
      hasDrawing1: hasCharts,
      rows: execRows,
    },
    {
      name: acqSheetName,
      colWidths: [8, 14, 24, 44, 15, 22, 18, 20],
      freezeRow: acqLedgerHeaderRow,
      merges: ["A1:H1", "A2:H2"],
      autoFilterRef: `A${acqLedgerHeaderRow}:H${acqLastDataRow}`,
      rows: acqRows,
    },
    ...tradeSheetSpecs,
    {
      name: fundingSheetName,
      colWidths: [24, 34, 40, 20, 22],
      merges: ["A1:E1", "A2:E2"],
      rows: splitRows,
    },
    {
      name: masterSheetName,
      colWidths: [8, 13, 22, 46, 18, 16, 18, 22],
      freezeRow: 4,
      merges: ["A1:H1", "A2:H2"],
      autoFilterRef:
        chronological.length > 0 ? `A4:H${4 + chronological.length}` : undefined,
      rows: ledgerRows,
    },
  ];

  // Assemble OpenXML package with embedded charts on Sheet 1!
  const enc = new TextEncoder();
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${
    hasCharts
      ? `<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
  <Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-drawingml.chart+xml"/>
  <Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-drawingml.chart+xml"/>`
      : ""
  }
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

  const sheet1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`;

  const drawing1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart2.xml"/>
</Relationships>`;

  const zipFiles: { path: string; data: Uint8Array }[] = [
    { path: "[Content_Types].xml", data: enc.encode(contentTypesXml) },
    { path: "_rels/.rels", data: enc.encode(rootRelsXml) },
    { path: "xl/workbook.xml", data: enc.encode(workbookXml) },
    { path: "xl/_rels/workbook.xml.rels", data: enc.encode(wbRelsXml) },
    { path: "xl/styles.xml", data: enc.encode(buildStylesXml(sym)) },
    ...(hasCharts
      ? [
          { path: "xl/worksheets/_rels/sheet1.xml.rels", data: enc.encode(sheet1RelsXml) },
          { path: "xl/drawings/drawing1.xml", data: enc.encode(buildDrawing1Xml()) },
          { path: "xl/drawings/_rels/drawing1.xml.rels", data: enc.encode(drawing1RelsXml) },
          {
            path: "xl/charts/chart1.xml",
            data: enc.encode(
              buildBarChartXml(
                overviewSheetName,
                chartFirstRow,
                chartLastRow,
                chartPoints,
                formattedTotal,
                sym
              )
            ),
          },
          {
            path: "xl/charts/chart2.xml",
            data: enc.encode(
              buildPieChartXml(
                overviewSheetName,
                chartFirstRow,
                chartLastRow,
                chartPoints,
                formattedTotal,
                sym
              )
            ),
          },
        ]
      : []),
    ...sheets.map((s, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      data: enc.encode(buildWorksheetXml(s)),
    })),
  ];

  return buildZip(zipFiles);
}
