"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryPie, MonthBars, TrendArea } from "@/components/charts";
import { PrivateValue } from "@/components/private-value";
import type { DrilldownTarget } from "@/components/home-bucket-detail-dialog";
import {
  applyNoteBracketTag,
  getAllHomeBuckets,
  ROOM_DEFS,
  useHomeTrackerSettings,
  type BucketSummary,
  type ClassifiedHomeTx,
  type HomeAnalyticsSummary,
  type HomeBucketDef,
  type PlannedScopeItem,
} from "@/lib/home-tracker";
import { createClient } from "@/lib/supabase/client";
import { useHousehold, useSession } from "@/lib/hooks/use-household";
import type { Category, Profile, Transaction } from "@/lib/types";
import { cn, formatCompact, formatCurrency, isoDate, pct } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  Grid3X3,
  Landmark,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

/** The 5 acquisition heads grouped together inside the single `Purchase, Loan & Legal` sheet */
export const ACQUISITION_BUCKET_IDS = [
  "downpayment",
  "loan",
  "registration",
  "legal",
  "valuation",
] as const;

/** Ordered individual trade tabs — shown even at ₹0 so future categories (like Electrical) are ready! */
export const TRADE_TAB_ORDER = [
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

export function HomeExcelWorkbook({
  summary,
  members,
  primaryHomeCategory,
  currency = "INR",
  locale = "en-IN",
  onDrill,
  onSelectTransaction,
  onDownloadXlsx,
}: {
  summary: HomeAnalyticsSummary;
  members: Profile[];
  primaryHomeCategory: Category | null;
  currency?: string;
  locale?: string;
  onDrill: (target: DrilldownTarget) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onDownloadXlsx: () => void;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const { data: session } = useSession();
  const { data: hh } = useHousehold();
  const { settings, updateSettings } = useHomeTrackerSettings();

  const [activeSheet, setActiveSheet] = React.useState<string>("overview");
  const [acqFilterHead, setAcqFilterHead] = React.useState<string>("all");

  // Inline budget edit state
  const [editingBudgetKey, setEditingBudgetKey] = React.useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = React.useState("");

  // Inline transaction quick-add state (works inside Purchase sheet & every Category sheet!)
  const [quickDate, setQuickDate] = React.useState(() => isoDate(new Date()));
  const [quickHead, setQuickHead] = React.useState<string>("downpayment");
  const [quickNote, setQuickNote] = React.useState("");
  const [quickRoom, setQuickRoom] = React.useState("");
  const [quickPaidBy, setQuickPaidBy] = React.useState("");
  const [quickAmount, setQuickAmount] = React.useState("");
  const [addingRow, setAddingRow] = React.useState(false);

  // Inline row edit state
  const [editingTxId, setEditingTxId] = React.useState<string | null>(null);
  const [editDate, setEditDate] = React.useState("");
  const [editNote, setEditNote] = React.useState("");
  const [editPaidBy, setEditPaidBy] = React.useState("");
  const [editAmount, setEditAmount] = React.useState("");
  const [editBucketId, setEditBucketId] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);

  // Planned scope / upcoming checklist state per category
  const [planTitle, setPlanTitle] = React.useState("");
  const [planEst, setPlanEst] = React.useState("");
  const [planVendor, setPlanVendor] = React.useState("");
  const [showPlanner, setShowPlanner] = React.useState(false);

  // Master ledger search & sort
  const [ledgerSearch, setLedgerSearch] = React.useState("");
  const [ledgerSort, setLedgerSort] = React.useState<
    "date-asc" | "date-desc" | "amt-desc"
  >("date-asc");

  React.useEffect(() => {
    if (!quickPaidBy && (session?.id || members[0]?.id)) {
      setQuickPaidBy(session?.id ?? members[0]?.id ?? "");
    }
  }, [session?.id, members, quickPaidBy]);

  const allBuckets = React.useMemo(() => getAllHomeBuckets(settings), [settings]);
  const bucketById = React.useMemo(
    () => new Map(allBuckets.map((b) => [b.id, b] as const)),
    [allBuckets]
  );
  const summaryById = React.useMemo(
    () => new Map(summary.bucketSummaries.map((bs) => [bs.bucket.id, bs] as const)),
    [summary.bucketSummaries]
  );
  const memberById = React.useMemo(
    () => new Map(members.map((m) => [m.id, m] as const)),
    [members]
  );

  const acqSet = React.useMemo(
    () => new Set<string>(ACQUISITION_BUCKET_IDS),
    []
  );

  const acquisitionSummaries = React.useMemo(
    () =>
      ACQUISITION_BUCKET_IDS.map(
        (id) =>
          summaryById.get(id) ?? {
            bucket: bucketById.get(id)!,
            total: 0,
            count: 0,
            pctOfProject: 0,
            budget: settings.bucketBudgets[id] ?? null,
            latestDate: null,
            items: [],
          }
      ).filter((x) => Boolean(x.bucket)),
    [summaryById, bucketById, settings.bucketBudgets]
  );

  const acquisitionTotal = React.useMemo(
    () => acquisitionSummaries.reduce((s, b) => s + b.total, 0),
    [acquisitionSummaries]
  );
  const acquisitionCount = React.useMemo(
    () => acquisitionSummaries.reduce((s, b) => s + b.count, 0),
    [acquisitionSummaries]
  );

  // Individual trade tabs: fixed renovation tabs + any custom buckets + `other` if non-empty
  const tradeTabs = React.useMemo(() => {
    const out: BucketSummary[] = [];
    for (const id of TRADE_TAB_ORDER) {
      const bs = summaryById.get(id);
      if (bs) out.push(bs);
    }
    for (const cb of settings.customBuckets) {
      const bs = summaryById.get(cb.id);
      if (bs) out.push(bs);
    }
    const otherBs = summaryById.get("other");
    if (otherBs && otherBs.count > 0) out.push(otherBs);
    return out;
  }, [summaryById, settings.customBuckets]);

  // Save inline budget
  const saveBudget = (key: string) => {
    const cleaned = budgetDraft.replace(/[^\d.]/g, "");
    const num = cleaned ? parseFloat(cleaned) : 0;
    if (key === "__project__") {
      updateSettings({ projectBudget: num > 0 ? num : null });
    } else {
      updateSettings((prev) => {
        const next = { ...prev.bucketBudgets };
        if (num > 0) next[key] = num;
        else delete next[key];
        return { ...prev, bucketBudgets: next };
      });
    }
    setEditingBudgetKey(null);
    toast.success(num > 0 ? "Budget saved" : "Budget cleared");
  };

  // Live Inline Add Row directly to Supabase under `Home` with `[ShortLabel]` tag!
  const handleQuickAddRow = async (targetBucketId: string) => {
    const amt = parseFloat(quickAmount.replace(/[^\d.]/g, ""));
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    if (!hh?.id || !session?.id) return toast.error("Not signed in");
    if (!primaryHomeCategory) {
      return toast.error(
        "Please create or select your 'Home' category in Settings first"
      );
    }
    const targetBucket = bucketById.get(targetBucketId);
    if (!targetBucket) return;

    const descParts = [
      quickRoom ? `${quickRoom} -` : "",
      quickNote.trim() || targetBucket.shortLabel,
    ]
      .filter(Boolean)
      .join(" ");

    const taggedNote = applyNoteBracketTag(descParts, targetBucket, allBuckets);

    setAddingRow(true);
    const { error } = await supabase.from("transactions").insert({
      household_id: hh.id,
      user_id: session.id,
      category_id: primaryHomeCategory.id,
      type: "expense",
      amount: amt,
      occurred_on: quickDate || isoDate(new Date()),
      note: taggedNote,
      paid_by: quickPaidBy || session.id,
    });
    setAddingRow(false);

    if (error) return toast.error(error.message);
    setQuickNote("");
    setQuickAmount("");
    setQuickRoom("");
    qc.invalidateQueries({ queryKey: ["transactions"] });
    toast.success(`Added to ${targetBucket.shortLabel}`);
  };

  // Start inline editing an existing row
  const startEditRow = (item: ClassifiedHomeTx) => {
    setEditingTxId(item.tx.id);
    setEditDate(item.tx.occurred_on);
    setEditNote(item.tx.note ?? "");
    setEditPaidBy(item.tx.paid_by ?? item.tx.user_id);
    setEditAmount(String(item.tx.amount));
    setEditBucketId(item.bucket.id);
  };

  // Save inline edited row (updates Supabase live + syncs section `[Tag]`!)
  const saveEditedRow = async (item: ClassifiedHomeTx) => {
    const amt = parseFloat(editAmount.replace(/[^\d.]/g, ""));
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    const chosenBucket = bucketById.get(editBucketId) ?? item.bucket;

    let finalNote = editNote.trim();
    if (chosenBucket.id !== item.bucket.id || item.bucket.id !== "parents") {
      // If user changed the tab/category (or edited inside a tab), stamp `[ShortLabel]` cleanly
      if (chosenBucket.id !== item.bucket.id) {
        finalNote = applyNoteBracketTag(finalNote, chosenBucket, allBuckets);
      }
    }

    setSavingEdit(true);
    updateSettings((prev) => ({
      ...prev,
      txOverrides: { ...prev.txOverrides, [item.tx.id]: chosenBucket.id },
    }));

    const { error } = await supabase
      .from("transactions")
      .update({
        occurred_on: editDate,
        note: finalNote || null,
        paid_by: editPaidBy || item.tx.paid_by,
        amount: amt,
      })
      .eq("id", item.tx.id);
    setSavingEdit(false);

    if (error) return toast.error(error.message);
    setEditingTxId(null);
    qc.invalidateQueries({ queryKey: ["transactions"] });
    toast.success("Row updated live");
  };

  // Quick Move Row to another tab (stamps `[Tag]` in Supabase so both phones stay in sync!)
  const moveRowToBucket = async (item: ClassifiedHomeTx, nextBucketId: string) => {
    const nextBucket = bucketById.get(nextBucketId);
    if (!nextBucket || nextBucket.id === item.bucket.id) return;

    updateSettings((prev) => ({
      ...prev,
      txOverrides: { ...prev.txOverrides, [item.tx.id]: nextBucket.id },
    }));

    const nextNote = applyNoteBracketTag(item.tx.note, nextBucket, allBuckets);
    const { error } = await supabase
      .from("transactions")
      .update({ note: nextNote })
      .eq("id", item.tx.id);

    if (error) {
      toast.error(`Saved locally, couldn't sync note tag: ${error.message}`);
    } else {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success(`Moved to ${nextBucket.shortLabel}`);
    }
  };

  // Planned scope checklist helpers per sheet
  const addPlannedItem = (bucketId: string) => {
    const title = planTitle.trim();
    if (!title) return toast.error("Enter what work/item needs to be covered");
    const est = parseFloat(planEst.replace(/[^\d.]/g, "")) || 0;
    const nextItem: PlannedScopeItem = {
      id: `plan-${Date.now()}`,
      title,
      estimatedAmount: est,
      vendor: planVendor.trim() || undefined,
      done: false,
    };
    updateSettings((prev) => ({
      ...prev,
      plannedItems: {
        ...prev.plannedItems,
        [bucketId]: [...(prev.plannedItems[bucketId] ?? []), nextItem],
      },
    }));
    setPlanTitle("");
    setPlanEst("");
    setPlanVendor("");
    toast.success("Added to scope checklist");
  };

  const togglePlannedDone = (bucketId: string, id: string) => {
    updateSettings((prev) => ({
      ...prev,
      plannedItems: {
        ...prev.plannedItems,
        [bucketId]: (prev.plannedItems[bucketId] ?? []).map((p) =>
          p.id === id ? { ...p, done: !p.done } : p
        ),
      },
    }));
  };

  const deletePlannedItem = (bucketId: string, id: string) => {
    updateSettings((prev) => ({
      ...prev,
      plannedItems: {
        ...prev.plannedItems,
        [bucketId]: (prev.plannedItems[bucketId] ?? []).filter((p) => p.id !== id),
      },
    }));
  };

  const convertPlannedToPaid = (bucketId: string, p: PlannedScopeItem) => {
    setQuickNote(
      [p.title, p.vendor ? `(${p.vendor})` : ""].filter(Boolean).join(" ")
    );
    if (p.estimatedAmount > 0) setQuickAmount(String(p.estimatedAmount));
    if (acqSet.has(bucketId)) setQuickHead(bucketId);
    togglePlannedDone(bucketId, p.id);
    toast.message("Pre-filled in the Add Paid Row bar — review & click Add Row");
  };

  // Overview charts data
  const overviewChartRows = React.useMemo(() => {
    const rows: { id: string; tabId: string; name: string; total: number; count: number; color: string }[] = [
      {
        id: "acquisition",
        tabId: "acquisition",
        name: "Purchase & Loan",
        total: acquisitionTotal,
        count: acquisitionCount,
        color: "#6366f1",
      },
      ...tradeTabs.map((bs) => ({
        id: bs.bucket.id,
        tabId: bs.bucket.id,
        name: bs.bucket.shortLabel,
        total: bs.total,
        count: bs.count,
        color: bs.bucket.color,
      })),
    ];
    return rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  }, [acquisitionTotal, acquisitionCount, tradeTabs]);

  const pieData = React.useMemo(
    () =>
      summary.bucketSummaries
        .filter((b) => b.total > 0 && b.bucket.id !== "parents")
        .map((b) => ({
          name: b.bucket.shortLabel,
          value: b.total,
          color: b.bucket.color,
        })),
    [summary.bucketSummaries]
  );

  // Master chronological rows
  const expenseOnlyItems = React.useMemo(
    () =>
      summary.items.filter(
        (x) => x.tx.type !== "income" && x.bucket.id !== "parents"
      ),
    [summary.items]
  );

  const masterRows = React.useMemo(() => {
    const asc = [...expenseOnlyItems].sort((a, b) =>
      a.tx.occurred_on.localeCompare(b.tx.occurred_on)
    );
    let run = 0;
    const withRun = asc.map((item, idx) => {
      run += Number(item.tx.amount);
      return { item, seq: idx + 1, runningTotal: run };
    });

    const q = ledgerSearch.trim().toLowerCase();
    const filtered = q
      ? withRun.filter(({ item }) => {
          const payer =
            memberById.get(item.tx.paid_by ?? item.tx.user_id)?.display_name ?? "";
          const hay = `${item.tx.occurred_on} ${item.bucket.label} ${
            item.tx.note ?? ""
          } ${payer} ${item.room?.label ?? ""} ${item.tx.amount}`.toLowerCase();
          return hay.includes(q);
        })
      : withRun;

    if (ledgerSort === "date-desc") return [...filtered].reverse();
    if (ledgerSort === "amt-desc") {
      return [...filtered].sort(
        (a, b) => Number(b.item.tx.amount) - Number(a.item.tx.amount)
      );
    }
    return filtered;
  }, [expenseOnlyItems, ledgerSearch, ledgerSort, memberById]);

  const activeTradeSummary = summaryById.get(activeSheet) ?? null;

  return (
    <div className="rounded-2xl border border-slate-300/80 dark:border-slate-700/80 bg-card shadow-md overflow-hidden">
      {/* Top Excel Workbook Title & Toolbar Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b bg-gradient-to-r from-emerald-950/90 via-teal-950/85 to-slate-900 text-white">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 grid place-items-center shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight flex flex-wrap items-center gap-2">
              <span>{hh?.name ?? "Our Home"} — Master Renovation &amp; Purchase Workbook</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 px-2 py-0.5 text-[10px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE CLOUD SYNC
              </span>
            </div>
            <div className="text-[11px] text-slate-300/85">
              Multi-Sheet Cost Control · Every edit or row added here syncs live across both phones &amp; exports to Excel (.xlsx)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={onDownloadXlsx}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4" /> Export Multi-Tab .xlsx
          </Button>
        </div>
      </div>

      {/* Excel Formula / Reference Strip */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b bg-slate-100/90 dark:bg-slate-900/70 text-[11px] font-mono text-muted-foreground overflow-x-auto no-scrollbar">
        <span className="rounded border bg-background px-2 py-0.5 text-foreground font-semibold shrink-0">
          {activeSheet === "overview"
            ? "A1 · OVERVIEW"
            : activeSheet === "acquisition"
            ? "B1 · PURCHASE_LOAN_LEGAL"
            : activeSheet === "funding"
            ? "C1 · FUNDING_SPLIT"
            : activeSheet === "master"
            ? "D1 · MASTER_LEDGER"
            : `TAB · ${activeSheet.toUpperCase()}`}
        </span>
        <span className="italic text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
          fx
        </span>
        <span className="truncate text-foreground/85">
          {activeSheet === "overview" &&
            `=SUM(Purchase_Loan_Legal, Carpentry, Tiles_Civil, Plumbing, Electrical, ...) → ${formatCurrency(
              summary.totalProjectSpend,
              currency,
              locale
            )}`}
          {activeSheet === "acquisition" &&
            `=SUM(Initial_DownPayment, Loan_EMI, Registration, Legal_Fees, Valuation) → ${formatCurrency(
              acquisitionTotal,
              currency,
              locale
            )}`}
          {activeTradeSummary &&
            `=SUM(${activeTradeSummary.bucket.shortLabel}!F2:F${
              activeTradeSummary.count + 1
            }) → ${formatCurrency(activeTradeSummary.total, currency, locale)} (${
              activeTradeSummary.count
            } rows)`}
          {activeSheet === "funding" &&
            `=COUPLE(${formatCurrency(
              summary.coupleNetOutOfPocket,
              currency,
              locale
            )}) + PARENTS_SALARY_INFLOW(${formatCurrency(
              summary.parentsContributionTotal,
              currency,
              locale
            )})`}
          {activeSheet === "master" &&
            `=COUNTA(Master!A2:A${expenseOnlyItems.length + 1}) → ${
              expenseOnlyItems.length
            } total house expense rows`}
        </span>
      </div>

      {/* Scrollable Multi-Sheet Tab Strip (All Category Sheets Always Visible!) */}
      <div className="flex items-center gap-0.5 overflow-x-auto px-2 pt-2 border-b bg-slate-200/65 dark:bg-slate-900/90">
        <SheetTabButton
          active={activeSheet === "overview"}
          onClick={() => setActiveSheet("overview")}
          color="#0f766e"
          icon={<BarChart3 className="h-3.5 w-3.5" />}
          label="Overview & Charts"
        />
        <SheetTabButton
          active={activeSheet === "acquisition"}
          onClick={() => setActiveSheet("acquisition")}
          color="#6366f1"
          icon={<Landmark className="h-3.5 w-3.5" />}
          label="Purchase, Loan & Legal"
          badge={acquisitionCount}
        />

        {tradeTabs.map((bs) => (
          <SheetTabButton
            key={bs.bucket.id}
            active={activeSheet === bs.bucket.id}
            onClick={() => {
              setActiveSheet(bs.bucket.id);
              setShowPlanner(bs.count === 0);
            }}
            color={bs.bucket.color}
            label={bs.bucket.shortLabel}
            badge={bs.count}
            dimBadge={bs.count === 0}
          />
        ))}

        <SheetTabButton
          active={activeSheet === "funding"}
          onClick={() => setActiveSheet("funding")}
          color="#10b981"
          icon={<Users className="h-3.5 w-3.5" />}
          label="Funding Split"
        />
        <SheetTabButton
          active={activeSheet === "master"}
          onClick={() => setActiveSheet("master")}
          color="#64748b"
          icon={<Grid3X3 className="h-3.5 w-3.5" />}
          label="Master All-Rows"
          badge={expenseOnlyItems.length}
        />
      </div>

      {/* =====================================================================
          SHEET 1: OVERVIEW & EXECUTIVE CHARTS
         ===================================================================== */}
      {activeSheet === "overview" && (
        <div className="p-4 space-y-5">
          {/* Top Executive Financial Control Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
            <WorkbookKpiCell
              code="CELL B4"
              label="Total House Project Spend"
              value={summary.totalProjectSpend}
              sub={`${expenseOnlyItems.length} total paid expenses`}
              currency={currency}
              locale={locale}
              accent="slate"
              onClick={() => setActiveSheet("master")}
            />
            <WorkbookKpiCell
              code="CELL C4"
              label="Purchase, Loan & Legal"
              value={acquisitionTotal}
              sub="Owner DP, Loan, Reg, Legal, Valuation"
              currency={currency}
              locale={locale}
              accent="indigo"
              onClick={() => setActiveSheet("acquisition")}
            />
            <WorkbookKpiCell
              code="CELL D4"
              label="Renovation & Interiors"
              value={summary.renovationPhaseTotal}
              sub="Carpentry, Tiles, Plumbing, Elec…"
              currency={currency}
              locale={locale}
              accent="amber"
              onClick={() => onDrill({ kind: "renovation" })}
            />
            <WorkbookKpiCell
              code="CELL E4"
              label="Couple Net (Sanidhya & Adi)"
              value={summary.coupleNetOutOfPocket}
              sub={
                summary.memberBreakdown
                  .filter((m) => m.total > 0)
                  .map(
                    (m) =>
                      `${m.name}: ${formatCompact(m.total, currency, locale)}`
                  )
                  .join(" · ") || "Tap to inspect"
              }
              currency={currency}
              locale={locale}
              accent="pink"
              onClick={() => onDrill({ kind: "couple" })}
            />
            <WorkbookKpiCell
              code="CELL F4"
              label="Parents' Inflow (Salary)"
              value={summary.parentsContributionTotal}
              sub={`Used in expenses: ${formatCompact(
                summary.parentsUsedInExpensesTotal,
                currency,
                locale
              )}`}
              currency={currency}
              locale={locale}
              accent="emerald"
              onClick={() => onDrill({ kind: "parents" })}
            />
          </div>

          {/* Master Worksheet Directory & Budget vs Actual Control Table */}
          <div className="rounded-xl border overflow-hidden">
            <div className="bg-slate-100 dark:bg-slate-900 px-3.5 py-2 border-b flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Master Cost Control Summary — Click Any Worksheet Row to Open Its Tab
              </span>
              <span className="text-[11px] text-muted-foreground">
                Click any Target Budget cell to set category budget
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/60 text-[10.5px] uppercase tracking-wider text-muted-foreground border-b">
                    <th className="px-2.5 py-2 text-center border-r w-9">#</th>
                    <th className="px-3 py-2 text-left border-r">Worksheet / Category Tab</th>
                    <th className="px-2.5 py-2 text-center border-r">Status</th>
                    <th className="px-2.5 py-2 text-right border-r">Paid Rows</th>
                    <th className="px-3 py-2 text-right border-r">Planned Est.</th>
                    <th className="px-3 py-2 text-right border-r">Target Budget</th>
                    <th className="px-3 py-2 text-right border-r">Actual Paid</th>
                    <th className="px-3 py-2 text-right border-r">Balance</th>
                    <th className="px-3 py-2 text-left min-w-[130px]">% of Project</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {/* Row 1: Combined Acquisition Sheet */}
                  <OverviewDirectoryRow
                    index={1}
                    label="Purchase, Loan, Reg, Legal & Valuation"
                    color="#6366f1"
                    icon="landmark"
                    count={acquisitionCount}
                    plannedEst={(settings.plannedItems["acquisition"] ?? []).reduce(
                      (s, p) => s + (p.done ? 0 : p.estimatedAmount),
                      0
                    )}
                    budget={ACQUISITION_BUCKET_IDS.reduce(
                      (s, id) => s + (settings.bucketBudgets[id] ?? 0),
                      0
                    ) || null}
                    actual={acquisitionTotal}
                    pctOfProject={
                      summary.totalProjectSpend
                        ? Math.round((acquisitionTotal / summary.totalProjectSpend) * 100)
                        : 0
                    }
                    currency={currency}
                    locale={locale}
                    onOpenSheet={() => setActiveSheet("acquisition")}
                  />

                  {/* Rows 2..N: Every Individual Trade Tab */}
                  {tradeTabs.map((bs, i) => {
                    const plannedSum = (
                      settings.plannedItems[bs.bucket.id] ?? []
                    ).reduce((s, p) => s + (p.done ? 0 : p.estimatedAmount), 0);
                    return (
                      <OverviewDirectoryRow
                        key={bs.bucket.id}
                        index={i + 2}
                        label={bs.bucket.label}
                        color={bs.bucket.color}
                        icon={bs.bucket.icon}
                        count={bs.count}
                        plannedEst={plannedSum}
                        budget={bs.budget}
                        actual={bs.total}
                        pctOfProject={bs.pctOfProject}
                        currency={currency}
                        locale={locale}
                        isEditingBudget={editingBudgetKey === bs.bucket.id}
                        budgetDraft={budgetDraft}
                        onChangeBudgetDraft={setBudgetDraft}
                        onStartEditBudget={() => {
                          setEditingBudgetKey(bs.bucket.id);
                          setBudgetDraft(bs.budget ? String(bs.budget) : "");
                        }}
                        onSaveBudget={() => saveBudget(bs.bucket.id)}
                        onCancelBudget={() => setEditingBudgetKey(null)}
                        onOpenSheet={() => setActiveSheet(bs.bucket.id)}
                      />
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-950/10 dark:bg-emerald-950/30 border-t-2 border-emerald-600/50 font-semibold">
                    <td colSpan={3} className="px-3 py-2.5 border-r">
                      GRAND PROJECT TOTAL (=SUM)
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono border-r">
                      {expenseOnlyItems.length}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono border-r text-muted-foreground">
                      <PrivateValue mask="••••">
                        {formatCurrency(
                          Object.values(settings.plannedItems)
                            .flat()
                            .reduce((s, p) => s + (p.done ? 0 : p.estimatedAmount), 0),
                          currency,
                          locale
                        )}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono border-r">
                      {editingBudgetKey === "__project__" ? (
                        <div className="flex items-center justify-end gap-1">
                          <Input
                            inputMode="decimal"
                            value={budgetDraft}
                            onChange={(e) => setBudgetDraft(e.target.value)}
                            className="h-7 w-24 text-xs text-right px-1.5"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveBudget("__project__");
                              if (e.key === "Escape") setEditingBudgetKey(null);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => saveBudget("__project__")}
                            className="text-emerald-600"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudgetKey("__project__");
                            setBudgetDraft(
                              settings.projectBudget
                                ? String(settings.projectBudget)
                                : ""
                            );
                          }}
                          className="hover:underline inline-flex items-center gap-1"
                        >
                          {settings.projectBudget ? (
                            <PrivateValue mask="••••">
                              {formatCurrency(settings.projectBudget, currency, locale)}
                            </PrivateValue>
                          ) : (
                            <span className="text-xs text-primary">+ Set Total Budget</span>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-sm border-r">
                      <PrivateValue mask="•••••">
                        {formatCurrency(summary.totalProjectSpend, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono border-r">
                      {settings.projectBudget ? (
                        <span
                          className={
                            settings.projectBudget - summary.totalProjectSpend >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-destructive"
                          }
                        >
                          <PrivateValue mask="••••">
                            {formatCurrency(
                              settings.projectBudget - summary.totalProjectSpend,
                              currency,
                              locale
                            )}
                          </PrivateValue>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono">100.0%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 4 Embedded Executive Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border p-4 bg-background/50">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
                Chart 1 · Cost by Worksheet (Click bar to jump to tab)
              </div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Ranked comparison across Acquisition and Renovation tabs
              </div>
              {overviewChartRows.length === 0 ? (
                <div className="h-[230px] grid place-items-center text-xs text-muted-foreground">
                  No expenses logged yet
                </div>
              ) : (
                <ResponsiveContainer
                  width="100%"
                  height={Math.max(230, overviewChartRows.length * 34)}
                >
                  <BarChart
                    data={overviewChartRows}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="hsl(var(--border))"
                      strokeDasharray="3 3"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      tickFormatter={(v) => formatCompact(v, currency, locale)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={120}
                      tick={{ fill: "hsl(var(--foreground))", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--accent))" }}
                      content={({ active, payload }: any) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
                            <div className="font-semibold">{d.name}</div>
                            <div className="tabular-nums mt-0.5">
                              {formatCurrency(d.total, currency, locale)} ({d.count} rows)
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="total"
                      radius={[0, 6, 6, 0]}
                      style={{ cursor: "pointer" }}
                      onClick={(payload: any) => {
                        const tabId = payload?.tabId ?? payload?.payload?.tabId;
                        if (tabId) setActiveSheet(tabId);
                      }}
                    >
                      {overviewChartRows.map((d) => (
                        <Cell key={d.id} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="rounded-xl border p-4 bg-background/50">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
                Chart 2 · Cost Share Breakdown
              </div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Proportional split across all Home heads
              </div>
              <CategoryPie
                data={pieData}
                currency={currency}
                locale={locale}
                centerLabel="House Spend"
                height={230}
              />
            </div>

            <div className="rounded-xl border p-4 bg-background/50">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
                Chart 3 · Monthly Cashflow by Category
              </div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Stacked monthly outflow across categories
              </div>
              <MonthBars
                data={summary.monthlySeries.rows}
                series={summary.monthlySeries.series}
                currency={currency}
                locale={locale}
                stacked
                height={220}
              />
            </div>

            <div className="rounded-xl border p-4 bg-background/50">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
                Chart 4 · Cumulative Investment S-Curve
              </div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Total cumulative spend from purchase through renovation
              </div>
              <TrendArea
                data={summary.monthlySeries.cumulative}
                dataKey="cumulative"
                name="Cumulative Spend"
                currency={currency}
                locale={locale}
                height={220}
              />
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SHEET 2: PURCHASE, LOAN, REGISTRATION, LEGAL & VALUATION (COMBINED!)
         ===================================================================== */}
      {activeSheet === "acquisition" && (
        <div className="p-4 space-y-4">
          {/* 5-Head Acquisition Summary Scorecard */}
          <div className="rounded-xl border overflow-hidden">
            <div className="bg-indigo-950/10 dark:bg-indigo-950/35 px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider">
                  House Acquisition, Loan, Registration, Legal &amp; Valuation Sheet
                </div>
                <div className="text-[11px] text-muted-foreground">
                  All 5 property purchase &amp; finance heads consolidated in one sheet · click any head below to filter or inspect
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-[10px] uppercase text-muted-foreground mr-2">
                  Combined Acquisition Total:
                </span>
                <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                  <PrivateValue mask="•••••">
                    {formatCurrency(acquisitionTotal, currency, locale)}
                  </PrivateValue>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/60 text-[10.5px] uppercase tracking-wider text-muted-foreground border-b">
                    <th className="px-2.5 py-2 text-center border-r w-10">Code</th>
                    <th className="px-3 py-2 text-left border-r">Acquisition Head</th>
                    <th className="px-2.5 py-2 text-right border-r">Entries</th>
                    <th className="px-3 py-2 text-right border-r">Target Budget</th>
                    <th className="px-3 py-2 text-right border-r">Actual Paid</th>
                    <th className="px-3 py-2 text-right border-r">% of Acq.</th>
                    <th className="px-3 py-2 text-center">Filter</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {acquisitionSummaries.map((bs, idx) => {
                    const activeFilter = acqFilterHead === bs.bucket.id;
                    const isEditB = editingBudgetKey === bs.bucket.id;
                    return (
                      <tr
                        key={bs.bucket.id}
                        className={cn(
                          "hover:bg-accent/50 transition-colors",
                          activeFilter && "bg-indigo-500/10"
                        )}
                      >
                        <td className="px-2.5 py-2 text-center font-mono text-muted-foreground border-r">
                          2.{idx + 1}
                        </td>
                        <td className="px-3 py-2 border-r font-medium">
                          <button
                            type="button"
                            onClick={() =>
                              onDrill({ kind: "bucket", bucketId: bs.bucket.id })
                            }
                            className="flex items-center gap-2 hover:text-primary text-left"
                          >
                            <CategoryIcon
                              name={bs.bucket.icon}
                              color={bs.bucket.color}
                              size={14}
                            />
                            <div>
                              <div>{bs.bucket.label}</div>
                              <div className="text-[10.5px] text-muted-foreground font-normal">
                                {bs.bucket.description}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono border-r">
                          {bs.count}
                        </td>
                        <td className="px-3 py-2 text-right font-mono border-r">
                          {isEditB ? (
                            <div className="flex items-center justify-end gap-1">
                              <Input
                                inputMode="decimal"
                                value={budgetDraft}
                                onChange={(e) => setBudgetDraft(e.target.value)}
                                className="h-7 w-24 text-xs text-right px-1.5"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") saveBudget(bs.bucket.id);
                                  if (e.key === "Escape") setEditingBudgetKey(null);
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => saveBudget(bs.bucket.id)}
                                className="text-emerald-600"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBudgetKey(bs.bucket.id);
                                setBudgetDraft(bs.budget ? String(bs.budget) : "");
                              }}
                              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                            >
                              {bs.budget ? (
                                <PrivateValue mask="••••">
                                  {formatCurrency(bs.budget, currency, locale)}
                                </PrivateValue>
                              ) : (
                                <span className="opacity-60">+ Set</span>
                              )}
                              <Pencil className="h-2.5 w-2.5 opacity-50" />
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold border-r whitespace-nowrap">
                          <PrivateValue mask="••••">
                            {formatCurrency(bs.total, currency, locale)}
                          </PrivateValue>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-muted-foreground border-r">
                          {acquisitionTotal > 0
                            ? `${Math.round((bs.total / acquisitionTotal) * 100)}%`
                            : "0%"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setAcqFilterHead((cur) =>
                                cur === bs.bucket.id ? "all" : bs.bucket.id
                              )
                            }
                            className={cn(
                              "rounded px-2 py-0.5 text-[11px] border transition-colors",
                              activeFilter
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "hover:bg-accent text-muted-foreground"
                            )}
                          >
                            {activeFilter ? "Showing" : "Filter"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Inline Spreadsheet Quick-Add Row for Acquisition Sheet */}
          <QuickAddSpreadsheetBar
            bucketOptions={acquisitionSummaries.map((x) => x.bucket)}
            selectedBucketId={quickHead}
            onSelectBucketId={setQuickHead}
            date={quickDate}
            onChangeDate={setQuickDate}
            note={quickNote}
            onChangeNote={setQuickNote}
            notePlaceholder="e.g. Initial token to prev owner / SBI loan downpayment / Stamp duty / Advocate fee / Bank valuation"
            paidBy={quickPaidBy}
            onChangePaidBy={setQuickPaidBy}
            members={members}
            amount={quickAmount}
            onChangeAmount={setQuickAmount}
            busy={addingRow}
            onSubmit={() => handleQuickAddRow(quickHead)}
          />

          {/* Acquisition Ledger Table */}
          <CategoryLedgerGrid
            items={acquisitionSummaries
              .filter((bs) => acqFilterHead === "all" || bs.bucket.id === acqFilterHead)
              .flatMap((bs) => bs.items)
              .sort((a, b) => a.tx.occurred_on.localeCompare(b.tx.occurred_on))}
            showHeadColumn
            allBuckets={allBuckets}
            members={members}
            memberById={memberById}
            currency={currency}
            locale={locale}
            editingTxId={editingTxId}
            editDate={editDate}
            setEditDate={setEditDate}
            editNote={editNote}
            setEditNote={setEditNote}
            editPaidBy={editPaidBy}
            setEditPaidBy={setEditPaidBy}
            editAmount={editAmount}
            setEditAmount={setEditAmount}
            editBucketId={editBucketId}
            setEditBucketId={setEditBucketId}
            savingEdit={savingEdit}
            onStartEdit={startEditRow}
            onCancelEdit={() => setEditingTxId(null)}
            onSaveEdit={saveEditedRow}
            onMoveBucket={moveRowToBucket}
            onSelectTransaction={onSelectTransaction}
          />
        </div>
      )}

      {/* =====================================================================
          SHEETS 3..N: DEDICATED PER-CATEGORY WORKSHEETS (Carpentry, Tiles, Plumbing, Electrical, etc.)
         ===================================================================== */}
      {activeTradeSummary && (
        <div className="p-4 space-y-4">
          {(() => {
            const bs = activeTradeSummary;
            const bId = bs.bucket.id;
            const planned = settings.plannedItems[bId] ?? [];
            const plannedPendingTotal = planned.reduce(
              (s, p) => s + (p.done ? 0 : p.estimatedAmount),
              0
            );
            const variance = bs.budget ? bs.budget - bs.total : null;
            const byMember = members
              .map((m) => {
                const tot = bs.items
                  .filter((x) => (x.tx.paid_by ?? x.tx.user_id) === m.id)
                  .reduce((s, x) => s + Number(x.tx.amount), 0);
                return {
                  name: m.display_name ?? m.email?.split("@")[0] ?? "Member",
                  tot,
                };
              })
              .filter((x) => x.tot > 0);

            return (
              <>
                {/* Category Tab Header Scorecard */}
                <div
                  className="rounded-xl border p-3.5 space-y-3"
                  style={{
                    background: `linear-gradient(135deg, ${bs.bucket.color}12 0%, transparent 65%)`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CategoryIcon
                        name={bs.bucket.icon}
                        color={bs.bucket.color}
                        size={18}
                      />
                      <div>
                        <div className="text-sm sm:text-base font-bold flex items-center gap-2">
                          {bs.bucket.label} Worksheet
                          {bs.count === 0 && (
                            <span className="text-[10px] uppercase tracking-wider rounded-full border px-2 py-0.5 text-muted-foreground font-medium">
                              Upcoming / Ready for entries
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {bs.bucket.description}
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={showPlanner ? "default" : "outline"}
                      className="h-8 text-xs"
                      onClick={() => setShowPlanner((v) => !v)}
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Scope &amp; Estimates Checklist ({planned.length})
                    </Button>
                  </div>

                  {/* 4 Spreadsheet KPI Cells for this Category */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
                    <div className="rounded-lg border bg-card/90 px-3 py-2">
                      <div className="text-[10px] font-mono uppercase text-muted-foreground">
                        Target Budget (Click to Set)
                      </div>
                      <div className="mt-0.5 font-mono font-bold text-sm">
                        {editingBudgetKey === bId ? (
                          <div className="flex items-center gap-1">
                            <Input
                              inputMode="decimal"
                              value={budgetDraft}
                              onChange={(e) => setBudgetDraft(e.target.value)}
                              className="h-7 text-xs px-1.5"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveBudget(bId);
                                if (e.key === "Escape") setEditingBudgetKey(null);
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => saveBudget(bId)}
                              className="text-emerald-600"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBudgetKey(bId);
                              setBudgetDraft(bs.budget ? String(bs.budget) : "");
                            }}
                            className="inline-flex items-center gap-1.5 hover:text-primary"
                          >
                            {bs.budget ? (
                              <PrivateValue mask="••••">
                                {formatCurrency(bs.budget, currency, locale)}
                              </PrivateValue>
                            ) : (
                              <span className="text-xs text-primary font-medium">
                                + Set {bs.bucket.shortLabel} Budget
                              </span>
                            )}
                            <Pencil className="h-3 w-3 opacity-50" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border bg-card/90 px-3 py-2">
                      <div className="text-[10px] font-mono uppercase text-muted-foreground">
                        Actual Paid ({bs.count} rows)
                      </div>
                      <div className="mt-0.5 font-mono font-bold text-sm sm:text-base">
                        <PrivateValue mask="••••">
                          {formatCurrency(bs.total, currency, locale)}
                        </PrivateValue>
                      </div>
                    </div>

                    <div className="rounded-lg border bg-card/90 px-3 py-2">
                      <div className="text-[10px] font-mono uppercase text-muted-foreground">
                        {bs.budget ? "Budget Balance" : "Planned Upcoming Est."}
                      </div>
                      <div
                        className={cn(
                          "mt-0.5 font-mono font-bold text-sm",
                          variance !== null
                            ? variance >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-destructive"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        <PrivateValue mask="••••">
                          {variance !== null
                            ? formatCurrency(variance, currency, locale)
                            : formatCurrency(plannedPendingTotal, currency, locale)}
                        </PrivateValue>
                      </div>
                    </div>

                    <div className="rounded-lg border bg-card/90 px-3 py-2">
                      <div className="text-[10px] font-mono uppercase text-muted-foreground">
                        Paid By Split
                      </div>
                      <div className="mt-0.5 text-xs font-medium truncate">
                        {byMember.length > 0
                          ? byMember
                              .map(
                                (m) =>
                                  `${m.name}: ${formatCompact(
                                    m.tot,
                                    currency,
                                    locale
                                  )}`
                              )
                              .join(" · ")
                          : "No payments logged yet"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Planned Scope / What All Expense Needs to Be Covered Checklist */}
                {(showPlanner || planned.length > 0) && (
                  <div className="rounded-xl border bg-amber-500/5 border-amber-500/25 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          Planned Scope &amp; Upcoming Items for {bs.bucket.shortLabel}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          List everything to be covered in {bs.bucket.shortLabel} (materials, labour, milestones). Click &ldquo;Log as Paid&rdquo; once paid!
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <Input
                        value={planTitle}
                        onChange={(e) => setPlanTitle(e.target.value)}
                        placeholder={`What needs to be covered in ${bs.bucket.shortLabel}? (e.g. Main wiring, Switches, Labour…)`}
                        className="h-8 text-xs sm:col-span-6 bg-background"
                        onKeyDown={(e) => e.key === "Enter" && addPlannedItem(bId)}
                      />
                      <Input
                        value={planVendor}
                        onChange={(e) => setPlanVendor(e.target.value)}
                        placeholder="Vendor / Brand (optional)"
                        className="h-8 text-xs sm:col-span-2 bg-background"
                      />
                      <Input
                        inputMode="decimal"
                        value={planEst}
                        onChange={(e) => setPlanEst(e.target.value)}
                        placeholder="Est. Cost (₹)"
                        className="h-8 text-xs sm:col-span-2 bg-background"
                        onKeyDown={(e) => e.key === "Enter" && addPlannedItem(bId)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs sm:col-span-2"
                        onClick={() => addPlannedItem(bId)}
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Scope
                      </Button>
                    </div>

                    {planned.length > 0 && (
                      <div className="overflow-x-auto rounded-lg border bg-background">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-muted/60 text-[10.5px] uppercase text-muted-foreground border-b">
                              <th className="px-2.5 py-1.5 text-center border-r w-9">Done</th>
                              <th className="px-3 py-1.5 text-left border-r">
                                Scope / Work Covered
                              </th>
                              <th className="px-3 py-1.5 text-left border-r">Vendor</th>
                              <th className="px-3 py-1.5 text-right border-r">
                                Estimated Cost
                              </th>
                              <th className="px-3 py-1.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {planned.map((p) => (
                              <tr
                                key={p.id}
                                className={cn(p.done && "opacity-55 line-through")}
                              >
                                <td className="px-2.5 py-1.5 text-center border-r">
                                  <button
                                    type="button"
                                    onClick={() => togglePlannedDone(bId, p.id)}
                                    className="text-emerald-600"
                                  >
                                    <CheckCircle2
                                      className={cn(
                                        "h-4 w-4",
                                        !p.done && "text-muted-foreground/40"
                                      )}
                                    />
                                  </button>
                                </td>
                                <td className="px-3 py-1.5 font-medium border-r">
                                  {p.title}
                                </td>
                                <td className="px-3 py-1.5 text-muted-foreground border-r">
                                  {p.vendor ?? "—"}
                                </td>
                                <td className="px-3 py-1.5 text-right font-mono border-r">
                                  {p.estimatedAmount > 0
                                    ? formatCurrency(
                                        p.estimatedAmount,
                                        currency,
                                        locale
                                      )
                                    : "—"}
                                </td>
                                <td className="px-3 py-1.5 text-right whitespace-nowrap space-x-2">
                                  {!p.done && (
                                    <button
                                      type="button"
                                      onClick={() => convertPlannedToPaid(bId, p)}
                                      className="text-[11px] text-primary font-medium hover:underline inline-flex items-center gap-0.5"
                                    >
                                      Log as Paid <ArrowRight className="h-3 w-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deletePlannedItem(bId, p.id)}
                                    className="text-muted-foreground hover:text-destructive"
                                  >
                                    <Trash2 className="h-3.5 w-3.5 inline" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Live Inline Spreadsheet Quick-Add Row for this Category */}
                <QuickAddSpreadsheetBar
                  fixedBucket={bs.bucket}
                  date={quickDate}
                  onChangeDate={setQuickDate}
                  note={quickNote}
                  onChangeNote={setQuickNote}
                  notePlaceholder={`Add paid ${bs.bucket.shortLabel} expense (what work/material this covered)…`}
                  room={quickRoom}
                  onChangeRoom={setQuickRoom}
                  paidBy={quickPaidBy}
                  onChangePaidBy={setQuickPaidBy}
                  members={members}
                  amount={quickAmount}
                  onChangeAmount={setQuickAmount}
                  busy={addingRow}
                  onSubmit={() => handleQuickAddRow(bId)}
                />

                {/* Paid Transactions Spreadsheet Grid for this Category */}
                <CategoryLedgerGrid
                  items={[...bs.items].sort((a, b) =>
                    a.tx.occurred_on.localeCompare(b.tx.occurred_on)
                  )}
                  emptyMessage={`No paid expenses logged in ${bs.bucket.label} yet. Use the green bar above to add a paid row or use the Scope Checklist above to plan upcoming ${bs.bucket.shortLabel} items!`}
                  allBuckets={allBuckets}
                  members={members}
                  memberById={memberById}
                  currency={currency}
                  locale={locale}
                  editingTxId={editingTxId}
                  editDate={editDate}
                  setEditDate={setEditDate}
                  editNote={editNote}
                  setEditNote={setEditNote}
                  editPaidBy={editPaidBy}
                  setEditPaidBy={setEditPaidBy}
                  editAmount={editAmount}
                  setEditAmount={setEditAmount}
                  editBucketId={editBucketId}
                  setEditBucketId={setEditBucketId}
                  savingEdit={savingEdit}
                  onStartEdit={startEditRow}
                  onCancelEdit={() => setEditingTxId(null)}
                  onSaveEdit={saveEditedRow}
                  onMoveBucket={moveRowToBucket}
                  onSelectTransaction={onSelectTransaction}
                />
              </>
            );
          })()}
        </div>
      )}

      {/* =====================================================================
          SHEET N-1: FUNDING SPLIT (SANIDHYA, ADI & PARENTS)
         ===================================================================== */}
      {activeSheet === "funding" && (
        <div className="p-4 space-y-5">
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-muted/70 text-[10.5px] uppercase tracking-wider text-muted-foreground border-b">
                  <th className="px-3 py-2 text-left border-r">Person (Tap to view rows)</th>
                  <th className="px-3 py-2 text-left border-r">Contribution Type</th>
                  <th className="px-3 py-2 text-right border-r">Rows</th>
                  <th className="px-3 py-2 text-right border-r">Contributed Amount</th>
                  <th className="px-3 py-2 text-right">Used in Home Expenses</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {summary.memberBreakdown.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onDrill({ kind: "couple", memberId: m.id })}
                    className="hover:bg-accent/50 cursor-pointer"
                  >
                    <td className="px-3 py-2.5 font-semibold border-r flex items-center gap-1.5">
                      {m.name}
                      <Eye className="h-3.5 w-3.5 text-muted-foreground ml-auto" />
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground border-r">
                      Couple Own-Pocket Contribution
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono border-r">
                      {m.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold border-r">
                      <PrivateValue mask="••••">
                        {formatCurrency(m.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                      <PrivateValue mask="••••">
                        {formatCurrency(m.total, currency, locale)}
                      </PrivateValue>
                    </td>
                  </tr>
                ))}

                {summary.familyContributors.map((fc) => (
                  <tr
                    key={fc.key}
                    onClick={() => onDrill({ kind: "parents", contributor: fc.label })}
                    className="bg-emerald-500/5 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <td className="px-3 py-2.5 font-semibold text-emerald-700 dark:text-emerald-400 border-r flex items-center gap-1.5">
                      {fc.label}
                      <Eye className="h-3.5 w-3.5 opacity-70 ml-auto" />
                    </td>
                    <td className="px-3 py-2.5 text-emerald-700/80 dark:text-emerald-400/80 border-r">
                      Parents&apos; Contribution (Salary / Income)
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono border-r">
                      {fc.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 border-r">
                      <PrivateValue mask="••••">
                        {formatCurrency(fc.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                      <PrivateValue mask="••••">
                        {formatCurrency(fc.usedTotal, currency, locale)}
                      </PrivateValue>{" "}
                      ({fc.usedCount})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          SHEET N: MASTER ALL-ROWS AUDIT LEDGER
         ===================================================================== */}
      {activeSheet === "master" && (
        <div>
          <div className="p-3 border-b flex flex-wrap items-center justify-between gap-2 bg-background/60">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search across all sheets (note, category, room, date, person)…"
                className="pl-8 h-8 text-xs"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() =>
                setLedgerSort((cur) =>
                  cur === "date-asc"
                    ? "date-desc"
                    : cur === "date-desc"
                    ? "amt-desc"
                    : "date-asc"
                )
              }
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              {ledgerSort === "date-asc"
                ? "Chronological (Running Total)"
                : ledgerSort === "date-desc"
                ? "Newest First"
                : "Highest Amount"}
            </Button>
          </div>

          <CategoryLedgerGrid
            items={masterRows.map((r) => r.item)}
            showHeadColumn
            allBuckets={allBuckets}
            members={members}
            memberById={memberById}
            currency={currency}
            locale={locale}
            editingTxId={editingTxId}
            editDate={editDate}
            setEditDate={setEditDate}
            editNote={editNote}
            setEditNote={setEditNote}
            editPaidBy={editPaidBy}
            setEditPaidBy={setEditPaidBy}
            editAmount={editAmount}
            setEditAmount={setEditAmount}
            editBucketId={editBucketId}
            setEditBucketId={setEditBucketId}
            savingEdit={savingEdit}
            onStartEdit={startEditRow}
            onCancelEdit={() => setEditingTxId(null)}
            onSaveEdit={saveEditedRow}
            onMoveBucket={moveRowToBucket}
            onSelectTransaction={onSelectTransaction}
          />
        </div>
      )}

      {/* Excel Status Bar Footer */}
      <div className="border-t bg-slate-100 dark:bg-slate-900 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
            ● READY (LIVE)
          </span>
          <span>·</span>
          <span>{tradeTabs.length + 4} Worksheets</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span>ROWS: {expenseOnlyItems.length}</span>
          <span>
            COUPLE NET:{" "}
            <strong className="text-foreground">
              <PrivateValue mask="••••">
                {formatCurrency(summary.coupleNetOutOfPocket, currency, locale)}
              </PrivateValue>
            </strong>
          </span>
          <span>
            TOTAL HOUSE SPEND:{" "}
            <strong className="text-foreground">
              <PrivateValue mask="•••••">
                {formatCurrency(summary.totalProjectSpend, currency, locale)}
              </PrivateValue>
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Reusable Subcomponents ---------- */

function SheetTabButton({
  active,
  onClick,
  color,
  icon,
  label,
  badge,
  dimBadge,
}: {
  active: boolean;
  onClick: () => void;
  color: string;
  icon?: React.ReactNode;
  label: string;
  badge?: number;
  dimBadge?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-t-lg border-t border-x whitespace-nowrap transition-all -mb-px",
        active
          ? "bg-card border-slate-300 dark:border-slate-700 text-foreground font-semibold shadow-sm z-10"
          : "border-transparent bg-slate-200/40 dark:bg-slate-800/40 text-muted-foreground hover:text-foreground hover:bg-background/60"
      )}
    >
      <span
        className="absolute inset-x-0 top-0 h-[3px] rounded-t-lg"
        style={{ background: active ? color : "transparent" }}
      />
      {icon ?? (
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ background: color }}
        />
      )}
      <span>{label}</span>
      {badge !== undefined && (
        <span
          className={cn(
            "rounded-full px-1.5 py-0 text-[10px] font-mono",
            active
              ? "bg-primary/15 text-primary font-semibold"
              : dimBadge
              ? "bg-muted text-muted-foreground/60"
              : "bg-muted text-muted-foreground"
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function WorkbookKpiCell({
  code,
  label,
  value,
  sub,
  currency,
  locale,
  accent,
  onClick,
}: {
  code: string;
  label: string;
  value: number;
  sub: string;
  currency: string;
  locale: string;
  accent: "slate" | "indigo" | "amber" | "pink" | "emerald";
  onClick?: () => void;
}) {
  const borderCls = {
    slate: "border-l-slate-600",
    indigo: "border-l-indigo-500",
    amber: "border-l-amber-500",
    pink: "border-l-pink-500",
    emerald: "border-l-emerald-500",
  }[accent];

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "text-left rounded-lg border border-l-4 bg-background/80 hover:bg-accent/40 p-3 transition-colors",
        borderCls
      )}
    >
      <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
        <span>{code}</span>
        <Eye className="h-3 w-3 opacity-50" />
      </div>
      <div className="text-xs font-medium text-muted-foreground truncate mt-0.5">
        {label}
      </div>
      <div className="text-base sm:text-lg font-bold font-mono tabular-nums mt-0.5 truncate">
        <PrivateValue mask="•••••">
          {formatCurrency(value, currency, locale)}
        </PrivateValue>
      </div>
      <div className="text-[10.5px] text-muted-foreground truncate mt-0.5">
        {sub}
      </div>
    </button>
  );
}

function OverviewDirectoryRow({
  index,
  label,
  color,
  icon,
  count,
  plannedEst,
  budget,
  actual,
  pctOfProject,
  currency,
  locale,
  isEditingBudget,
  budgetDraft,
  onChangeBudgetDraft,
  onStartEditBudget,
  onSaveBudget,
  onCancelBudget,
  onOpenSheet,
}: {
  index: number;
  label: string;
  color: string;
  icon: string;
  count: number;
  plannedEst: number;
  budget: number | null;
  actual: number;
  pctOfProject: number;
  currency: string;
  locale: string;
  isEditingBudget?: boolean;
  budgetDraft?: string;
  onChangeBudgetDraft?: (v: string) => void;
  onStartEditBudget?: () => void;
  onSaveBudget?: () => void;
  onCancelBudget?: () => void;
  onOpenSheet: () => void;
}) {
  const variance = budget ? budget - actual : null;
  const status =
    budget && actual > budget
      ? { text: "Over Budget", cls: "bg-destructive/15 text-destructive" }
      : count > 0
      ? { text: "Active", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" }
      : { text: "Upcoming", cls: "bg-muted text-muted-foreground" };

  return (
    <tr className="hover:bg-accent/50 transition-colors odd:bg-background even:bg-muted/20">
      <td className="px-2.5 py-2 text-center font-mono text-muted-foreground border-r">
        {index}
      </td>
      <td className="px-3 py-2 border-r">
        <button
          type="button"
          onClick={onOpenSheet}
          className="w-full text-left flex items-center gap-2 font-semibold hover:text-primary transition-colors group"
        >
          <CategoryIcon name={icon} color={color} size={14} />
          <span className="truncate">{label}</span>
          <span className="ml-auto text-[10px] font-normal text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            Open tab →
          </span>
        </button>
      </td>
      <td className="px-2.5 py-2 text-center border-r whitespace-nowrap">
        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", status.cls)}>
          {status.text}
        </span>
      </td>
      <td
        onClick={onOpenSheet}
        className="px-2.5 py-2 text-right font-mono border-r cursor-pointer"
      >
        {count}
      </td>
      <td className="px-3 py-2 text-right font-mono text-muted-foreground border-r whitespace-nowrap">
        {plannedEst > 0 ? (
          <PrivateValue mask="••••">
            {formatCurrency(plannedEst, currency, locale)}
          </PrivateValue>
        ) : (
          "—"
        )}
      </td>
      <td className="px-3 py-2 text-right font-mono border-r whitespace-nowrap">
        {isEditingBudget ? (
          <div className="flex items-center justify-end gap-1">
            <Input
              inputMode="decimal"
              value={budgetDraft ?? ""}
              onChange={(e) => onChangeBudgetDraft?.(e.target.value)}
              className="h-7 w-24 text-xs text-right px-1.5"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") onSaveBudget?.();
                if (e.key === "Escape") onCancelBudget?.();
              }}
            />
            <button type="button" onClick={onSaveBudget} className="text-emerald-600">
              <Check className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={onCancelBudget} className="text-muted-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : onStartEditBudget ? (
          <button
            type="button"
            onClick={onStartEditBudget}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            {budget ? (
              <PrivateValue mask="••••">
                {formatCurrency(budget, currency, locale)}
              </PrivateValue>
            ) : (
              <span className="opacity-60">+ Set</span>
            )}
            <Pencil className="h-2.5 w-2.5 opacity-50" />
          </button>
        ) : budget ? (
          <PrivateValue mask="••••">
            {formatCurrency(budget, currency, locale)}
          </PrivateValue>
        ) : (
          "—"
        )}
      </td>
      <td
        onClick={onOpenSheet}
        className="px-3 py-2 text-right font-mono font-semibold border-r cursor-pointer whitespace-nowrap"
      >
        <PrivateValue mask="••••">
          {formatCurrency(actual, currency, locale)}
        </PrivateValue>
      </td>
      <td
        className={cn(
          "px-3 py-2 text-right font-mono border-r whitespace-nowrap font-medium",
          variance === null
            ? "text-muted-foreground"
            : variance >= 0
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-destructive"
        )}
      >
        {variance === null ? (
          "—"
        ) : (
          <PrivateValue mask="••••">
            {formatCurrency(variance, currency, locale)}
          </PrivateValue>
        )}
      </td>
      <td onClick={onOpenSheet} className="px-3 py-2 cursor-pointer">
        <div className="flex items-center gap-2">
          <div className="h-2 flex-1 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, pctOfProject)}%`, background: color }}
            />
          </div>
          <span className="font-mono text-[11px] text-muted-foreground w-8 text-right">
            {pctOfProject}%
          </span>
        </div>
      </td>
    </tr>
  );
}

function QuickAddSpreadsheetBar({
  fixedBucket,
  bucketOptions,
  selectedBucketId,
  onSelectBucketId,
  date,
  onChangeDate,
  note,
  onChangeNote,
  notePlaceholder,
  room,
  onChangeRoom,
  paidBy,
  onChangePaidBy,
  members,
  amount,
  onChangeAmount,
  busy,
  onSubmit,
}: {
  fixedBucket?: HomeBucketDef;
  bucketOptions?: HomeBucketDef[];
  selectedBucketId?: string;
  onSelectBucketId?: (id: string) => void;
  date: string;
  onChangeDate: (v: string) => void;
  note: string;
  onChangeNote: (v: string) => void;
  notePlaceholder: string;
  room?: string;
  onChangeRoom?: (v: string) => void;
  paidBy: string;
  onChangePaidBy: (v: string) => void;
  members: Profile[];
  amount: string;
  onChangeAmount: (v: string) => void;
  busy: boolean;
  onSubmit: () => void;
}) {
  return (
    <div className="rounded-xl border border-emerald-600/35 bg-emerald-500/5 p-2.5 space-y-2">
      <div className="text-[10.5px] font-mono uppercase tracking-wider text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-1.5">
        <Plus className="h-3.5 w-3.5" />
        {fixedBucket
          ? `Add New Paid Row Directly to ${fixedBucket.shortLabel} Sheet (Syncs Live)`
          : "Add New Paid Row Directly to Acquisition Sheet (Syncs Live)"}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
        {bucketOptions && onSelectBucketId && (
          <select
            value={selectedBucketId}
            onChange={(e) => onSelectBucketId(e.target.value)}
            className="col-span-2 sm:col-span-2 h-8 rounded-md border bg-background px-2 text-xs"
          >
            {bucketOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.shortLabel}
              </option>
            ))}
          </select>
        )}

        <Input
          type="date"
          value={date}
          onChange={(e) => onChangeDate(e.target.value)}
          className="col-span-1 sm:col-span-2 h-8 text-xs bg-background"
        />

        <Input
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder={notePlaceholder}
          className={cn(
            "col-span-2 h-8 text-xs bg-background",
            bucketOptions ? "sm:col-span-4" : onChangeRoom ? "sm:col-span-4" : "sm:col-span-6"
          )}
          onKeyDown={(e) => e.key === "Enter" && onSubmit()}
        />

        {onChangeRoom && (
          <select
            value={room ?? ""}
            onChange={(e) => onChangeRoom(e.target.value)}
            className="col-span-1 sm:col-span-2 h-8 rounded-md border bg-background px-2 text-xs"
          >
            <option value="">Room (Optional)</option>
            {ROOM_DEFS.map((r) => (
              <option key={r.id} value={r.label}>
                {r.label}
              </option>
            ))}
          </select>
        )}

        <select
          value={paidBy}
          onChange={(e) => onChangePaidBy(e.target.value)}
          className="col-span-1 sm:col-span-2 h-8 rounded-md border bg-background px-2 text-xs"
        >
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              Paid: {m.display_name ?? m.email?.split("@")[0] ?? "Member"}
            </option>
          ))}
        </select>

        <Input
          inputMode="decimal"
          value={amount}
          onChange={(e) => onChangeAmount(e.target.value)}
          placeholder="Amount (₹)"
          className="col-span-1 sm:col-span-1 h-8 text-xs font-mono bg-background"
          onKeyDown={(e) => e.key === "Enter" && onSubmit()}
        />

        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={onSubmit}
          className="col-span-2 sm:col-span-1 h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          {busy ? "…" : "Add"}
        </Button>
      </div>
    </div>
  );
}

function CategoryLedgerGrid({
  items,
  showHeadColumn = false,
  emptyMessage = "No rows in this sheet yet.",
  allBuckets,
  members,
  memberById,
  currency,
  locale,
  editingTxId,
  editDate,
  setEditDate,
  editNote,
  setEditNote,
  editPaidBy,
  setEditPaidBy,
  editAmount,
  setEditAmount,
  editBucketId,
  setEditBucketId,
  savingEdit,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onMoveBucket,
  onSelectTransaction,
}: {
  items: ClassifiedHomeTx[];
  showHeadColumn?: boolean;
  emptyMessage?: string;
  allBuckets: HomeBucketDef[];
  members: Profile[];
  memberById: Map<string, Profile>;
  currency: string;
  locale: string;
  editingTxId: string | null;
  editDate: string;
  setEditDate: (v: string) => void;
  editNote: string;
  setEditNote: (v: string) => void;
  editPaidBy: string;
  setEditPaidBy: (v: string) => void;
  editAmount: string;
  setEditAmount: (v: string) => void;
  editBucketId: string;
  setEditBucketId: (v: string) => void;
  savingEdit: boolean;
  onStartEdit: (item: ClassifiedHomeTx) => void;
  onCancelEdit: () => void;
  onSaveEdit: (item: ClassifiedHomeTx) => void;
  onMoveBucket: (item: ClassifiedHomeTx, nextBucketId: string) => void;
  onSelectTransaction: (tx: Transaction) => void;
}) {
  const sheetTotal = items.reduce((s, x) => s + Number(x.tx.amount), 0);
  let running = 0;

  return (
    <div className="rounded-xl border overflow-hidden">
      <div className="overflow-x-auto max-h-[65vh]">
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-900 shadow-sm">
            <tr className="text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground border-b">
              <th className="px-2.5 py-2.5 text-center border-r w-10">A · #</th>
              <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                B · Date
              </th>
              {showHeadColumn && (
                <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                  C · Head / Tab
                </th>
              )}
              <th className="px-3 py-2.5 text-left border-r min-w-[240px]">
                {showHeadColumn ? "D" : "C"} · Work / Expense Covered (Note)
              </th>
              <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                Room
              </th>
              <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                Paid By
              </th>
              <th className="px-3 py-2.5 text-right border-r whitespace-nowrap">
                Amount
              </th>
              <th className="px-3 py-2.5 text-right border-r whitespace-nowrap">
                Running Total
              </th>
              <th className="px-2 py-2.5 text-right border-r whitespace-nowrap">
                %
              </th>
              <th className="px-2.5 py-2.5 text-center whitespace-nowrap">
                Edit / Move
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={showHeadColumn ? 10 : 9}
                  className="px-4 py-10 text-center text-muted-foreground text-xs"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              items.map((item, idx) => {
                const amt = Number(item.tx.amount);
                running += amt;
                const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
                const isEditing = editingTxId === item.tx.id;
                const rowPct = sheetTotal > 0 ? pct(amt, sheetTotal) : 0;

                if (isEditing) {
                  return (
                    <tr key={item.tx.id} className="bg-primary/5">
                      <td className="px-2.5 py-2 text-center font-mono border-r">
                        {idx + 1}
                      </td>
                      <td className="px-2 py-1.5 border-r">
                        <Input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="h-7 text-xs w-[125px]"
                        />
                      </td>
                      {showHeadColumn && (
                        <td className="px-2 py-1.5 border-r">
                          <select
                            value={editBucketId}
                            onChange={(e) => setEditBucketId(e.target.value)}
                            className="h-7 rounded border bg-background px-1.5 text-xs"
                          >
                            {allBuckets
                              .filter((b) => b.id !== "parents")
                              .map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.shortLabel}
                                </option>
                              ))}
                          </select>
                        </td>
                      )}
                      <td className="px-2 py-1.5 border-r">
                        <Input
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="h-7 text-xs"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onSaveEdit(item);
                            if (e.key === "Escape") onCancelEdit();
                          }}
                        />
                      </td>
                      <td className="px-2 py-1.5 border-r text-muted-foreground">
                        {item.room?.label ?? "—"}
                      </td>
                      <td className="px-2 py-1.5 border-r">
                        <select
                          value={editPaidBy}
                          onChange={(e) => setEditPaidBy(e.target.value)}
                          className="h-7 rounded border bg-background px-1.5 text-xs"
                        >
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.display_name ?? m.email?.split("@")[0] ?? "Member"}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-1.5 border-r">
                        <Input
                          inputMode="decimal"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          className="h-7 text-xs font-mono text-right w-28 ml-auto"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onSaveEdit(item);
                            if (e.key === "Escape") onCancelEdit();
                          }}
                        />
                      </td>
                      <td colSpan={2} className="px-2 py-1.5 border-r text-center text-muted-foreground">
                        Editing…
                      </td>
                      <td className="px-2 py-1.5 text-center whitespace-nowrap space-x-1">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingEdit}
                          onClick={() => onSaveEdit(item)}
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={onCancelEdit}
                        >
                          Cancel
                        </Button>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={item.tx.id}
                    className="odd:bg-background even:bg-muted/20 hover:bg-accent/50 transition-colors"
                  >
                    <td className="px-2.5 py-2 text-center font-mono text-muted-foreground border-r tabular-nums">
                      {idx + 1}
                    </td>
                    <td
                      onClick={() => onSelectTransaction(item.tx)}
                      className="px-2.5 py-2 font-mono border-r whitespace-nowrap cursor-pointer"
                    >
                      {item.tx.occurred_on}
                    </td>
                    {showHeadColumn && (
                      <td className="px-2.5 py-2 border-r whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium border text-[11px]"
                          style={{
                            background: `${item.bucket.color}15`,
                            color: item.bucket.color,
                            borderColor: `${item.bucket.color}40`,
                          }}
                        >
                          {item.bucket.shortLabel}
                        </span>
                      </td>
                    )}
                    <td
                      onClick={() => onSelectTransaction(item.tx)}
                      className="px-3 py-2 border-r cursor-pointer"
                    >
                      <div className="flex items-start gap-1.5">
                        <span
                          className={cn(
                            "break-words font-medium",
                            !item.tx.note && "italic text-muted-foreground font-normal"
                          )}
                        >
                          {item.tx.note || "No description"}
                        </span>
                        {item.tx.receipt_url && (
                          <Paperclip className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                        )}
                        {item.usedParentFund && (
                          <span className="rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0 text-[10px] font-medium shrink-0">
                            Used {item.usedParentFund}&apos;s funds
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-muted-foreground border-r whitespace-nowrap">
                      {item.room?.label ?? "—"}
                    </td>
                    <td className="px-2.5 py-2 border-r whitespace-nowrap">
                      {payer?.display_name ?? payer?.email?.split("@")[0] ?? "—"}
                    </td>
                    <td
                      onClick={() => onSelectTransaction(item.tx)}
                      className="px-3 py-2 text-right font-mono font-semibold tabular-nums border-r whitespace-nowrap cursor-pointer"
                    >
                      <PrivateValue mask="••••">
                        {formatCurrency(amt, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground tabular-nums border-r whitespace-nowrap">
                      <PrivateValue mask="•••••">
                        {formatCurrency(running, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-2 py-2 text-right font-mono text-muted-foreground border-r">
                      {rowPct}%
                    </td>
                    <td className="px-2.5 py-1.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onStartEdit(item)}
                          className="rounded border px-1.5 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground hover:bg-background"
                          title="Edit row inline"
                        >
                          Edit
                        </button>
                        <select
                          value={item.bucket.id}
                          onChange={(e) => onMoveBucket(item, e.target.value)}
                          aria-label="Move to sheet"
                          className="h-6 rounded border bg-background px-1 text-[10.5px] text-muted-foreground hover:text-foreground max-w-[92px]"
                        >
                          {allBuckets
                            .filter((b) => b.id !== "parents")
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                → {b.shortLabel}
                              </option>
                            ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {items.length > 0 && (
            <tfoot>
              <tr className="bg-emerald-950/10 dark:bg-emerald-950/30 border-t-2 border-emerald-600/50 font-semibold font-mono">
                <td
                  colSpan={showHeadColumn ? 6 : 5}
                  className="px-3 py-2.5 border-r"
                >
                  SHEET TOTAL (=SUM · {items.length} rows)
                </td>
                <td className="px-3 py-2.5 text-right border-r whitespace-nowrap text-sm">
                  <PrivateValue mask="•••••">
                    {formatCurrency(sheetTotal, currency, locale)}
                  </PrivateValue>
                </td>
                <td className="px-3 py-2.5 text-right border-r text-muted-foreground">
                  —
                </td>
                <td className="px-2 py-2.5 text-right border-r">100%</td>
                <td className="px-2.5 py-2.5" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
