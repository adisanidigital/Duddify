"use client";

import * as React from "react";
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
import {
  PHASE_META,
  useHomeTrackerSettings,
  type ClassifiedHomeTx,
  type HomeAnalyticsSummary,
} from "@/lib/home-tracker";
import type { DrilldownTarget } from "@/components/home-bucket-detail-dialog";
import type { Profile, Transaction } from "@/lib/types";
import { cn, formatCompact, formatCurrency } from "@/lib/utils";
import {
  ArrowUpDown,
  BarChart3,
  CalendarRange,
  Check,
  Eye,
  FileSpreadsheet,
  Grid3X3,
  Paperclip,
  Pencil,
  Search,
  Table2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

type WorkbookTab = "dashboard" | "pivot" | "matrix" | "split" | "ledger";

const TABS: { id: WorkbookTab; label: string; icon: React.ReactNode }[] = [
  { id: "dashboard", label: "1. Dashboard & Charts", icon: <BarChart3 className="h-3.5 w-3.5" /> },
  { id: "pivot", label: "2. Category Summary", icon: <Table2 className="h-3.5 w-3.5" /> },
  { id: "matrix", label: "3. Monthly Matrix", icon: <CalendarRange className="h-3.5 w-3.5" /> },
  { id: "split", label: "4. Couple & Parents", icon: <Users className="h-3.5 w-3.5" /> },
  { id: "ledger", label: "5. Master Sheet", icon: <Grid3X3 className="h-3.5 w-3.5" /> },
];

export function HomeExcelWorkbook({
  summary,
  members,
  currency = "INR",
  locale = "en-IN",
  onDrill,
  onSelectTransaction,
  onReassignItem,
  onDownloadXlsx,
}: {
  summary: HomeAnalyticsSummary;
  members: Profile[];
  currency?: string;
  locale?: string;
  onDrill: (target: DrilldownTarget) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onReassignItem: (item: ClassifiedHomeTx) => void;
  onDownloadXlsx: () => void;
}) {
  const [tab, setTab] = React.useState<WorkbookTab>("dashboard");
  const [editingBudgetId, setEditingBudgetId] = React.useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = React.useState("");
  const [ledgerSearch, setLedgerSearch] = React.useState("");
  const [ledgerSort, setLedgerSort] = React.useState<"date-asc" | "date-desc" | "amt-desc">(
    "date-asc"
  );

  const { settings, updateSettings } = useHomeTrackerSettings();

  const memberById = React.useMemo(
    () => new Map(members.map((m) => [m.id, m] as const)),
    [members]
  );

  const activeBuckets = React.useMemo(
    () =>
      summary.bucketSummaries.filter(
        (b) => b.bucket.id !== "parents" && (b.count > 0 || b.budget)
      ),
    [summary.bucketSummaries]
  );

  const pieData = React.useMemo(
    () =>
      summary.bucketSummaries
        .filter((b) => b.total > 0 && b.bucket.phase !== "contribution")
        .map((b) => ({
          name: b.bucket.shortLabel,
          value: b.total,
          color: b.bucket.color,
        })),
    [summary.bucketSummaries]
  );

  const barData = React.useMemo(
    () =>
      activeBuckets.map((bs) => ({
        id: bs.bucket.id,
        name: bs.bucket.shortLabel,
        total: bs.total,
        count: bs.count,
        color: bs.bucket.color,
      })),
    [activeBuckets]
  );

  const saveInlineBucketBudget = (bucketId: string) => {
    const cleaned = budgetDraft.replace(/[^\d.]/g, "");
    const num = cleaned ? parseFloat(cleaned) : 0;
    updateSettings((prev) => {
      const next = { ...prev.bucketBudgets };
      if (num > 0) next[bucketId] = num;
      else delete next[bucketId];
      return { ...prev, bucketBudgets: next };
    });
    setEditingBudgetId(null);
    toast.success(num > 0 ? "Category budget saved" : "Category budget cleared");
  };

  // Chronological ledger with running total (authentic Excel ledger behavior)
  const masterRows = React.useMemo(() => {
    const asc = [...summary.items].sort((a, b) =>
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
  }, [summary.items, ledgerSearch, ledgerSort, memberById]);

  const avgEntry = summary.items.length
    ? summary.grossDocumentedTotal / summary.items.length
    : 0;

  return (
    <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
      {/* Top Excel Ribbon Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b bg-emerald-950/5 dark:bg-emerald-950/25">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white grid place-items-center shadow-sm shrink-0">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight flex items-center gap-2">
              Living Home Expense Workbook
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-[10px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground">
              Updates automatically for everyone in your household · tap any category row to see its exact entries
            </div>
          </div>
        </div>

        <Button
          size="sm"
          onClick={onDownloadXlsx}
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <FileSpreadsheet className="h-4 w-4" /> Download .xlsx (5 Sheets)
        </Button>
      </div>

      {/* Sheet Tabs Bar */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-3 pt-2 border-b bg-muted/40">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-t-lg border-t border-x whitespace-nowrap transition-colors -mb-px",
                active
                  ? "bg-card border-border text-foreground font-semibold shadow-sm"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-background/50"
              )}
            >
              {t.icon}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Sheet 1: Executive Dashboard & Charts */}
      {tab === "dashboard" && (
        <div className="p-4 space-y-5">
          {/* Executive Key Figures Spreadsheet Table */}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-muted/70 text-left text-[11px] uppercase tracking-wider text-muted-foreground border-b">
                  <th className="px-3 py-2 font-semibold border-r">Head of Account</th>
                  <th className="px-3 py-2 font-semibold text-right border-r">Amount</th>
                  <th className="px-3 py-2 font-semibold text-right border-r">% Share</th>
                  <th className="px-3 py-2 font-semibold">Details / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                <ExecRow
                  title="Total Home Project Outlay"
                  amount={summary.totalProjectSpend}
                  pctVal={100}
                  note={`${summary.items.length} total documented transactions`}
                  currency={currency}
                  locale={locale}
                  bold
                />
                <ExecRow
                  title="Couple's Net Contribution"
                  amount={summary.coupleNetOutOfPocket}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round(
                          (summary.coupleNetOutOfPocket / summary.totalProjectSpend) * 100
                        )
                      : 0
                  }
                  note={`${summary.memberBreakdown
                    .filter((m) => m.total > 0)
                    .map((m) => m.name)
                    .join(" & ") || "Couple"} · tap to see exact transactions`}
                  currency={currency}
                  locale={locale}
                  accent="primary"
                  onClick={() => onDrill({ kind: "couple" })}
                />
                <ExecRow
                  title="Parents' Contributions (Salary / Income)"
                  amount={summary.parentsContributionTotal}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round(
                          (summary.parentsContributionTotal / summary.totalProjectSpend) * 100
                        )
                      : 0
                  }
                  note={
                    summary.familyContributors.length > 0
                      ? `${summary.familyContributors
                          .map((c) => `${c.label} (${c.count})`)
                          .join(" · ")} · Used in expenses: ${formatCurrency(
                          summary.parentsUsedInExpensesTotal,
                          currency,
                          locale
                        )}`
                      : "Tap to see contributed vs used"
                  }
                  currency={currency}
                  locale={locale}
                  accent="emerald"
                  onClick={() => onDrill({ kind: "parents" })}
                />
                <ExecRow
                  title="Down Payment & Purchase"
                  amount={summary.downpaymentTotal}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round(
                          (summary.downpaymentTotal / summary.totalProjectSpend) * 100
                        )
                      : 0
                  }
                  note="House down payment & purchase · tap to inspect"
                  currency={currency}
                  locale={locale}
                  onClick={() => onDrill({ kind: "bucket", bucketId: "downpayment" })}
                />
                <ExecRow
                  title="Loan & EMI Paid"
                  amount={summary.loanTotal}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round((summary.loanTotal / summary.totalProjectSpend) * 100)
                      : 0
                  }
                  note="Includes loan downpayment & EMIs · tap to inspect"
                  currency={currency}
                  locale={locale}
                  onClick={() => onDrill({ kind: "bucket", bucketId: "loan" })}
                />
                <ExecRow
                  title="Registration & Stamp Duty"
                  amount={summary.registrationTotal}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round(
                          (summary.registrationTotal / summary.totalProjectSpend) * 100
                        )
                      : 0
                  }
                  note="Separated category · tap to inspect"
                  currency={currency}
                  locale={locale}
                  onClick={() => onDrill({ kind: "bucket", bucketId: "registration" })}
                />
                <ExecRow
                  title="Legal & Advocate Fees"
                  amount={summary.legalTotal}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round((summary.legalTotal / summary.totalProjectSpend) * 100)
                      : 0
                  }
                  note="Separated category · tap to inspect"
                  currency={currency}
                  locale={locale}
                  onClick={() => onDrill({ kind: "bucket", bucketId: "legal" })}
                />
                <ExecRow
                  title="Renovation, Interiors & Setup"
                  amount={summary.renovationPhaseTotal}
                  pctVal={
                    summary.totalProjectSpend
                      ? Math.round(
                          (summary.renovationPhaseTotal / summary.totalProjectSpend) * 100
                        )
                      : 0
                  }
                  note="Tiles, plumbing, carpentry, water, electrical, paint · tap to inspect"
                  currency={currency}
                  locale={locale}
                  onClick={() => onDrill({ kind: "renovation" })}
                />
              </tbody>
            </table>
          </div>

          {/* 4 Embedded Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border p-3.5 bg-background/50">
              <div className="text-xs font-semibold mb-0.5">
                Category Cost Ranking (Tap any bar to view transactions)
              </div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Every active Home category sorted from highest to lowest
              </div>
              {barData.length === 0 ? (
                <div className="h-[240px] grid place-items-center text-xs text-muted-foreground">
                  No data in selected range
                </div>
              ) : (
                <ResponsiveContainer
                  width="100%"
                  height={Math.max(240, barData.length * 32)}
                >
                  <BarChart
                    data={barData}
                    layout="vertical"
                    margin={{ top: 4, right: 18, left: 8, bottom: 4 }}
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
                      width={118}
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
                              {formatCurrency(d.total, currency, locale)} ({d.count}{" "}
                              {d.count === 1 ? "entry" : "entries"})
                            </div>
                            <div className="text-[10px] text-primary mt-0.5">
                              Click bar to inspect transactions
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
                        const id = payload?.id ?? payload?.payload?.id;
                        if (id) onDrill({ kind: "bucket", bucketId: id });
                      }}
                    >
                      {barData.map((d) => (
                        <Cell key={d.id} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="rounded-xl border p-3.5 bg-background/50">
              <div className="text-xs font-semibold mb-0.5">Share by Category</div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Proportional distribution across purchase &amp; renovation categories
              </div>
              <CategoryPie
                data={pieData}
                currency={currency}
                locale={locale}
                centerLabel="Project Spend"
                height={240}
              />
            </div>

            <div className="rounded-xl border p-3.5 bg-background/50">
              <div className="text-xs font-semibold mb-0.5">Monthly Cashflow by Category</div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Stacked monthly spend across Home workstreams
              </div>
              <MonthBars
                data={summary.monthlySeries.rows}
                series={summary.monthlySeries.series}
                currency={currency}
                locale={locale}
                stacked
                height={230}
              />
            </div>

            <div className="rounded-xl border p-3.5 bg-background/50">
              <div className="text-xs font-semibold mb-0.5">
                Cumulative House Investment Curve
              </div>
              <div className="text-[11px] text-muted-foreground mb-3">
                Running cumulative total spent on your house over time
              </div>
              <TrendArea
                data={summary.monthlySeries.cumulative}
                dataKey="cumulative"
                name="Cumulative Spend"
                currency={currency}
                locale={locale}
                height={230}
              />
            </div>
          </div>
        </div>
      )}

      {/* Sheet 2: Category Summary (Pivot Table with Inline Budget Editing) */}
      {tab === "pivot" && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-muted/70 text-[11px] uppercase tracking-wider text-muted-foreground border-b">
                <th className="px-2.5 py-2.5 text-center border-r w-10">#</th>
                <th className="px-3 py-2.5 text-left border-r">Phase</th>
                <th className="px-3 py-2.5 text-left border-r">Category (Tap to view items)</th>
                <th className="px-2.5 py-2.5 text-right border-r">Entries</th>
                <th className="px-3 py-2.5 text-right border-r">Total Amount</th>
                <th className="px-3 py-2.5 text-left border-r min-w-[120px]">% Share</th>
                <th className="px-3 py-2.5 text-right border-r">Target Budget</th>
                <th className="px-3 py-2.5 text-right border-r">Variance</th>
                <th className="px-3 py-2.5 text-right">Avg / Entry</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {summary.bucketSummaries
                .filter((bs) => bs.bucket.id !== "parents")
                .map((bs, idx) => {
                const isEditing = editingBudgetId === bs.bucket.id;
                const variance = bs.budget ? bs.budget - bs.total : null;
                const avg = bs.count ? bs.total / bs.count : 0;
                return (
                  <tr
                    key={bs.bucket.id}
                    className={cn(
                      "hover:bg-accent/50 transition-colors",
                      bs.count === 0 && !bs.budget && "opacity-55"
                    )}
                  >
                    <td className="px-2.5 py-2 text-center font-mono text-xs text-muted-foreground border-r tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground border-r whitespace-nowrap">
                      {PHASE_META[bs.bucket.phase].shortLabel}
                    </td>
                    <td className="px-3 py-2 border-r">
                      <button
                        type="button"
                        onClick={() => onDrill({ kind: "bucket", bucketId: bs.bucket.id })}
                        className="w-full text-left flex items-center gap-2 font-medium hover:text-primary transition-colors group"
                      >
                        <CategoryIcon
                          name={bs.bucket.icon}
                          color={bs.bucket.color}
                          size={14}
                        />
                        <span className="truncate">{bs.bucket.label}</span>
                        <Eye className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ml-auto" />
                      </button>
                    </td>
                    <td
                      onClick={() => onDrill({ kind: "bucket", bucketId: bs.bucket.id })}
                      className="px-2.5 py-2 text-right tabular-nums border-r cursor-pointer"
                    >
                      {bs.count}
                    </td>
                    <td
                      onClick={() => onDrill({ kind: "bucket", bucketId: bs.bucket.id })}
                      className="px-3 py-2 text-right font-semibold tabular-nums border-r cursor-pointer whitespace-nowrap"
                    >
                      <PrivateValue mask="••••">
                        {formatCurrency(bs.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td
                      onClick={() => onDrill({ kind: "bucket", bucketId: bs.bucket.id })}
                      className="px-3 py-2 border-r cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, bs.pctOfProject)}%`,
                              background: bs.bucket.color,
                            }}
                          />
                        </div>
                        <span className="text-xs tabular-nums text-muted-foreground w-9 text-right">
                          {bs.pctOfProject}%
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right border-r whitespace-nowrap">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-1">
                          <Input
                            inputMode="decimal"
                            value={budgetDraft}
                            onChange={(e) => setBudgetDraft(e.target.value)}
                            className="h-7 w-24 text-xs text-right px-1.5"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveInlineBucketBudget(bs.bucket.id);
                              if (e.key === "Escape") setEditingBudgetId(null);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => saveInlineBucketBudget(bs.bucket.id)}
                            className="text-emerald-600 p-0.5"
                            aria-label="Save budget"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingBudgetId(null)}
                            className="text-muted-foreground p-0.5"
                            aria-label="Cancel"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBudgetId(bs.bucket.id);
                            setBudgetDraft(bs.budget ? String(bs.budget) : "");
                          }}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground tabular-nums"
                          title="Click cell to set target budget"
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
                    <td
                      className={cn(
                        "px-3 py-2 text-right tabular-nums border-r whitespace-nowrap font-medium",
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
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                      {bs.count > 0 ? (
                        <PrivateValue mask="••••">
                          {formatCurrency(avg, currency, locale)}
                        </PrivateValue>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-emerald-950/10 dark:bg-emerald-950/30 border-t-2 border-emerald-600/40 font-semibold">
                <td colSpan={3} className="px-3 py-2.5 border-r">
                  GRAND TOTAL (DOCUMENTED)
                </td>
                <td className="px-2.5 py-2.5 text-right tabular-nums border-r">
                  {summary.items.length}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums border-r">
                  <PrivateValue mask="•••••">
                    {formatCurrency(summary.grossDocumentedTotal, currency, locale)}
                  </PrivateValue>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums border-r">100%</td>
                <td className="px-3 py-2.5 text-right tabular-nums border-r">
                  {settings.projectBudget ? (
                    <PrivateValue mask="••••">
                      {formatCurrency(settings.projectBudget, currency, locale)}
                    </PrivateValue>
                  ) : (
                    "—"
                  )}
                </td>
                <td colSpan={2} className="px-3 py-2.5 text-right text-xs text-muted-foreground">
                  Tap any row to inspect entries
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Sheet 3: Monthly Matrix (Category × Month Cross-Tab) */}
      {tab === "matrix" && (
        <div className="overflow-x-auto">
          {summary.monthlyMatrix.months.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No transactions in this date range yet.
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-muted/70 text-[11px] uppercase tracking-wider text-muted-foreground border-b">
                  <th className="sticky left-0 z-10 bg-muted px-3 py-2.5 text-left border-r min-w-[180px]">
                    Category
                  </th>
                  {summary.monthlyMatrix.months.map((m) => (
                    <th
                      key={m.key}
                      className="px-2.5 py-2.5 text-right border-r whitespace-nowrap"
                    >
                      {m.label}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-right border-r whitespace-nowrap">
                    Row Total
                  </th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">%</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {summary.monthlyMatrix.rows.map((mr) => {
                  const maxCell = Math.max(
                    1,
                    ...Object.values(mr.byMonth)
                  );
                  return (
                    <tr
                      key={mr.bucket.id}
                      onClick={() => onDrill({ kind: "bucket", bucketId: mr.bucket.id })}
                      className="hover:bg-accent/50 cursor-pointer transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-card px-3 py-2 font-medium border-r whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ background: mr.bucket.color }}
                          />
                          <span>{mr.bucket.shortLabel}</span>
                        </div>
                      </td>
                      {summary.monthlyMatrix.months.map((m) => {
                        const v = mr.byMonth[m.key] ?? 0;
                        const intensity = v > 0 ? 0.06 + (v / maxCell) * 0.18 : 0;
                        return (
                          <td
                            key={m.key}
                            className="px-2.5 py-2 text-right tabular-nums border-r whitespace-nowrap"
                            style={
                              v > 0
                                ? { backgroundColor: `rgba(16, 185, 129, ${intensity})` }
                                : undefined
                            }
                          >
                            {v > 0 ? (
                              <PrivateValue mask="•••">
                                {formatCompact(v, currency, locale)}
                              </PrivateValue>
                            ) : (
                              <span className="text-muted-foreground/40">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-semibold tabular-nums border-r whitespace-nowrap">
                        <PrivateValue mask="••••">
                          {formatCurrency(mr.total, currency, locale)}
                        </PrivateValue>
                      </td>
                      <td className="px-2.5 py-2 text-right tabular-nums text-muted-foreground">
                        {mr.pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-emerald-950/10 dark:bg-emerald-950/30 border-t-2 border-emerald-600/40 font-semibold">
                  <td className="sticky left-0 z-10 bg-card px-3 py-2.5 border-r">
                    MONTHLY TOTAL
                  </td>
                  {summary.monthlyMatrix.months.map((m) => (
                    <td
                      key={m.key}
                      className="px-2.5 py-2.5 text-right tabular-nums border-r whitespace-nowrap"
                    >
                      <PrivateValue mask="•••">
                        {formatCompact(m.total, currency, locale)}
                      </PrivateValue>
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-right tabular-nums border-r whitespace-nowrap">
                    <PrivateValue mask="•••••">
                      {formatCurrency(summary.grossDocumentedTotal, currency, locale)}
                    </PrivateValue>
                  </td>
                  <td className="px-2.5 py-2.5 text-right tabular-nums">100%</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      )}

      {/* Sheet 4: Couple vs Parents' Contribution Split */}
      {tab === "split" && (
        <div className="p-4 space-y-5">
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-muted/70 text-[11px] uppercase tracking-wider text-muted-foreground border-b">
                  <th className="px-3 py-2 text-left border-r">Contributor (Tap to inspect)</th>
                  <th className="px-3 py-2 text-left border-r">Source / Type</th>
                  <th className="px-3 py-2 text-right border-r">Entries</th>
                  <th className="px-3 py-2 text-right border-r">Contributed</th>
                  <th className="px-3 py-2 text-right">Used in Expenses</th>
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
                      Couple Own Contribution (Home Expenses)
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums border-r">
                      {m.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums border-r">
                      <PrivateValue mask="••••">
                        {formatCurrency(m.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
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
                    <td className="px-3 py-2.5 text-right tabular-nums border-r">
                      {fc.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 border-r">
                      <PrivateValue mask="••••">
                        {formatCurrency(fc.total, currency, locale)}
                      </PrivateValue>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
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

          {/* Exact Itemised Parents' Contribution Rows (Salary / Income) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Contributed by Parents — Salary / Income Entries (
                {summary.parentContributionItems.length})
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => onDrill({ kind: "parents" })}
              >
                Open full modal
              </Button>
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-muted/70 text-[11px] uppercase tracking-wider text-muted-foreground border-b text-left">
                    <th className="px-3 py-2 border-r">Date</th>
                    <th className="px-3 py-2 border-r">Contributor</th>
                    <th className="px-3 py-2 border-r">Category</th>
                    <th className="px-3 py-2 border-r">Transaction Note</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.parentContributionItems.map((pi) => (
                    <tr
                      key={pi.tx.id}
                      onClick={() => onSelectTransaction(pi.tx)}
                      className="hover:bg-accent/50 cursor-pointer"
                    >
                      <td className="px-3 py-2 border-r whitespace-nowrap">
                        {pi.tx.occurred_on}
                      </td>
                      <td className="px-3 py-2 font-medium text-emerald-700 dark:text-emerald-400 border-r">
                        {pi.familyContributor ?? "Parents"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground border-r">
                        {pi.category?.name ?? "Salary"}
                      </td>
                      <td className="px-3 py-2 border-r">{pi.tx.note || "—"}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        <PrivateValue mask="••••">
                          {formatCurrency(Number(pi.tx.amount), currency, locale)}
                        </PrivateValue>
                      </td>
                    </tr>
                  ))}
                  {summary.parentContributionItems.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-muted-foreground text-xs"
                      >
                        No Salary / Income entries matched Appayya, Maava, or Ajji in this range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Exact Home Expense Rows Where Parents' Money Was Used */}
          {summary.parentUsedExpenseItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Where Parents&apos; Money Was Used — Home Expense Entries (
                {summary.parentUsedExpenseItems.length})
              </div>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/70 text-[11px] uppercase tracking-wider text-muted-foreground border-b text-left">
                      <th className="px-3 py-2 border-r">Date</th>
                      <th className="px-3 py-2 border-r">Used Funds From</th>
                      <th className="px-3 py-2 border-r">Spent On Category</th>
                      <th className="px-3 py-2 border-r">Transaction Note</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {summary.parentUsedExpenseItems.map((pi) => (
                      <tr
                        key={pi.tx.id}
                        onClick={() => onSelectTransaction(pi.tx)}
                        className="hover:bg-accent/50 cursor-pointer"
                      >
                        <td className="px-3 py-2 border-r whitespace-nowrap">
                          {pi.tx.occurred_on}
                        </td>
                        <td className="px-3 py-2 font-medium text-emerald-700 dark:text-emerald-400 border-r">
                          {pi.usedParentFund}
                        </td>
                        <td className="px-3 py-2 border-r">{pi.bucket.shortLabel}</td>
                        <td className="px-3 py-2 border-r">{pi.tx.note || "—"}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          <PrivateValue mask="••••">
                            {formatCurrency(Number(pi.tx.amount), currency, locale)}
                          </PrivateValue>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sheet 5: Master Spreadsheet Ledger */}
      {tab === "ledger" && (
        <div>
          <div className="p-3 border-b flex flex-wrap items-center justify-between gap-2 bg-background/60">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Filter rows by note, category, room, date, or person…"
                className="pl-8 h-8 text-xs"
              />
            </div>
            <div className="flex items-center gap-1.5">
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
          </div>

          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-muted shadow-sm">
                <tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b">
                  <th className="px-2.5 py-2.5 text-center border-r w-10">#</th>
                  <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                    Date
                  </th>
                  <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                    Category (Tap to move)
                  </th>
                  <th className="px-2.5 py-2.5 text-left border-r">
                    Note / Description
                  </th>
                  <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                    Room
                  </th>
                  <th className="px-2.5 py-2.5 text-left border-r whitespace-nowrap">
                    Paid By
                  </th>
                  <th className="px-2.5 py-2.5 text-right border-r whitespace-nowrap">
                    Amount
                  </th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">
                    Running Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {masterRows.map(({ item, seq, runningTotal }) => {
                  const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
                  return (
                    <tr
                      key={item.tx.id}
                      onClick={() => onSelectTransaction(item.tx)}
                      className="hover:bg-accent/50 cursor-pointer transition-colors"
                    >
                      <td className="px-2.5 py-2 text-center font-mono text-muted-foreground border-r tabular-nums">
                        {seq}
                      </td>
                      <td className="px-2.5 py-2 border-r whitespace-nowrap font-mono">
                        {item.tx.occurred_on}
                      </td>
                      <td
                        className="px-2.5 py-2 border-r whitespace-nowrap"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReassignItem(item);
                        }}
                      >
                        <span
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium border hover:opacity-80"
                          style={{
                            background: `${item.bucket.color}16`,
                            color: item.bucket.color,
                            borderColor: `${item.bucket.color}40`,
                          }}
                        >
                          {item.bucket.shortLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 border-r min-w-[220px]">
                        <div className="flex items-start gap-1.5">
                          <span
                            className={cn(
                              "break-words",
                              !item.tx.note && "italic text-muted-foreground"
                            )}
                          >
                            {item.tx.note || "No note"}
                          </span>
                          {item.tx.receipt_url && (
                            <Paperclip className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                          )}
                        </div>
                      </td>
                      <td className="px-2.5 py-2 border-r text-muted-foreground whitespace-nowrap">
                        {item.room?.label ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 border-r whitespace-nowrap">
                        {payer?.display_name ?? payer?.email ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 text-right font-semibold tabular-nums border-r whitespace-nowrap">
                        <PrivateValue mask="••••">
                          {formatCurrency(Number(item.tx.amount), currency, locale)}
                        </PrivateValue>
                      </td>
                      <td className="px-2.5 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                        <PrivateValue mask="•••••">
                          {formatCurrency(runningTotal, currency, locale)}
                        </PrivateValue>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Excel Bottom Status Bar */}
      <div className="border-t bg-muted/50 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span>Ready</span>
          <span>·</span>
          <span>{activeBuckets.length} active categories</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <span>COUNT: {summary.items.length}</span>
          <span>
            AVG:{" "}
            <PrivateValue mask="••••">
              {formatCurrency(avgEntry, currency, locale)}
            </PrivateValue>
          </span>
          <span className="font-semibold text-foreground">
            PROJECT OUTLAY:{" "}
            <PrivateValue mask="•••••">
              {formatCurrency(summary.totalProjectSpend, currency, locale)}
            </PrivateValue>
          </span>
        </div>
      </div>
    </div>
  );
}

function ExecRow({
  title,
  amount,
  pctVal,
  note,
  currency,
  locale,
  bold,
  accent,
  onClick,
}: {
  title: string;
  amount: number;
  pctVal: number;
  note: string;
  currency: string;
  locale: string;
  bold?: boolean;
  accent?: "primary" | "emerald";
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        "transition-colors",
        onClick && "hover:bg-accent/50 cursor-pointer",
        bold && "bg-muted/30 font-semibold"
      )}
    >
      <td className="px-3 py-2.5 border-r">{title}</td>
      <td
        className={cn(
          "px-3 py-2.5 text-right tabular-nums border-r font-semibold whitespace-nowrap",
          accent === "emerald" && "text-emerald-600 dark:text-emerald-400",
          accent === "primary" && "text-primary"
        )}
      >
        <PrivateValue mask="•••••">
          {formatCurrency(amount, currency, locale)}
        </PrivateValue>
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums border-r text-muted-foreground">
        {pctVal}%
      </td>
      <td className="px-3 py-2.5 text-xs text-muted-foreground">{note}</td>
    </tr>
  );
}
