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
import { CategoryPie } from "@/components/charts";
import { PrivateValue } from "@/components/private-value";
import type { DrilldownTarget } from "@/components/home-bucket-detail-dialog";
import {
  applyNoteBracketTag,
  ROOM_DEFS,
  stripNoteBracketTag,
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
import { cn, formatCompact, formatCurrency, isoDate } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  Landmark,
  ListOrdered,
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

  // Inline transaction quick-add state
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
  >("date-desc");

  React.useEffect(() => {
    if (!quickPaidBy && (session?.id || members[0]?.id)) {
      setQuickPaidBy(session?.id ?? members[0]?.id ?? "");
    }
  }, [session?.id, members, quickPaidBy]);

  const allBuckets = React.useMemo(
    () => summary.bucketSummaries.map((bs) => bs.bucket),
    [summary.bucketSummaries]
  );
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
      ACQUISITION_BUCKET_IDS.map((id) => summaryById.get(id)).filter(
        (x): x is BucketSummary => Boolean(x)
      ),
    [summaryById]
  );

  const acquisitionTotal = React.useMemo(
    () => acquisitionSummaries.reduce((s, b) => s + b.total, 0),
    [acquisitionSummaries]
  );
  const acquisitionCount = React.useMemo(
    () => acquisitionSummaries.reduce((s, b) => s + b.count, 0),
    [acquisitionSummaries]
  );

  // Individual trade tabs: fixed renovation tabs + any custom sub-categories + `other` if non-empty
  const tradeTabs = React.useMemo(() => {
    const out: BucketSummary[] = [];
    const seen = new Set<string>(ACQUISITION_BUCKET_IDS);
    seen.add("parents");

    for (const id of TRADE_TAB_ORDER) {
      const bs = summaryById.get(id);
      if (bs) {
        out.push(bs);
        seen.add(id);
      }
    }
    for (const bs of summary.bucketSummaries) {
      if (seen.has(bs.bucket.id) || bs.bucket.id === "other") continue;
      out.push(bs);
      seen.add(bs.bucket.id);
    }
    const otherBs = summaryById.get("other");
    if (otherBs && otherBs.count > 0) out.push(otherBs);
    return out;
  }, [summaryById, summary.bucketSummaries]);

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

  // Live Inline Add Row directly to Supabase under `Home` with `[ShortLabel]` tag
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

  const startEditRow = (item: ClassifiedHomeTx) => {
    setEditingTxId(item.tx.id);
    setEditDate(item.tx.occurred_on);
    setEditNote(stripNoteBracketTag(item.tx.note, allBuckets));
    setEditPaidBy(item.tx.paid_by ?? item.tx.user_id);
    setEditAmount(String(item.tx.amount));
    setEditBucketId(item.bucket.id);
  };

  const saveEditedRow = async (item: ClassifiedHomeTx) => {
    const amt = parseFloat(editAmount.replace(/[^\d.]/g, ""));
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    const chosenBucket = bucketById.get(editBucketId) ?? item.bucket;

    let finalNote = editNote.trim();
    if (chosenBucket.id !== "parents") {
      finalNote = applyNoteBracketTag(finalNote, chosenBucket, allBuckets);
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
    toast.success("Expense updated");
  };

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

  // Planned scope checklist helpers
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
    toast.message("Pre-filled in the Add Expense form below — review & click Add");
  };

  // Active non-zero categories sorted biggest to smallest (0% categories excluded!)
  const activeSpendRanking = React.useMemo(() => {
    return summary.bucketSummaries
      .filter((b) => b.total > 0 && b.bucket.id !== "parents")
      .map((b) => ({
        id: b.bucket.id,
        tabId: acqSet.has(b.bucket.id) ? "acquisition" : b.bucket.id,
        name: b.bucket.shortLabel,
        total: b.total,
        count: b.count,
        pctShare: summary.totalProjectSpend
          ? Math.round((b.total / summary.totalProjectSpend) * 1000) / 10
          : 0,
        color: b.bucket.color,
      }))
      .sort((a, b) => b.total - a.total);
  }, [summary.bucketSummaries, summary.totalProjectSpend, acqSet]);

  const pieData = React.useMemo(
    () =>
      activeSpendRanking.map((r) => ({
        name: r.name,
        value: r.total,
        color: r.color,
      })),
    [activeSpendRanking]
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
    const q = ledgerSearch.trim().toLowerCase();
    const filtered = q
      ? asc.filter((item) => {
          const payer =
            memberById.get(item.tx.paid_by ?? item.tx.user_id)?.display_name ?? "";
          const hay = `${item.tx.occurred_on} ${item.bucket.label} ${
            item.tx.note ?? ""
          } ${payer} ${item.room?.label ?? ""} ${item.tx.amount}`.toLowerCase();
          return hay.includes(q);
        })
      : asc;

    if (ledgerSort === "date-desc") return [...filtered].reverse();
    if (ledgerSort === "amt-desc") {
      return [...filtered].sort(
        (a, b) => Number(b.tx.amount) - Number(a.tx.amount)
      );
    }
    return filtered;
  }, [expenseOnlyItems, ledgerSearch, ledgerSort, memberById]);

  const activeTradeSummary = summaryById.get(activeSheet) ?? null;

  return (
    <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
      {/* Clean Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-4 border-b bg-muted/30">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 grid place-items-center shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight flex flex-wrap items-center gap-2">
              <span>{hh?.name ?? "Our Home"} — Live Category Sheets</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2.5 py-0.5 text-[11px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Dedicated tabs for Purchase &amp; Loan, Carpentry, Tiles, Plumbing, Electrical &amp; more — every edit syncs live across both phones.
            </p>
          </div>
        </div>

        <Button
          size="sm"
          onClick={onDownloadXlsx}
          className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
        >
          <FileSpreadsheet className="h-4 w-4" /> Download Excel (.xlsx)
        </Button>
      </div>

      {/* Clean Scrollable Category Sheet Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b bg-muted/15 no-scrollbar">
        <SheetPillTab
          active={activeSheet === "overview"}
          onClick={() => setActiveSheet("overview")}
          color="#0f766e"
          icon={<BarChart3 className="h-3.5 w-3.5" />}
          label="Overview & Charts"
        />
        <SheetPillTab
          active={activeSheet === "acquisition"}
          onClick={() => setActiveSheet("acquisition")}
          color="#6366f1"
          icon={<Landmark className="h-3.5 w-3.5" />}
          label="Purchase, Loan & Legal"
          amountText={
            acquisitionTotal > 0
              ? formatCompact(acquisitionTotal, currency, locale)
              : undefined
          }
        />

        {tradeTabs.map((bs) => (
          <SheetPillTab
            key={bs.bucket.id}
            active={activeSheet === bs.bucket.id}
            onClick={() => {
              setActiveSheet(bs.bucket.id);
              setShowPlanner(bs.count === 0);
            }}
            color={bs.bucket.color}
            label={bs.bucket.shortLabel}
            amountText={
              bs.total > 0
                ? formatCompact(bs.total, currency, locale)
                : "₹0"
            }
            isZero={bs.total === 0}
          />
        ))}

        <SheetPillTab
          active={activeSheet === "funding"}
          onClick={() => setActiveSheet("funding")}
          color="#10b981"
          icon={<Users className="h-3.5 w-3.5" />}
          label="Parents & Couple Split"
        />
        <SheetPillTab
          active={activeSheet === "master"}
          onClick={() => setActiveSheet("master")}
          color="#64748b"
          icon={<ListOrdered className="h-3.5 w-3.5" />}
          label="All Expenses"
          amountText={String(expenseOnlyItems.length)}
        />
      </div>

      {/* =====================================================================
          TAB 1: OVERVIEW & CHARTS (Charts Prominently at Top, No 0% Categories!)
         ===================================================================== */}
      {activeSheet === "overview" && (
        <div className="p-4 md:p-6 space-y-6">
          {/* Clean Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <CleanKpiCard
              label="Current Total Spend"
              value={summary.totalProjectSpend}
              sub={`${expenseOnlyItems.length} documented expenses`}
              currency={currency}
              locale={locale}
              accent="slate"
              onClick={() => setActiveSheet("master")}
            />
            <CleanKpiCard
              label="Purchase, Loan & Legal"
              value={acquisitionTotal}
              sub="Prev Owner, Loan, Reg, Legal, Valuation"
              currency={currency}
              locale={locale}
              accent="indigo"
              onClick={() => setActiveSheet("acquisition")}
            />
            <CleanKpiCard
              label="Renovation & Interiors"
              value={summary.renovationPhaseTotal}
              sub="Carpentry, Tiles, Plumbing, Electrical…"
              currency={currency}
              locale={locale}
              accent="amber"
              onClick={() => onDrill({ kind: "renovation" })}
            />
            <CleanKpiCard
              label="Couple Net (Sanidhya & Adi)"
              value={summary.coupleNetOutOfPocket}
              sub={
                summary.memberBreakdown
                  .filter((m) => m.total > 0)
                  .map((m) => `${m.name}: ${formatCompact(m.total, currency, locale)}`)
                  .join(" · ") || "Tap to view breakdown"
              }
              currency={currency}
              locale={locale}
              accent="pink"
              onClick={() => onDrill({ kind: "couple" })}
            />
            <CleanKpiCard
              label="Parents' Contribution"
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

          {/* PROMINENT EXPENSE CHARTS (Only active >0% categories + Current Total!) */}
          {activeSpendRanking.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Chart 1: Which Category Is Eating Most Money */}
              <div className="lg:col-span-7 rounded-xl border bg-background/60 p-4 md:p-5 flex flex-col justify-between">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-semibold">
                      Which Category Is Taking Most Money
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Active categories ranked highest to lowest (₹0 categories hidden · tap a bar to open tab)
                    </p>
                  </div>
                  <div className="rounded-lg bg-primary/10 px-3 py-1.5 text-right">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                      Current Total
                    </div>
                    <div className="text-sm font-bold text-primary tabular-nums">
                      <PrivateValue mask="•••••">
                        {formatCurrency(summary.totalProjectSpend, currency, locale)}
                      </PrivateValue>
                    </div>
                  </div>
                </div>

                <ResponsiveContainer
                  width="100%"
                  height={Math.max(220, activeSpendRanking.length * 40)}
                >
                  <BarChart
                    data={activeSpendRanking}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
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
                      width={138}
                      tick={{ fill: "hsl(var(--foreground))", fontSize: 12 }}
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
                              {formatCurrency(d.total, currency, locale)} ·{" "}
                              <strong>{d.pctShare}%</strong> of total ({d.count} entries)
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
                      {activeSpendRanking.map((d) => (
                        <Cell key={d.id} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Chart 2: Expense Share Donut with Current Total */}
              <div className="lg:col-span-5 rounded-xl border bg-background/60 p-4 md:p-5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="text-sm font-semibold">Expense Share Breakdown</h3>
                    <p className="text-xs text-muted-foreground">
                      Percentage split of {formatCurrency(summary.totalProjectSpend, currency, locale)} spent so far
                    </p>
                  </div>
                </div>

                <CategoryPie
                  data={pieData}
                  currency={currency}
                  locale={locale}
                  centerLabel="Current Total"
                  height={210}
                />

                <div className="mt-3 pt-3 border-t space-y-1.5 max-h-40 overflow-y-auto">
                  {activeSpendRanking.slice(0, 6).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveSheet(r.tabId)}
                      className="w-full flex items-center justify-between text-xs hover:bg-accent/60 rounded-md px-2 py-1 transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ background: r.color }}
                        />
                        <span className="font-medium truncate">{r.name}</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground shrink-0 ml-2">
                        <strong className="text-foreground">
                          <PrivateValue mask="••••">
                            {formatCompact(r.total, currency, locale)}
                          </PrivateValue>
                        </strong>{" "}
                        ({r.pctShare}%)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Clean, Spacious Category Sheets Summary Table */}
          <div className="rounded-xl border overflow-hidden">
            <div className="bg-muted/40 px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">All Category Sheets Summary</h3>
                <p className="text-xs text-muted-foreground">
                  Click any category row to open its dedicated tab · click Target Budget to set a budget
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/25 text-xs text-muted-foreground border-b">
                    <th className="px-4 py-3 text-left font-medium">Category Tab</th>
                    <th className="px-3 py-3 text-center font-medium">Status</th>
                    <th className="px-3 py-3 text-right font-medium">Entries</th>
                    <th className="px-4 py-3 text-right font-medium">Target Budget</th>
                    <th className="px-4 py-3 text-right font-medium">Spent So Far</th>
                    <th className="px-4 py-3 text-right font-medium">Remaining</th>
                    <th className="px-4 py-3 text-left font-medium min-w-[140px]">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  <OverviewDirectoryRow
                    label="Purchase, Loan, Reg, Legal & Valuation"
                    color="#6366f1"
                    icon="landmark"
                    count={acquisitionCount}
                    budget={
                      ACQUISITION_BUCKET_IDS.reduce(
                        (s, id) => s + (settings.bucketBudgets[id] ?? 0),
                        0
                      ) || null
                    }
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

                  {tradeTabs.map((bs) => (
                    <OverviewDirectoryRow
                      key={bs.bucket.id}
                      label={bs.bucket.label}
                      color={bs.bucket.color}
                      icon={bs.bucket.icon}
                      count={bs.count}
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
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-500/5 border-t-2 border-emerald-600/30 font-semibold">
                    <td colSpan={2} className="px-4 py-3.5">
                      Total House Project
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums">
                      {expenseOnlyItems.length}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {editingBudgetKey === "__project__" ? (
                        <div className="flex items-center justify-end gap-1">
                          <Input
                            inputMode="decimal"
                            value={budgetDraft}
                            onChange={(e) => setBudgetDraft(e.target.value)}
                            className="h-8 w-28 text-xs text-right"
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
                            <Check className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudgetKey("__project__");
                            setBudgetDraft(
                              settings.projectBudget ? String(settings.projectBudget) : ""
                            );
                          }}
                          className="hover:underline text-sm"
                        >
                          {settings.projectBudget ? (
                            <PrivateValue mask="••••">
                              {formatCurrency(settings.projectBudget, currency, locale)}
                            </PrivateValue>
                          ) : (
                            <span className="text-xs text-primary font-medium">
                              + Set Overall Budget
                            </span>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-base">
                      <PrivateValue mask="•••••">
                        {formatCurrency(summary.totalProjectSpend, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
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
                    <td className="px-4 py-3.5 tabular-nums text-muted-foreground">100%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: PURCHASE, LOAN, REGISTRATION, LEGAL & VALUATION (CONSOLIDATED)
         ===================================================================== */}
      {activeSheet === "acquisition" && (
        <div className="p-4 md:p-6 space-y-5">
          <div className="rounded-xl border overflow-hidden">
            <div className="bg-indigo-500/5 px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">
                  Purchase, Loan, Registration, Legal &amp; Valuation
                </h3>
                <p className="text-xs text-muted-foreground">
                  Initial Down Payment to Prev Owner · Loan &amp; EMIs · Registration &amp; Stamp Duty · Legal Fees · Valuation
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-muted-foreground mr-2">Combined Total:</span>
                <span className="text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  <PrivateValue mask="•••••">
                    {formatCurrency(acquisitionTotal, currency, locale)}
                  </PrivateValue>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/25 text-xs text-muted-foreground border-b">
                    <th className="px-4 py-2.5 text-left font-medium">Sub-category</th>
                    <th className="px-3 py-2.5 text-right font-medium">Entries</th>
                    <th className="px-4 py-2.5 text-right font-medium">Target Budget</th>
                    <th className="px-4 py-2.5 text-right font-medium">Paid Amount</th>
                    <th className="px-3 py-2.5 text-right font-medium">Share</th>
                    <th className="px-4 py-2.5 text-right font-medium">Filter</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {acquisitionSummaries.map((bs) => {
                    const activeFilter = acqFilterHead === bs.bucket.id;
                    const isEditB = editingBudgetKey === bs.bucket.id;
                    return (
                      <tr
                        key={bs.bucket.id}
                        className={cn(
                          "hover:bg-accent/40 transition-colors",
                          activeFilter && "bg-indigo-500/10"
                        )}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              onDrill({ kind: "bucket", bucketId: bs.bucket.id })
                            }
                            className="flex items-center gap-2.5 hover:text-primary text-left"
                          >
                            <CategoryIcon
                              name={bs.bucket.icon}
                              color={bs.bucket.color}
                              size={16}
                            />
                            <div>
                              <div className="font-medium">{bs.bucket.label}</div>
                              <div className="text-xs text-muted-foreground">
                                {bs.bucket.description}
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{bs.count}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {isEditB ? (
                            <div className="flex items-center justify-end gap-1">
                              <Input
                                inputMode="decimal"
                                value={budgetDraft}
                                onChange={(e) => setBudgetDraft(e.target.value)}
                                className="h-8 w-28 text-xs text-right"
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
                                <Check className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBudgetKey(bs.bucket.id);
                                setBudgetDraft(bs.budget ? String(bs.budget) : "");
                              }}
                              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
                            >
                              {bs.budget ? (
                                <PrivateValue mask="••••">
                                  {formatCurrency(bs.budget, currency, locale)}
                                </PrivateValue>
                              ) : (
                                <span>+ Set budget</span>
                              )}
                              <Pencil className="h-3 w-3 opacity-50" />
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          <PrivateValue mask="••••">
                            {formatCurrency(bs.total, currency, locale)}
                          </PrivateValue>
                        </td>
                        <td className="px-3 py-3 text-right text-muted-foreground tabular-nums">
                          {acquisitionTotal > 0
                            ? `${Math.round((bs.total / acquisitionTotal) * 100)}%`
                            : "0%"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setAcqFilterHead((cur) =>
                                cur === bs.bucket.id ? "all" : bs.bucket.id
                              )
                            }
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-xs border transition-colors",
                              activeFilter
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "hover:bg-accent text-muted-foreground"
                            )}
                          >
                            {activeFilter ? "Filtered" : "Filter"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <QuickAddExpenseBar
            bucketOptions={acquisitionSummaries.map((x) => x.bucket)}
            selectedBucketId={quickHead}
            onSelectBucketId={setQuickHead}
            date={quickDate}
            onChangeDate={setQuickDate}
            note={quickNote}
            onChangeNote={setQuickNote}
            notePlaceholder="e.g. Initial down payment to prev owner / SBI loan EMI / Stamp duty / Advocate fee / Valuation"
            paidBy={quickPaidBy}
            onChangePaidBy={setQuickPaidBy}
            members={members}
            amount={quickAmount}
            onChangeAmount={setQuickAmount}
            busy={addingRow}
            onSubmit={() => handleQuickAddRow(quickHead)}
          />

          <CleanLedgerTable
            items={acquisitionSummaries
              .filter((bs) => acqFilterHead === "all" || bs.bucket.id === acqFilterHead)
              .flatMap((bs) => bs.items)
              .sort((a, b) => a.tx.occurred_on.localeCompare(b.tx.occurred_on))}
            showSubcategoryColumn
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
          TABS 3..N: DEDICATED PER-CATEGORY SHEETS (Carpentry, Tiles, Plumbing, Electrical…)
         ===================================================================== */}
      {activeTradeSummary && (
        <div className="p-4 md:p-6 space-y-5">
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
                {/* Clean Category Header & KPI Cards */}
                <div
                  className="rounded-xl border p-4 space-y-4"
                  style={{
                    background: `linear-gradient(135deg, ${bs.bucket.color}10 0%, transparent 65%)`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <CategoryIcon
                        name={bs.bucket.icon}
                        color={bs.bucket.color}
                        size={20}
                      />
                      <div>
                        <div className="text-base font-bold flex flex-wrap items-center gap-2">
                          {bs.bucket.label}
                          {bs.count === 0 && (
                            <span className="text-[11px] rounded-full border bg-background/80 px-2.5 py-0.5 text-muted-foreground font-normal">
                              Upcoming · Ready to track
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {bs.bucket.description}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={showPlanner ? "default" : "outline"}
                      onClick={() => setShowPlanner((v) => !v)}
                    >
                      <ClipboardList className="h-4 w-4" />
                      Planned Scope Checklist ({planned.length})
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="rounded-xl border bg-card/90 p-3">
                      <div className="text-xs text-muted-foreground">Spent So Far</div>
                      <div className="mt-1 font-bold text-base sm:text-lg tabular-nums">
                        <PrivateValue mask="••••">
                          {formatCurrency(bs.total, currency, locale)}
                        </PrivateValue>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {bs.count} {bs.count === 1 ? "payment" : "payments"} logged
                      </div>
                    </div>

                    <div className="rounded-xl border bg-card/90 p-3">
                      <div className="text-xs text-muted-foreground">Target Budget</div>
                      <div className="mt-1 font-bold text-base tabular-nums">
                        {editingBudgetKey === bId ? (
                          <div className="flex items-center gap-1">
                            <Input
                              inputMode="decimal"
                              value={budgetDraft}
                              onChange={(e) => setBudgetDraft(e.target.value)}
                              className="h-8 text-xs"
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

                    <div className="rounded-xl border bg-card/90 p-3">
                      <div className="text-xs text-muted-foreground">
                        {bs.budget ? "Remaining Budget" : "Planned Upcoming Est."}
                      </div>
                      <div
                        className={cn(
                          "mt-1 font-bold text-base tabular-nums",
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

                    <div className="rounded-xl border bg-card/90 p-3">
                      <div className="text-xs text-muted-foreground">Paid By</div>
                      <div className="mt-1 text-sm font-medium truncate">
                        {byMember.length > 0
                          ? byMember
                              .map(
                                (m) =>
                                  `${m.name}: ${formatCompact(m.tot, currency, locale)}`
                              )
                              .join(" · ")
                          : "No payments yet"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Planned Scope Checklist */}
                {(showPlanner || planned.length > 0) && (
                  <div className="rounded-xl border bg-amber-500/5 border-amber-500/25 p-4 space-y-3">
                    <div>
                      <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-300">
                        Planned Scope &amp; Upcoming Items for {bs.bucket.shortLabel}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Note down upcoming {bs.bucket.shortLabel.toLowerCase()} work, vendor quotes, or materials — then convert any item to a paid expense in one click.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <Input
                        value={planTitle}
                        onChange={(e) => setPlanTitle(e.target.value)}
                        placeholder={`What needs to be covered in ${bs.bucket.shortLabel}? (e.g. Wiring, DB box, Switches…)`}
                        className="h-9 text-sm sm:col-span-6 bg-background"
                        onKeyDown={(e) => e.key === "Enter" && addPlannedItem(bId)}
                      />
                      <Input
                        value={planVendor}
                        onChange={(e) => setPlanVendor(e.target.value)}
                        placeholder="Vendor / Brand (optional)"
                        className="h-9 text-sm sm:col-span-2 bg-background"
                      />
                      <Input
                        inputMode="decimal"
                        value={planEst}
                        onChange={(e) => setPlanEst(e.target.value)}
                        placeholder="Est. Cost (₹)"
                        className="h-9 text-sm sm:col-span-2 bg-background"
                        onKeyDown={(e) => e.key === "Enter" && addPlannedItem(bId)}
                      />
                      <Button
                        type="button"
                        className="h-9 text-xs sm:col-span-2"
                        onClick={() => addPlannedItem(bId)}
                      >
                        <Plus className="h-4 w-4" /> Add Scope
                      </Button>
                    </div>

                    {planned.length > 0 && (
                      <div className="overflow-x-auto rounded-lg border bg-background">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-muted/30 text-xs text-muted-foreground border-b">
                              <th className="px-3 py-2 text-center w-10">Done</th>
                              <th className="px-4 py-2 text-left">Scope / Work to Cover</th>
                              <th className="px-4 py-2 text-left">Vendor</th>
                              <th className="px-4 py-2 text-right">Estimated Cost</th>
                              <th className="px-4 py-2 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {planned.map((p) => (
                              <tr
                                key={p.id}
                                className={cn(p.done && "opacity-55 line-through")}
                              >
                                <td className="px-3 py-2.5 text-center">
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
                                <td className="px-4 py-2.5 font-medium">{p.title}</td>
                                <td className="px-4 py-2.5 text-muted-foreground">
                                  {p.vendor ?? "—"}
                                </td>
                                <td className="px-4 py-2.5 text-right tabular-nums">
                                  {p.estimatedAmount > 0
                                    ? formatCurrency(p.estimatedAmount, currency, locale)
                                    : "—"}
                                </td>
                                <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-3">
                                  {!p.done && (
                                    <button
                                      type="button"
                                      onClick={() => convertPlannedToPaid(bId, p)}
                                      className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-0.5"
                                    >
                                      Log as Paid <ArrowRight className="h-3 w-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => deletePlannedItem(bId, p.id)}
                                    className="text-muted-foreground hover:text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4 inline" />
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

                {/* Roomy Inline Add Expense Bar */}
                <QuickAddExpenseBar
                  fixedBucket={bs.bucket}
                  date={quickDate}
                  onChangeDate={setQuickDate}
                  note={quickNote}
                  onChangeNote={setQuickNote}
                  notePlaceholder={`What ${bs.bucket.shortLabel.toLowerCase()} work or material was covered?`}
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

                {/* Clean Paid Expenses Table */}
                <CleanLedgerTable
                  items={[...bs.items].sort((a, b) =>
                    a.tx.occurred_on.localeCompare(b.tx.occurred_on)
                  )}
                  emptyMessage={`No paid expenses logged in ${bs.bucket.label} yet. Add an expense above or use Planned Scope Checklist to note upcoming ${bs.bucket.shortLabel.toLowerCase()} items.`}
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
          TAB N-1: PARENTS & COUPLE FUNDING SPLIT
         ===================================================================== */}
      {activeSheet === "funding" && (
        <div className="p-4 md:p-6 space-y-5">
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/30 text-xs text-muted-foreground border-b">
                  <th className="px-4 py-3 text-left font-medium">Person (Tap to inspect)</th>
                  <th className="px-4 py-3 text-left font-medium">Role / Source</th>
                  <th className="px-3 py-3 text-right font-medium">Entries</th>
                  <th className="px-4 py-3 text-right font-medium">Contributed Amount</th>
                  <th className="px-4 py-3 text-right font-medium">Used in Home Expenses</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {summary.memberBreakdown.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onDrill({ kind: "couple", memberId: m.id })}
                    className="hover:bg-accent/50 cursor-pointer"
                  >
                    <td className="px-4 py-3.5 font-semibold flex items-center gap-2">
                      {m.name}
                      <Eye className="h-3.5 w-3.5 text-muted-foreground ml-auto" />
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground">
                      Couple Own-Pocket Contribution
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums">{m.count}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                      <PrivateValue mask="••••">
                        {formatCurrency(m.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-4 py-3.5 text-right text-muted-foreground tabular-nums">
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
                    <td className="px-4 py-3.5 font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                      {fc.label}
                      <Eye className="h-3.5 w-3.5 opacity-70 ml-auto" />
                    </td>
                    <td className="px-4 py-3.5 text-emerald-700/80 dark:text-emerald-400/80">
                      Parents&apos; Contribution (Salary / Income)
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums">{fc.count}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      <PrivateValue mask="••••">
                        {formatCurrency(fc.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-4 py-3.5 text-right text-muted-foreground tabular-nums">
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
          TAB N: ALL EXPENSES LEDGER
         ===================================================================== */}
      {activeSheet === "master" && (
        <div className="p-4 md:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search across all categories, notes, rooms, or dates…"
                className="pl-9 h-9 text-sm"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              onClick={() =>
                setLedgerSort((cur) =>
                  cur === "date-desc"
                    ? "date-asc"
                    : cur === "date-asc"
                    ? "amt-desc"
                    : "date-desc"
                )
              }
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              {ledgerSort === "date-desc"
                ? "Newest First"
                : ledgerSort === "date-asc"
                ? "Oldest First (Running Total)"
                : "Highest Amount"}
            </Button>
          </div>

          <CleanLedgerTable
            items={masterRows}
            showSubcategoryColumn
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
    </div>
  );
}

/* ---------- Clean Reusable Subcomponents ---------- */

function SheetPillTab({
  active,
  onClick,
  color,
  icon,
  label,
  amountText,
  isZero,
}: {
  active: boolean;
  onClick: () => void;
  color: string;
  icon?: React.ReactNode;
  label: string;
  amountText?: string;
  isZero?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border whitespace-nowrap transition-all shrink-0",
        active
          ? "bg-background border-primary/50 text-foreground font-semibold shadow-sm"
          : "border-transparent hover:bg-background/70 text-muted-foreground hover:text-foreground"
      )}
    >
      {icon ?? (
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ background: color }}
        />
      )}
      <span>{label}</span>
      {amountText !== undefined && (
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
            active
              ? "bg-primary/15 text-primary font-semibold"
              : isZero
              ? "bg-muted text-muted-foreground/55"
              : "bg-muted text-muted-foreground"
          )}
        >
          {amountText}
        </span>
      )}
    </button>
  );
}

function CleanKpiCard({
  label,
  value,
  sub,
  currency,
  locale,
  accent,
  onClick,
}: {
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
        "text-left rounded-xl border border-l-4 bg-background/80 hover:bg-accent/40 p-3.5 transition-colors",
        borderCls
      )}
    >
      <div className="text-xs font-medium text-muted-foreground truncate">
        {label}
      </div>
      <div className="text-lg sm:text-xl font-bold tabular-nums mt-1 truncate">
        <PrivateValue mask="•••••">
          {formatCurrency(value, currency, locale)}
        </PrivateValue>
      </div>
      <div className="text-[11px] text-muted-foreground truncate mt-0.5">
        {sub}
      </div>
    </button>
  );
}

function OverviewDirectoryRow({
  label,
  color,
  icon,
  count,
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
  label: string;
  color: string;
  icon: string;
  count: number;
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
    <tr className="hover:bg-accent/40 transition-colors">
      <td className="px-4 py-3">
        <button
          type="button"
          onClick={onOpenSheet}
          className="w-full text-left flex items-center gap-2.5 font-medium hover:text-primary transition-colors group"
        >
          <CategoryIcon name={icon} color={color} size={16} />
          <span className="truncate">{label}</span>
          <span className="ml-auto text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            Open →
          </span>
        </button>
      </td>
      <td className="px-3 py-3 text-center whitespace-nowrap">
        <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", status.cls)}>
          {status.text}
        </span>
      </td>
      <td
        onClick={onOpenSheet}
        className="px-3 py-3 text-right tabular-nums cursor-pointer text-muted-foreground"
      >
        {count}
      </td>
      <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
        {isEditingBudget ? (
          <div className="flex items-center justify-end gap-1">
            <Input
              inputMode="decimal"
              value={budgetDraft ?? ""}
              onChange={(e) => onChangeBudgetDraft?.(e.target.value)}
              className="h-8 w-28 text-xs text-right"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") onSaveBudget?.();
                if (e.key === "Escape") onCancelBudget?.();
              }}
            />
            <button type="button" onClick={onSaveBudget} className="text-emerald-600">
              <Check className="h-4 w-4" />
            </button>
            <button type="button" onClick={onCancelBudget} className="text-muted-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : onStartEditBudget ? (
          <button
            type="button"
            onClick={onStartEditBudget}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
          >
            {budget ? (
              <PrivateValue mask="••••">
                {formatCurrency(budget, currency, locale)}
              </PrivateValue>
            ) : (
              <span className="opacity-70">+ Set budget</span>
            )}
            <Pencil className="h-3 w-3 opacity-45" />
          </button>
        ) : budget ? (
          <PrivateValue mask="••••">
            {formatCurrency(budget, currency, locale)}
          </PrivateValue>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td
        onClick={onOpenSheet}
        className="px-4 py-3 text-right font-semibold tabular-nums cursor-pointer whitespace-nowrap"
      >
        <PrivateValue mask="••••">
          {formatCurrency(actual, currency, locale)}
        </PrivateValue>
      </td>
      <td
        className={cn(
          "px-4 py-3 text-right tabular-nums whitespace-nowrap font-medium",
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
      <td onClick={onOpenSheet} className="px-4 py-3 cursor-pointer">
        <div className="flex items-center gap-2.5">
          <div className="h-2 flex-1 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, pctOfProject)}%`, background: color }}
            />
          </div>
          <span className="tabular-nums text-xs text-muted-foreground w-9 text-right">
            {pctOfProject}%
          </span>
        </div>
      </td>
    </tr>
  );
}

function QuickAddExpenseBar({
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
    <div className="rounded-xl border border-emerald-600/30 bg-emerald-500/[0.04] p-3.5 space-y-2.5">
      <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
        <Plus className="h-4 w-4" />
        {fixedBucket
          ? `Add Paid Expense to ${fixedBucket.shortLabel}`
          : "Add Paid Expense to Purchase, Loan & Legal"}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
        {bucketOptions && onSelectBucketId && (
          <select
            value={selectedBucketId}
            onChange={(e) => onSelectBucketId(e.target.value)}
            className="lg:col-span-2 h-9 rounded-md border bg-background px-2.5 text-sm"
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
          className="lg:col-span-2 h-9 text-sm bg-background"
        />

        <Input
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder={notePlaceholder}
          className={cn(
            "sm:col-span-2 h-9 text-sm bg-background",
            bucketOptions ? "lg:col-span-3" : onChangeRoom ? "lg:col-span-3" : "lg:col-span-5"
          )}
          onKeyDown={(e) => e.key === "Enter" && onSubmit()}
        />

        {onChangeRoom && (
          <select
            value={room ?? ""}
            onChange={(e) => onChangeRoom(e.target.value)}
            className="lg:col-span-2 h-9 rounded-md border bg-background px-2.5 text-sm"
          >
            <option value="">Room (optional)</option>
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
          className="lg:col-span-2 h-9 rounded-md border bg-background px-2.5 text-sm"
        >
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              Paid by: {m.display_name ?? m.email?.split("@")[0] ?? "Member"}
            </option>
          ))}
        </select>

        <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(e) => onChangeAmount(e.target.value)}
            placeholder="Amount (₹)"
            className="h-9 text-sm tabular-nums bg-background flex-1"
            onKeyDown={(e) => e.key === "Enter" && onSubmit()}
          />
          <Button
            type="button"
            disabled={busy}
            onClick={onSubmit}
            className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
          >
            {busy ? "Saving…" : "Add"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CleanLedgerTable({
  items,
  showSubcategoryColumn = false,
  emptyMessage = "No expenses recorded in this category yet.",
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
  showSubcategoryColumn?: boolean;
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
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/35 border-b">
            <tr className="text-xs text-muted-foreground">
              <th className="px-3 py-3 text-center font-medium w-10">#</th>
              <th className="px-3.5 py-3 text-left font-medium whitespace-nowrap">Date</th>
              {showSubcategoryColumn && (
                <th className="px-3.5 py-3 text-left font-medium whitespace-nowrap">
                  Sub-category
                </th>
              )}
              <th className="px-4 py-3 text-left font-medium min-w-[240px]">
                What Was Covered (Description)
              </th>
              <th className="px-3.5 py-3 text-left font-medium whitespace-nowrap">
                Paid By
              </th>
              <th className="px-4 py-3 text-right font-medium whitespace-nowrap">
                Amount
              </th>
              <th className="px-4 py-3 text-right font-medium whitespace-nowrap">
                Running Total
              </th>
              <th className="px-3.5 py-3 text-right font-medium whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={showSubcategoryColumn ? 8 : 7}
                  className="px-6 py-12 text-center text-muted-foreground text-sm"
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
                const cleanNote = stripNoteBracketTag(item.tx.note, allBuckets);

                if (isEditing) {
                  return (
                    <tr key={item.tx.id} className="bg-primary/5">
                      <td className="px-3 py-2.5 text-center text-muted-foreground tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="h-8 text-xs w-[135px]"
                        />
                      </td>
                      {showSubcategoryColumn && (
                        <td className="px-3 py-2.5">
                          <select
                            value={editBucketId}
                            onChange={(e) => setEditBucketId(e.target.value)}
                            className="h-8 rounded-md border bg-background px-2 text-xs"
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
                      <td className="px-3 py-2.5">
                        <Input
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="h-8 text-sm"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onSaveEdit(item);
                            if (e.key === "Escape") onCancelEdit();
                          }}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={editPaidBy}
                          onChange={(e) => setEditPaidBy(e.target.value)}
                          className="h-8 rounded-md border bg-background px-2 text-xs"
                        >
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.display_name ?? m.email?.split("@")[0] ?? "Member"}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          inputMode="decimal"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          className="h-8 text-sm tabular-nums text-right w-32 ml-auto"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") onSaveEdit(item);
                            if (e.key === "Escape") onCancelEdit();
                          }}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-muted-foreground">
                        —
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 px-2.5 text-xs"
                          disabled={savingEdit}
                          onClick={() => onSaveEdit(item)}
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs"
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
                    className="hover:bg-accent/40 transition-colors"
                  >
                    <td className="px-3 py-3 text-center text-muted-foreground text-xs tabular-nums">
                      {idx + 1}
                    </td>
                    <td
                      onClick={() => onSelectTransaction(item.tx)}
                      className="px-3.5 py-3 text-muted-foreground whitespace-nowrap cursor-pointer tabular-nums"
                    >
                      {item.tx.occurred_on}
                    </td>
                    {showSubcategoryColumn && (
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium border text-xs"
                          style={{
                            background: `${item.bucket.color}12`,
                            color: item.bucket.color,
                            borderColor: `${item.bucket.color}35`,
                          }}
                        >
                          {item.bucket.shortLabel}
                        </span>
                      </td>
                    )}
                    <td
                      onClick={() => onSelectTransaction(item.tx)}
                      className="px-4 py-3 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "font-medium",
                            !cleanNote && "italic text-muted-foreground font-normal"
                          )}
                        >
                          {cleanNote || item.bucket.shortLabel}
                        </span>
                        {item.room && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                            {item.room.label}
                          </span>
                        )}
                        {item.tx.receipt_url && (
                          <Paperclip className="h-3.5 w-3.5 text-primary shrink-0" />
                        )}
                        {item.usedParentFund && (
                          <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[11px] font-medium">
                            Used {item.usedParentFund}&apos;s funds
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-muted-foreground whitespace-nowrap">
                      {payer?.display_name ?? payer?.email?.split("@")[0] ?? "—"}
                    </td>
                    <td
                      onClick={() => onSelectTransaction(item.tx)}
                      className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap cursor-pointer"
                    >
                      <PrivateValue mask="••••">
                        {formatCurrency(amt, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground tabular-nums whitespace-nowrap text-xs">
                      <PrivateValue mask="•••••">
                        {formatCurrency(running, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartEdit(item)}
                          className="rounded-md border px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-background transition-colors"
                        >
                          Edit
                        </button>
                        <select
                          value={item.bucket.id}
                          onChange={(e) => onMoveBucket(item, e.target.value)}
                          aria-label="Move to category"
                          className="h-7 rounded-md border bg-background px-1.5 text-xs text-muted-foreground hover:text-foreground max-w-[110px]"
                        >
                          {allBuckets
                            .filter((b) => b.id !== "parents")
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                Move: {b.shortLabel}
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
              <tr className="bg-emerald-500/5 border-t-2 border-emerald-600/30 font-semibold">
                <td
                  colSpan={showSubcategoryColumn ? 5 : 4}
                  className="px-4 py-3.5"
                >
                  Category Total ({items.length} {items.length === 1 ? "entry" : "entries"})
                </td>
                <td className="px-4 py-3.5 text-right whitespace-nowrap text-base tabular-nums">
                  <PrivateValue mask="•••••">
                    {formatCurrency(sheetTotal, currency, locale)}
                  </PrivateValue>
                </td>
                <td colSpan={2} className="px-4 py-3.5" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
