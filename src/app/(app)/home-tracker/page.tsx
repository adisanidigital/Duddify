"use client";

import * as React from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/page-header";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryPie, MonthBars, TrendArea } from "@/components/charts";
import { TransactionForm } from "@/components/transaction-form";
import { TransactionDetailDialog } from "@/components/transaction-detail-dialog";
import { HomeTrackerSettingsBody } from "@/components/home-tracker-settings";
import {
  HomeBucketDetailDialog,
  type DrilldownTarget,
} from "@/components/home-bucket-detail-dialog";
import { HomeExcelWorkbook } from "@/components/home-excel-workbook";
import { buildHomeTrackerXlsx } from "@/lib/home-xlsx";
import { PrivateValue } from "@/components/private-value";
import {
  PageMotion,
  FadeIn,
  StaggerChildren,
  StaggerItem,
  AnimatedCurrency,
} from "@/components/motion";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAllTransactions, useCategories } from "@/lib/hooks/use-data";
import { useHousehold, useHouseholdMembers } from "@/lib/hooks/use-household";
import {
  applyNoteBracketTag,
  computeHomeAnalytics,
  getActiveHomeCategoryIds,
  getAllHomeBuckets,
  PHASE_META,
  resolveHomeDateRange,
  selectAndClassifyHomeTransactions,
  useHomeTrackerSettings,
  type ClassifiedHomeTx,
  type HomeBucketDef,
  type HomeDatePreset,
  type HomePhase,
} from "@/lib/home-tracker";
import { createClient } from "@/lib/supabase/client";
import type { Transaction } from "@/lib/types";
import { cn, formatCompact, formatCurrency, pct } from "@/lib/utils";
import {
  Calendar,
  Check,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  Home,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LayoutList,
  Paperclip,
  Plus,
  Printer,
  Scale,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Table as TableIcon,
  Tag,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";

const QUICK_DATE_PILLS: { id: HomeDatePreset; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "this-year", label: "This year" },
  { id: "last-6m", label: "Last 6M" },
  { id: "last-3m", label: "Last 3M" },
  { id: "this-month", label: "This month" },
  { id: "custom", label: "Custom" },
];

const QUICK_ADD_TAGS: { label: string; tag: string; bucketId: string }[] = [
  { label: "Initial Down Payment (Prev Owner)", tag: "[Initial Down Payment] Paid to prev owner - ", bucketId: "downpayment" },
  { label: "Loan / EMI", tag: "Home loan EMI - ", bucketId: "loan" },
  { label: "Registration / Stamp Duty", tag: "Registration & stamp duty - ", bucketId: "registration" },
  { label: "Legal Fees", tag: "Legal fees - ", bucketId: "legal" },
  { label: "Valuation", tag: "Property valuation - ", bucketId: "valuation" },
  { label: "Carpentry", tag: "Carpentry - ", bucketId: "carpentry" },
  { label: "Tiles / Civil", tag: "Tiles & civil - ", bucketId: "civil" },
  { label: "Plumbing", tag: "Plumbing - ", bucketId: "plumbing" },
  { label: "Electrical", tag: "Electrical - ", bucketId: "electrical" },
  { label: "Water", tag: "Water - ", bucketId: "water" },
  { label: "Painting / POP", tag: "Painting - ", bucketId: "painting" },
  { label: "Grill / Windows", tag: "Grill & windows - ", bucketId: "fabrication" },
  { label: "Appliances / Decor", tag: "Appliances - ", bucketId: "appliances" },
  { label: "Parents' Contribution", tag: "Parents contribution - ", bucketId: "parents" },
];

export default function HomeTrackerPage() {
  const supabase = createClient();
  const qc = useQueryClient();
  const confirmDialog = useConfirmDialog();

  const { data: hh } = useHousehold();
  const { data: members = [] } = useHouseholdMembers();
  const { data: categories = [], isLoading: catsLoading } = useCategories({
    includeArchived: true,
  });
  const { data: allTxs = [], isLoading: txsLoading } = useAllTransactions();
  const { settings, updateSettings } = useHomeTrackerSettings();

  const currency = hh?.currency ?? "INR";
  const locale = hh?.locale ?? "en-IN";

  // Local interactive drill-down filters (sit on top of persistent settings)
  const [phaseFilter, setPhaseFilter] = React.useState<"all" | HomePhase>("all");
  const [bucketFilter, setBucketFilter] = React.useState<string>("all");
  const [roomFilter, setRoomFilter] = React.useState<string>("all");
  const [memberFilter, setMemberFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");
  const [receiptsOnly, setReceiptsOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<"newest" | "biggest" | "oldest">("newest");
  const [ledgerView, setLedgerView] = React.useState<"timeline" | "table">("timeline");
  const [chartTab, setChartTab] = React.useState<"monthly" | "cumulative">("monthly");
  const [showZeroBuckets, setShowZeroBuckets] = React.useState(false);
  const [trackerMode, setTrackerMode] = React.useState<"visual" | "excel">("excel");

  React.useEffect(() => {
    if (settings.preferredView) {
      setTrackerMode(settings.preferredView);
    }
  }, [settings.preferredView]);

  // Modals
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
  const [addStarterNote, setAddStarterNote] = React.useState("");
  const [viewingTxId, setViewingTxId] = React.useState<string | null>(null);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [taggingItem, setTaggingItem] = React.useState<ClassifiedHomeTx | null>(null);
  const [drillTarget, setDrillTarget] = React.useState<DrilldownTarget>(null);

  const allBuckets = React.useMemo(() => getAllHomeBuckets(settings), [settings]);
  const activeCatIds = React.useMemo(
    () => getActiveHomeCategoryIds(categories, settings),
    [categories, settings]
  );
  const activeCategories = React.useMemo(
    () => categories.filter((c) => activeCatIds.has(c.id)),
    [categories, activeCatIds]
  );
  const primaryHomeCategory = React.useMemo(() => {
    const exactExpense = activeCategories.find(
      (c) => c.type === "expense" && c.name.trim().toLowerCase() === "home"
    );
    return (
      exactExpense ??
      activeCategories.find((c) => c.type === "expense") ??
      activeCategories[0] ??
      null
    );
  }, [activeCategories]);

  const catById = React.useMemo(
    () => new Map(categories.map((c) => [c.id, c] as const)),
    [categories]
  );
  const memberById = React.useMemo(
    () => new Map(members.map((m) => [m.id, m] as const)),
    [members]
  );

  const resolvedRange = React.useMemo(
    () => resolveHomeDateRange(settings),
    [settings]
  );

  // All Home-classified items within the configured date window
  const baseItems = React.useMemo(
    () => selectAndClassifyHomeTransactions(allTxs, categories, settings),
    [allTxs, categories, settings]
  );

  // Summary across the active date range (powers Hero KPIs, Donut & Workstream cards)
  const summary = React.useMemo(
    () => computeHomeAnalytics(baseItems, allBuckets, members, settings),
    [baseItems, allBuckets, members, settings]
  );

  // Filtered ledger items after interactive drill-down pills (phase, bucket, room, member, search, receipts)
  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseItems.filter((item) => {
      if (phaseFilter !== "all" && item.bucket.phase !== phaseFilter) return false;
      if (bucketFilter !== "all" && item.bucket.id !== bucketFilter) return false;
      if (roomFilter !== "all" && item.room?.id !== roomFilter) return false;
      if (memberFilter !== "all") {
        const payer = item.tx.paid_by ?? item.tx.user_id;
        if (payer !== memberFilter) return false;
      }
      if (receiptsOnly && !item.tx.receipt_url) return false;
      if (q) {
        const payerName =
          memberById.get(item.tx.paid_by ?? item.tx.user_id)?.display_name ?? "";
        const hay = `${item.tx.note ?? ""} ${item.bucket.label} ${item.bucket.shortLabel} ${
          item.category?.name ?? ""
        } ${item.room?.label ?? ""} ${item.familyContributor ?? ""} ${payerName} ${
          item.tx.amount
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "biggest") return Number(b.tx.amount) - Number(a.tx.amount);
      if (sortBy === "oldest") return a.tx.occurred_on.localeCompare(b.tx.occurred_on);
      return b.tx.occurred_on.localeCompare(a.tx.occurred_on);
    });
  }, [
    baseItems,
    phaseFilter,
    bucketFilter,
    roomFilter,
    memberFilter,
    receiptsOnly,
    search,
    sortBy,
    memberById,
  ]);

  const filteredTotal = React.useMemo(
    () => filteredItems.reduce((s, x) => s + Number(x.tx.amount), 0),
    [filteredItems]
  );

  const hasDrillFilters =
    phaseFilter !== "all" ||
    bucketFilter !== "all" ||
    roomFilter !== "all" ||
    memberFilter !== "all" ||
    receiptsOnly ||
    search.trim().length > 0;

  const clearDrillFilters = () => {
    setPhaseFilter("all");
    setBucketFilter("all");
    setRoomFilter("all");
    setMemberFilter("all");
    setReceiptsOnly(false);
    setSearch("");
  };

  // Group filtered items by date for Timeline view
  const groupedByDate = React.useMemo(() => {
    const map = new Map<string, ClassifiedHomeTx[]>();
    for (const item of filteredItems) {
      const arr = map.get(item.tx.occurred_on) ?? [];
      arr.push(item);
      map.set(item.tx.occurred_on, arr);
    }
    const entries = [...map.entries()];
    if (sortBy === "oldest") entries.sort(([a], [b]) => a.localeCompare(b));
    else entries.sort(([a], [b]) => b.localeCompare(a));
    return entries;
  }, [filteredItems, sortBy]);

  const viewingTx = React.useMemo(
    () => (viewingTxId ? allTxs.find((t) => t.id === viewingTxId) ?? null : null),
    [viewingTxId, allTxs]
  );

  const askDeleteTx = React.useCallback(
    (tx: Transaction) => {
      const c = catById.get(tx.category_id);
      const amountStr = formatCurrency(Number(tx.amount), currency, locale);
      confirmDialog({
        title: "Delete this transaction?",
        description: (
          <>
            <span className="font-medium text-foreground">
              {c?.name ?? "Home"}
            </span>{" "}
            · {amountStr}
            <br />
            <span className="text-muted-foreground">
              You&apos;ll have 8 seconds to undo right after.
            </span>
          </>
        ),
        confirmLabel: "Delete",
        onConfirm: async () => {
          const { error } = await supabase
            .from("transactions")
            .delete()
            .eq("id", tx.id);
          if (error) return toast.error(error.message);
          qc.invalidateQueries({ queryKey: ["transactions"] });
          toast.success("Transaction deleted", {
            duration: 8000,
            action: {
              label: "Undo",
              onClick: async () => {
                const { id: _id, created_at: _ca, ...payload } = tx;
                const { error: e2 } = await supabase
                  .from("transactions")
                  .insert(payload);
                if (e2) toast.error(e2.message);
                else {
                  toast.success("Restored");
                  qc.invalidateQueries({ queryKey: ["transactions"] });
                }
              },
            },
          });
          setViewingTxId(null);
        },
      });
    },
    [catById, confirmDialog, currency, locale, qc, supabase]
  );

  const exportCsv = () => {
    const header = [
      "date",
      "section",
      "phase",
      "room",
      "category",
      "type",
      "paid_by",
      "amount",
      "currency",
      "note",
    ].join(",");
    const rows = filteredItems.map((item) => {
      const payer =
        memberById.get(item.tx.paid_by ?? item.tx.user_id)?.display_name ?? "";
      return [
        item.tx.occurred_on,
        `"${item.bucket.label.replace(/"/g, '""')}"`,
        PHASE_META[item.bucket.phase].shortLabel,
        `"${(item.room?.label ?? "").replace(/"/g, '""')}"`,
        `"${(item.category?.name ?? "").replace(/"/g, '""')}"`,
        item.tx.type,
        `"${payer.replace(/"/g, '""')}"`,
        item.tx.amount,
        currency,
        `"${(item.tx.note ?? "").replace(/[\n\r]+/g, " ").replace(/"/g, '""')}"`,
      ].join(",");
    });
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `duddify-home-tracker-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredItems.length} Home entries`);
  };

  const downloadXlsx = () => {
    try {
      const bytes = buildHomeTrackerXlsx({
        householdName: hh?.name ?? "Our Home",
        rangeLabel: resolvedRange.label,
        currency,
        summary,
        members,
        projectBudget: settings.projectBudget,
        settings,
      });
      const blob = new Blob([bytes as unknown as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `duddify-home-workbook-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded multi-tab Excel (.xlsx) workbook with charts");
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to generate Excel workbook");
    }
  };

  const visibleBucketSummaries = React.useMemo(
    () =>
      showZeroBuckets
        ? summary.bucketSummaries.filter((b) => b.bucket.id !== "parents")
        : summary.bucketSummaries.filter(
            (b) => b.bucket.id !== "parents" && (b.count > 0 || b.budget)
          ),
    [showZeroBuckets, summary.bucketSummaries]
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

  const isLoading = txsLoading || catsLoading;
  const noHomeCatConfigured = !catsLoading && activeCategories.length === 0;

  return (
    <PageMotion
      className={cn(
        "container py-4 md:py-8 space-y-5 print:space-y-4 transition-all",
        trackerMode === "excel" ? "max-w-[1440px]" : "max-w-6xl"
      )}
    >
      {/* Print-only cover header */}
      <div
        className="print-only"
        style={{
          marginBottom: "8mm",
          paddingBottom: "6mm",
          borderBottom: "2pt solid hsl(158 75% 28%)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "9.5pt", textTransform: "uppercase", letterSpacing: "0.16em", color: "#555" }}>
              Home Purchase &amp; Renovation Tracker
            </div>
            <h1 style={{ fontSize: "22pt", fontWeight: 700, margin: "2pt 0" }}>
              {hh?.name ?? "Our Home"}
            </h1>
            <div style={{ fontSize: "10.5pt", color: "#555" }}>
              {resolvedRange.label} · {summary.items.length} documented entries
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "16pt", fontWeight: 700, color: "hsl(158 75% 28%)" }}>
              {formatCurrency(summary.totalProjectSpend, currency, locale)}
            </div>
            <div style={{ fontSize: "8.5pt", color: "#555" }}>
              Net couple spend: {formatCurrency(summary.coupleNetOutOfPocket, currency, locale)}
            </div>
          </div>
        </div>
      </div>

      {/* Hero Command Header */}
      <div className="relative overflow-hidden rounded-2xl border glass p-4 md:p-6 surface print:hidden">
        <div className="absolute inset-0 -z-10 pointer-events-none overflow-hidden">
          <div className="absolute -top-24 -left-12 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -bottom-24 right-4 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
          <div className="absolute top-6 right-1/3 h-40 w-40 rounded-full bg-indigo-500/15 blur-3xl" />
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 text-primary px-2.5 py-0.5 text-xs font-medium">
                <Home className="h-3.5 w-3.5" /> Live Home Tracker
              </span>
              {activeCategories.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-full border bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: c.color }}
                  />
                  {c.name}
                </span>
              ))}
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-[11px] text-primary hover:underline inline-flex items-center gap-1"
              >
                <SlidersHorizontal className="h-3 w-3" /> Configure
              </button>
            </div>

            <PageHeader
              className="mb-0"
              title={
                <span>
                  Our <span className="gradient-text-primary">Home &amp; Renovation</span>
                </span>
              }
              description={
                summary.firstDate && summary.latestDate
                  ? `${resolvedRange.label} · ${summary.items.length} entries (${formatShortDate(
                      summary.firstDate,
                      locale
                    )} – ${formatShortDate(summary.latestDate, locale)})`
                  : `${resolvedRange.label} · Derived automatically from your Home expenses & notes`
              }
            />

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                onClick={() => {
                  setAddStarterNote("");
                  setAddOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Log Home entry
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSettingsOpen(true)}
              >
                <SlidersHorizontal className="h-4 w-4" /> Filters &amp; Rules
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={downloadXlsx}
                className="border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel (.xlsx)
              </Button>
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-4 w-4" /> CSV
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => typeof window !== "undefined" && window.print()}
              >
                <Printer className="h-4 w-4" /> PDF
              </Button>
            </div>

            {/* Primary View Mode Switcher: Living Excel Workbook vs Visual Dashboard */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border bg-background/80 p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    setTrackerMode("excel");
                    updateSettings({ preferredView: "excel" });
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                    trackerMode === "excel"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Living Excel Workbook
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackerMode("visual");
                    updateSettings({ preferredView: "visual" });
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                    trackerMode === "visual"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutDashboard className="h-3.5 w-3.5" /> Visual Dashboard
                </button>
              </div>
            </div>
          </div>

          {/* Right Hero Grand Total */}
          <FadeIn delay={0.1} className="lg:text-right space-y-1.5">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-medium">
              Total Home Project Outlay
            </div>
            <div className="text-3xl sm:text-5xl font-bold tabular-nums tracking-tight">
              <PrivateValue mask="••••••••">
                <span className="gradient-text-primary">
                  <AnimatedCurrency
                    value={summary.totalProjectSpend}
                    currency={currency}
                    locale={locale}
                  />
                </span>
              </PrivateValue>
            </div>
            <div className="flex flex-wrap lg:justify-end items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                Couple net:{" "}
                <strong className="text-foreground tabular-nums">
                  <PrivateValue mask="•••••">
                    {formatCurrency(summary.coupleNetOutOfPocket, currency, locale)}
                  </PrivateValue>
                </strong>
              </span>
              {summary.parentsContributionTotal > 0 && (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  · Parents:{" "}
                  <PrivateValue mask="••••">
                    {formatCurrency(summary.parentsContributionTotal, currency, locale)}
                  </PrivateValue>
                </span>
              )}
            </div>

            {settings.projectBudget ? (
              <div className="pt-1.5 max-w-sm lg:ml-auto">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-muted-foreground">
                    Budget:{" "}
                    <PrivateValue mask="••••">
                      {formatCurrency(settings.projectBudget, currency, locale)}
                    </PrivateValue>
                  </span>
                  <span
                    className={cn(
                      "font-medium tabular-nums",
                      summary.totalProjectSpend > settings.projectBudget
                        ? "text-destructive"
                        : "text-primary"
                    )}
                  >
                    {pct(summary.totalProjectSpend, settings.projectBudget)}% used
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      summary.totalProjectSpend > settings.projectBudget
                        ? "bg-destructive"
                        : "gradient-primary"
                    )}
                    style={{
                      width: `${Math.min(
                        100,
                        pct(summary.totalProjectSpend, settings.projectBudget)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-[11px] text-muted-foreground hover:text-primary transition-colors"
              >
                + Set overall house / renovation budget
              </button>
            )}
          </FadeIn>
        </div>
      </div>

      {/* Helpful banner if household hasn't named a category "Home" yet */}
      {noHomeCatConfigured && (
        <Card className="border-primary/40 bg-primary/5 print:hidden">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-medium text-sm">
                Select which category holds your house expenses
              </div>
              <div className="text-xs text-muted-foreground">
                We look for a category named <strong>Home</strong> automatically. Pick your house category in Tracker Settings or create a &ldquo;Home&rdquo; category.
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button size="sm" onClick={() => setSettingsOpen(true)}>
                Choose category
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/categories">Manage categories</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Interactive Date Range & Filter Bar */}
      <Card className="print:hidden">
        <CardContent className="p-3.5 md:p-4 space-y-3">
          {/* Top row: Date range pills + Phase filter */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0 mr-0.5" />
              {QUICK_DATE_PILLS.map((p) => {
                const active = settings.datePreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateSettings({ datePreset: p.id })}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs whitespace-nowrap transition-all border",
                      active
                        ? "border-primary bg-primary text-primary-foreground font-medium shadow-sm"
                        : "border-border bg-background hover:bg-accent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <Tabs
              value={phaseFilter}
              onValueChange={(v) => {
                setPhaseFilter(v as any);
                setBucketFilter("all");
              }}
            >
              <TabsList className="h-8">
                <TabsTrigger value="all" className="text-xs px-2.5 h-6">
                  All
                </TabsTrigger>
                <TabsTrigger value="purchase" className="text-xs px-2.5 h-6">
                  Purchase &amp; Loan
                </TabsTrigger>
                <TabsTrigger value="renovation" className="text-xs px-2.5 h-6">
                  Renovation
                </TabsTrigger>
                <TabsTrigger value="contribution" className="text-xs px-2.5 h-6">
                  Parents
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {settings.datePreset === "custom" && (
            <div className="grid grid-cols-2 sm:max-w-md gap-2 pt-1">
              <div>
                <Label className="text-[11px] text-muted-foreground">From</Label>
                <Input
                  type="date"
                  className="h-8 text-xs"
                  value={settings.customFrom}
                  onChange={(e) => updateSettings({ customFrom: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">To</Label>
                <Input
                  type="date"
                  className="h-8 text-xs"
                  value={settings.customTo}
                  onChange={(e) => updateSettings({ customTo: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* Bottom row: Search note + Sub-category + Member + Sort */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes (loan, plumbing, carpentry, vendor, room…)"
                className="pl-8 h-9 text-xs md:text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Select value={bucketFilter} onValueChange={setBucketFilter}>
              <SelectTrigger className="w-[165px] h-9 text-xs">
                <SelectValue placeholder="All sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sections</SelectItem>
                {allBuckets.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.shortLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {members.length >= 2 && (
              <Select value={memberFilter} onValueChange={setMemberFilter}>
                <SelectTrigger className="w-[140px] h-9 text-xs">
                  <SelectValue placeholder="Paid by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Everyone</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.display_name ?? m.email ?? "Member"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
              <SelectTrigger className="w-[135px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest first</SelectItem>
                <SelectItem value="biggest">Biggest amount</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={() => setReceiptsOnly((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2.5 h-9 text-xs transition-colors",
                receiptsOnly
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border text-muted-foreground hover:bg-accent"
              )}
            >
              <Paperclip className="h-3.5 w-3.5" /> Bills
            </button>

            {hasDrillFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearDrillFilters}
                className="h-9 text-xs text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {trackerMode === "excel" ? (
        <HomeExcelWorkbook
          summary={summary}
          members={members}
          primaryHomeCategory={primaryHomeCategory}
          currency={currency}
          locale={locale}
          onDrill={(t) => setDrillTarget(t)}
          onSelectTransaction={(tx) => setViewingTxId(tx.id)}
          onDownloadXlsx={downloadXlsx}
        />
      ) : (
        <>
      {/* 7 Key Pillar Cards (Every single card opens an instant breakdown popup!) */}
      <StaggerChildren
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 print:grid-cols-4"
        delay={0.04}
      >
        <StaggerItem>
          <PillarCard
            label="Down Payment"
            value={summary.downpaymentTotal}
            sub="Tap to view items"
            color="#0ea5e9"
            icon={<KeyRound className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={bucketFilter === "downpayment"}
            onClick={() => setDrillTarget({ kind: "bucket", bucketId: "downpayment" })}
          />
        </StaggerItem>
        <StaggerItem>
          <PillarCard
            label="Loan & EMI"
            value={summary.loanTotal}
            sub="Loan & downpayment"
            color="#6366f1"
            icon={<Landmark className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={bucketFilter === "loan"}
            onClick={() => setDrillTarget({ kind: "bucket", bucketId: "loan" })}
          />
        </StaggerItem>
        <StaggerItem>
          <PillarCard
            label="Registration"
            value={summary.registrationTotal}
            sub="Stamp duty & deed"
            color="#8b5cf6"
            icon={<Shield className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={bucketFilter === "registration"}
            onClick={() => setDrillTarget({ kind: "bucket", bucketId: "registration" })}
          />
        </StaggerItem>
        <StaggerItem>
          <PillarCard
            label="Legal Fees"
            value={summary.legalTotal}
            sub="Advocate & notary"
            color="#a855f7"
            icon={<Scale className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={bucketFilter === "legal"}
            onClick={() => setDrillTarget({ kind: "bucket", bucketId: "legal" })}
          />
        </StaggerItem>
        <StaggerItem>
          <PillarCard
            label="Renovation"
            value={summary.renovationPhaseTotal}
            sub="Tap to view items"
            color="#f59e0b"
            icon={<Wrench className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={phaseFilter === "renovation" && bucketFilter === "all"}
            onClick={() => setDrillTarget({ kind: "renovation" })}
          />
        </StaggerItem>
        <StaggerItem>
          <PillarCard
            label="From Parents"
            value={summary.parentsContributionTotal}
            sub={
              summary.familyContributors.length > 0
                ? summary.familyContributors.map((fc) => fc.label).join(" · ")
                : "Salary inflows · tap"
            }
            color="#10b981"
            icon={<HeartHandshake className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={bucketFilter === "parents"}
            onClick={() => setDrillTarget({ kind: "parents" })}
          />
        </StaggerItem>
        <StaggerItem>
          <PillarCard
            label="Couple Net"
            value={summary.coupleNetOutOfPocket}
            sub={
              summary.memberBreakdown.filter((m) => m.total > 0).length > 0
                ? summary.memberBreakdown
                    .filter((m) => m.total > 0)
                    .map((m) => m.name)
                    .join(" & ")
                : "Tap to view items"
            }
            color="#ec4899"
            icon={<Users className="h-4 w-4" />}
            currency={currency}
            locale={locale}
            active={false}
            onClick={() => setDrillTarget({ kind: "couple" })}
          />
        </StaggerItem>
      </StaggerChildren>

      {/* Workstream Breakdown Grid + Visual Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Every Home Category</CardTitle>
                <CardDescription>
                  Tap any category to immediately see every transaction &amp; note inside it
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setShowZeroBuckets((v) => !v)}
                className="text-xs text-primary hover:underline print:hidden"
              >
                {showZeroBuckets ? "Hide ₹0 categories" : "Show all categories"}
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                Loading your Home transactions…
              </p>
            ) : visibleBucketSummaries.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <p className="text-sm text-muted-foreground">
                  No Home entries found in {resolvedRange.label.toLowerCase()} yet.
                </p>
                <div className="flex justify-center gap-2">
                  {settings.datePreset !== "all" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateSettings({ datePreset: "all" })}
                    >
                      Switch to All time
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setAddOpen(true)}>
                    <Plus className="h-4 w-4" /> Log Home expense
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleBucketSummaries.map((bs) => {
                  const isSelected = bucketFilter === bs.bucket.id;
                  const sampleNotes = bs.items
                    .map((i) => i.tx.note?.trim())
                    .filter(Boolean)
                    .slice(0, 2);
                  const barPct = bs.budget
                    ? Math.min(100, pct(bs.total, bs.budget))
                    : Math.min(100, bs.pctOfProject);
                  return (
                    <button
                      key={bs.bucket.id}
                      type="button"
                      onClick={() =>
                        setDrillTarget({ kind: "bucket", bucketId: bs.bucket.id })
                      }
                      className={cn(
                        "group text-left rounded-xl border p-3 transition-all",
                        isSelected
                          ? "border-primary bg-primary/5 ring-1 ring-primary/40 shadow-sm"
                          : "hover:bg-accent/50 bg-card/60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CategoryIcon
                            name={bs.bucket.icon}
                            color={bs.bucket.color}
                            size={16}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate flex items-center gap-1.5">
                              {bs.bucket.shortLabel}
                              {bs.bucket.phase === "contribution" && (
                                <span className="text-[9px] uppercase tracking-wider rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5">
                                  Inflow / Support
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {bs.count} {bs.count === 1 ? "entry" : "entries"}
                              {bs.pctOfProject > 0 && ` · ${bs.pctOfProject}%`}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-semibold tabular-nums">
                            <PrivateValue mask="••••">
                              {formatCurrency(bs.total, currency, locale)}
                            </PrivateValue>
                          </div>
                          {bs.budget && (
                            <div className="text-[10px] text-muted-foreground tabular-nums">
                              of {formatCompact(bs.budget, currency, locale)}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden mt-2.5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${barPct}%`,
                            background:
                              bs.budget && bs.total > bs.budget
                                ? "hsl(var(--destructive))"
                                : bs.bucket.color,
                          }}
                        />
                      </div>

                      {sampleNotes.length > 0 && (
                        <div className="text-[11px] text-muted-foreground truncate mt-1.5">
                          {sampleNotes.join(" · ")}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Donut Chart + Phase Split */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Where Home Money Went</CardTitle>
            <CardDescription>Share by purchase &amp; renovation section</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <CategoryPie
              data={pieData}
              currency={currency}
              locale={locale}
              centerLabel="Home Spend"
              height={230}
            />

            {summary.totalProjectSpend > 0 && (
              <div className="pt-2 border-t space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Purchase, Loan &amp; Legal</span>
                  <span className="font-medium tabular-nums">
                    <PrivateValue mask="••••">
                      {formatCurrency(summary.purchasePhaseTotal, currency, locale)}
                    </PrivateValue>{" "}
                    <span className="text-muted-foreground">
                      ({pct(summary.purchasePhaseTotal, summary.totalProjectSpend)}%)
                    </span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Renovation &amp; Interiors</span>
                  <span className="font-medium tabular-nums">
                    <PrivateValue mask="••••">
                      {formatCurrency(summary.renovationPhaseTotal, currency, locale)}
                    </PrivateValue>{" "}
                    <span className="text-muted-foreground">
                      ({pct(summary.renovationPhaseTotal, summary.totalProjectSpend)}%)
                    </span>
                  </span>
                </div>
                {summary.parentsContributionTotal > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Parents&apos; Contributions</span>
                    <span className="font-semibold tabular-nums">
                      <PrivateValue mask="••••">
                        {formatCurrency(summary.parentsContributionTotal, currency, locale)}
                      </PrivateValue>
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Uncategorized Notes Quick-Tagger (only shown if some notes fell into General Home) */}
      {summary.uncategorizedItems.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-500/5 print:hidden">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 grid place-items-center shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-medium">
                  {summary.uncategorizedItems.length} Home{" "}
                  {summary.uncategorizedItems.length === 1 ? "entry doesn't" : "entries don't"}{" "}
                  have a specific note keyword yet
                </div>
                <div className="text-xs text-muted-foreground">
                  Tap &ldquo;General Home&rdquo; on any row below to assign it (e.g. Carpentry, Plumbing, Loan) or teach a vendor keyword rule in 1 click.
                </div>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() =>
                setBucketFilter((cur) => (cur === "other" ? "all" : "other"))
              }
            >
              {bucketFilter === "other" ? "Show all entries" : "Review General Home"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Timeline + Partner Split + Rooms & Smart Note Tags */}
      {summary.items.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Project Spend Over Time</CardTitle>
                  <CardDescription>
                    {chartTab === "monthly"
                      ? "Monthly outlay stacked by Home workstream"
                      : "Cumulative investment into your home over time"}
                  </CardDescription>
                </div>
                <Tabs
                  value={chartTab}
                  onValueChange={(v) => setChartTab(v as "monthly" | "cumulative")}
                  className="print:hidden"
                >
                  <TabsList className="h-8">
                    <TabsTrigger value="monthly" className="text-xs h-6 px-2.5">
                      Monthly
                    </TabsTrigger>
                    <TabsTrigger value="cumulative" className="text-xs h-6 px-2.5">
                      Cumulative
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </CardHeader>
            <CardContent>
              {chartTab === "monthly" ? (
                <MonthBars
                  data={summary.monthlySeries.rows}
                  series={summary.monthlySeries.series}
                  currency={currency}
                  locale={locale}
                  stacked
                  height={250}
                />
              ) : (
                <TrendArea
                  data={summary.monthlySeries.cumulative}
                  dataKey="cumulative"
                  name="Cumulative Home Spend"
                  currency={currency}
                  locale={locale}
                  height={250}
                />
              )}
            </CardContent>
          </Card>

          {/* Who Paid What + Rooms / Frequent Note Words */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Who Paid What</CardTitle>
                <CardDescription>Partner &amp; family contribution split</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {summary.memberBreakdown.map((m, idx) => {
                  const palette = ["#0ea5e9", "#8b5cf6", "#f59e0b", "#ec4899"];
                  const c = palette[idx % palette.length];
                  const active = memberFilter === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setDrillTarget({ kind: "couple", memberId: m.id })
                      }
                      className={cn(
                        "w-full text-left rounded-lg p-2 -mx-2 transition-colors",
                        active ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-accent/50"
                      )}
                    >
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium truncate">
                          {m.name}{" "}
                          <span className="text-muted-foreground font-normal">
                            · {m.count}
                          </span>
                        </span>
                        <span className="tabular-nums font-medium">
                          <PrivateValue mask="••••">
                            {formatCurrency(m.total, currency, locale)}
                          </PrivateValue>{" "}
                          <span className="text-muted-foreground">({m.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-secondary overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${m.pct}%`, background: c }}
                        />
                      </div>
                    </button>
                  );
                })}

                {(summary.parentsContributionTotal > 0 ||
                  summary.parentsUsedInExpensesTotal > 0) && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setDrillTarget({ kind: "parents" })}
                      className="w-full text-left flex items-center justify-between text-xs hover:opacity-85 transition-opacity"
                    >
                      <span className="font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                        <HeartHandshake className="h-3.5 w-3.5" /> Parents &amp; Family
                      </span>
                      <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        <PrivateValue mask="••••">
                          {formatCurrency(
                            summary.parentsContributionTotal,
                            currency,
                            locale
                          )}
                        </PrivateValue>
                      </span>
                    </button>

                    {summary.parentsUsedInExpensesTotal > 0 && (
                      <div className="text-[11px] text-muted-foreground flex justify-between">
                        <span>Used in Home expenses:</span>
                        <span className="tabular-nums font-medium text-foreground">
                          <PrivateValue mask="••••">
                            {formatCurrency(
                              summary.parentsUsedInExpensesTotal,
                              currency,
                              locale
                            )}
                          </PrivateValue>
                        </span>
                      </div>
                    )}

                    {summary.familyContributors.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-emerald-500/20">
                        {summary.familyContributors.map((fc) => (
                          <button
                            key={fc.key}
                            type="button"
                            onClick={() =>
                              setDrillTarget({
                                kind: "parents",
                                contributor: fc.label,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 text-[11px] transition-colors"
                          >
                            <span className="font-medium">{fc.label}:</span>
                            <span className="tabular-nums">
                              <PrivateValue mask="•••">
                                {formatCurrency(fc.total, currency, locale)}
                              </PrivateValue>
                            </span>
                            <span className="opacity-70">({fc.count})</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {(summary.roomSummaries.length > 0 ||
              summary.frequentNoteTerms.length > 0) && (
              <Card className="print:hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Rooms &amp; Note Explorer</CardTitle>
                  <CardDescription>
                    Auto-detected from your notes · tap any chip to filter
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {summary.roomSummaries.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                        Rooms Mentioned
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {summary.roomSummaries.map(({ room, total }) => {
                          const active = roomFilter === room.id;
                          return (
                            <button
                              key={room.id}
                              type="button"
                              onClick={() =>
                                setRoomFilter((cur) =>
                                  cur === room.id ? "all" : room.id
                                )
                              }
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                                active
                                  ? "border-primary bg-primary text-primary-foreground font-medium"
                                  : "hover:bg-accent"
                              )}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  background: active ? "currentColor" : room.color,
                                }}
                              />
                              <span>{room.label}</span>
                              <span className="opacity-75 tabular-nums">
                                <PrivateValue mask="•••">
                                  {formatCompact(total, currency, locale)}
                                </PrivateValue>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {summary.frequentNoteTerms.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                        Frequent Words &amp; Vendors in Notes
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {summary.frequentNoteTerms.slice(0, 12).map((kw) => {
                          const active = search.trim().toLowerCase() === kw.word;
                          return (
                            <button
                              key={kw.word}
                              type="button"
                              onClick={() =>
                                setSearch((cur) =>
                                  cur.trim().toLowerCase() === kw.word ? "" : kw.word
                                )
                              }
                              className={cn(
                                "rounded-md border px-2 py-0.5 text-[11px] transition-colors",
                                active
                                  ? "border-primary bg-primary/15 text-primary font-medium"
                                  : "border-border/70 text-muted-foreground hover:text-foreground hover:bg-accent"
                              )}
                            >
                              {kw.word}{" "}
                              <span className="opacity-70 tabular-nums">
                                ({kw.count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Complete Master Home Ledger */}
      <Card className="print-allow-break">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Complete Home Ledger</CardTitle>
              <CardDescription>
                Showing {filteredItems.length} of {baseItems.length} entries ·{" "}
                <PrivateValue mask="•••••">
                  <span className="font-medium text-foreground">
                    {formatCurrency(filteredTotal, currency, locale)}
                  </span>
                </PrivateValue>
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5 print:hidden">
              <Button
                type="button"
                size="sm"
                variant={ledgerView === "timeline" ? "default" : "outline"}
                className="h-8 px-2.5 text-xs"
                onClick={() => setLedgerView("timeline")}
              >
                <LayoutList className="h-3.5 w-3.5" /> Timeline
              </Button>
              <Button
                type="button"
                size="sm"
                variant={ledgerView === "table" ? "default" : "outline"}
                className="h-8 px-2.5 text-xs"
                onClick={() => setLedgerView("table")}
              >
                <TableIcon className="h-3.5 w-3.5" /> Full table
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground space-y-2">
              <p>No Home transactions match your current filters.</p>
              {hasDrillFilters && (
                <Button size="sm" variant="outline" onClick={clearDrillFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : ledgerView === "table" ? (
            <div className="overflow-x-auto -mx-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground border-b text-left">
                    <th className="px-2 py-2 font-medium whitespace-nowrap">Date</th>
                    <th className="px-2 py-2 font-medium">Section</th>
                    <th className="px-2 py-2 font-medium">Note &amp; Details</th>
                    <th className="px-2 py-2 font-medium whitespace-nowrap">Paid by</th>
                    <th className="px-2 py-2 font-medium text-right whitespace-nowrap">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const payer = memberById.get(
                      item.tx.paid_by ?? item.tx.user_id
                    );
                    const isContribution = item.bucket.phase === "contribution";
                    return (
                      <tr
                        key={item.tx.id}
                        onClick={() => setViewingTxId(item.tx.id)}
                        className="border-b last:border-0 hover:bg-accent/50 cursor-pointer transition-colors"
                      >
                        <td className="px-2 py-2.5 text-xs text-muted-foreground whitespace-nowrap align-top">
                          {formatShortDate(item.tx.occurred_on, locale)}
                        </td>
                        <td
                          className="px-2 py-2.5 align-top whitespace-nowrap"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTaggingItem(item);
                          }}
                        >
                          <BucketBadge bucket={item.bucket} interactive />
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <div className="flex items-start gap-1.5">
                            <span
                              className={cn(
                                "break-words",
                                !item.tx.note && "italic text-muted-foreground"
                              )}
                            >
                              {item.tx.note || "No note added"}
                            </span>
                            {item.tx.receipt_url && (
                              <Paperclip className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                            )}
                          </div>
                          {item.room && (
                            <span className="inline-block text-[10px] text-muted-foreground mt-0.5">
                              Room: {item.room.label}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-xs text-muted-foreground whitespace-nowrap align-top">
                          {payer?.display_name ?? payer?.email ?? "—"}
                        </td>
                        <td
                          className={cn(
                            "px-2 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap align-top",
                            isContribution ? "text-emerald-600 dark:text-emerald-400" : ""
                          )}
                        >
                          <PrivateValue mask="••••">
                            {formatCurrency(Number(item.tx.amount), currency, locale)}
                          </PrivateValue>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedByDate.map(([date, dayItems]) => {
                const daySum = dayItems.reduce(
                  (s, x) => s + Number(x.tx.amount),
                  0
                );
                return (
                  <div key={date}>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5 px-1 border-b border-border/50 pb-1">
                      <span className="font-medium">
                        {new Date(date).toLocaleDateString(locale, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <span className="tabular-nums font-medium">
                        <PrivateValue mask="••••">
                          {formatCurrency(daySum, currency, locale)}
                        </PrivateValue>
                      </span>
                    </div>

                    <div className="space-y-1">
                      {dayItems.map((item) => {
                        const payer = memberById.get(
                          item.tx.paid_by ?? item.tx.user_id
                        );
                        const isContribution =
                          item.bucket.phase === "contribution";
                        return (
                          <div
                            key={item.tx.id}
                            onClick={() => setViewingTxId(item.tx.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setViewingTxId(item.tx.id);
                              }
                            }}
                            className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-accent/60 active:bg-accent transition-colors cursor-pointer"
                          >
                            <CategoryIcon
                              name={item.bucket.icon}
                              color={item.bucket.color}
                              size={18}
                            />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setTaggingItem(item);
                                  }}
                                >
                                  <BucketBadge bucket={item.bucket} interactive />
                                </span>
                                {item.room && (
                                  <span className="text-[10px] rounded-full border px-2 py-0.5 text-muted-foreground">
                                    {item.room.label}
                                  </span>
                                )}
                                {item.usedParentFund && (
                                  <span className="text-[10px] rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 font-medium">
                                    Used {item.usedParentFund}&apos;s funds
                                  </span>
                                )}
                                {item.tx.receipt_url && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-primary">
                                    <Paperclip className="h-3 w-3" /> Bill
                                  </span>
                                )}
                              </div>

                              <div
                                className={cn(
                                  "text-sm break-words",
                                  item.tx.note
                                    ? "text-foreground"
                                    : "italic text-muted-foreground text-xs"
                                )}
                              >
                                {item.tx.note || "No note — tap section pill to classify"}
                              </div>

                              <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5">
                                <span>
                                  Paid by{" "}
                                  <strong className="font-medium text-foreground/80">
                                    {payer?.display_name ?? payer?.email ?? "Member"}
                                  </strong>
                                </span>
                                {item.category && (
                                  <span>· {item.category.name}</span>
                                )}
                              </div>
                            </div>

                            <div
                              className={cn(
                                "text-sm sm:text-base font-semibold tabular-nums shrink-0",
                                isContribution
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-foreground"
                              )}
                            >
                              {isContribution ? "+" : ""}
                              <PrivateValue mask="••••">
                                {formatCurrency(
                                  Number(item.tx.amount),
                                  currency,
                                  locale
                                )}
                              </PrivateValue>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
        </>
      )}

      {/* Dialog 0: Instant Category / Couple / Parents / Renovation Breakdown Modal */}
      <HomeBucketDetailDialog
        target={drillTarget}
        onClose={() => setDrillTarget(null)}
        summary={summary}
        members={members}
        currency={currency}
        locale={locale}
        onSelectTransaction={(tx) => setViewingTxId(tx.id)}
        onReassignItem={(it) => setTaggingItem(it)}
        onFilterLedger={(id) => setBucketFilter(id)}
      />

      {/* Dialog 1: Tracker Settings & Custom Rules */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-primary" /> Home Tracker Settings &amp; Rules
            </DialogTitle>
            <DialogDescription>
              Customise date range, tracked categories, parent contributions, budgets, and note keyword rules. Zero existing data is altered.
            </DialogDescription>
          </DialogHeader>
          <HomeTrackerSettingsBody compact />
        </DialogContent>
      </Dialog>

      {/* Dialog 2: Quick Add Home Transaction */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Log Home / Renovation Entry</DialogTitle>
            <DialogDescription>
              Pick a quick note tag below so it auto-sorts into the right section
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-1.5 pb-1">
            {QUICK_ADD_TAGS.map((qt) => (
              <button
                key={qt.label}
                type="button"
                onClick={() => setAddStarterNote(qt.tag)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] transition-colors",
                  addStarterNote === qt.tag
                    ? "border-primary bg-primary/15 text-primary font-medium"
                    : "hover:bg-accent text-muted-foreground hover:text-foreground"
                )}
              >
                {qt.label}
              </button>
            ))}
          </div>
          <TransactionForm
            key={addStarterNote || "default-home-add"}
            initial={{
              type: "expense",
              category_id: primaryHomeCategory?.id ?? "",
              note: addStarterNote,
            }}
            compact
            onSaved={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Dialog 3: Quick Re-Categorize / Teach Keyword Rule */}
      <ReclassifyDialog
        item={taggingItem}
        buckets={allBuckets}
        onClose={() => setTaggingItem(null)}
      />

      {/* Dialog 4: View Transaction Details */}
      <TransactionDetailDialog
        open={!!viewingTx}
        onOpenChange={(v) => !v && setViewingTxId(null)}
        tx={viewingTx}
        category={viewingTx ? catById.get(viewingTx.category_id) : null}
        members={members}
        currency={currency}
        locale={locale}
        onEdit={() => {
          if (!viewingTx) return;
          setEditingTx(viewingTx);
          setViewingTxId(null);
        }}
        onDelete={() => viewingTx && askDeleteTx(viewingTx)}
      />

      {/* Dialog 5: Edit Transaction */}
      <Dialog open={!!editingTx} onOpenChange={(v) => !v && setEditingTx(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit transaction</DialogTitle>
          </DialogHeader>
          {editingTx && (
            <TransactionForm
              initial={editingTx}
              compact
              onSaved={() => setEditingTx(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {confirmDialog.element}
    </PageMotion>
  );
}

/* ---------- Subcomponents ---------- */

function PillarCard({
  label,
  value,
  sub,
  color,
  icon,
  currency,
  locale,
  active,
  onClick,
}: {
  label: string;
  value: number;
  sub: string;
  color: string;
  icon: React.ReactNode;
  currency: string;
  locale: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        "w-full text-left rounded-xl border p-3.5 transition-all relative overflow-hidden h-full",
        active
          ? "border-primary ring-2 ring-primary/30 bg-primary/5"
          : "bg-card/75 hover:bg-accent/40 surface"
      )}
    >
      <div
        className="h-7 w-7 rounded-lg grid place-items-center mb-2"
        style={{ background: `${color}20`, color }}
      >
        {icon}
      </div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium truncate">
        {label}
      </div>
      <div className="text-lg md:text-xl font-bold tabular-nums mt-0.5 truncate">
        <PrivateValue mask="•••••">
          <AnimatedCurrency value={value} currency={currency} locale={locale} />
        </PrivateValue>
      </div>
      <div className="text-[10.5px] text-muted-foreground truncate mt-0.5">
        {sub}
      </div>
    </motion.button>
  );
}

function BucketBadge({
  bucket,
  interactive,
}: {
  bucket: HomeBucketDef;
  interactive?: boolean;
}) {
  return (
    <span
      title={interactive ? "Tap to change section or create note rule" : undefined}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border transition-transform",
        interactive && "hover:scale-105 cursor-pointer"
      )}
      style={{
        background: `${bucket.color}18`,
        color: bucket.color,
        borderColor: `${bucket.color}40`,
      }}
    >
      <Tag className="h-2.5 w-2.5" />
      {bucket.shortLabel}
    </span>
  );
}

function ReclassifyDialog({
  item,
  buckets,
  onClose,
}: {
  item: ClassifiedHomeTx | null;
  buckets: HomeBucketDef[];
  onClose: () => void;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const { updateSettings } = useHomeTrackerSettings();

  const [selectedId, setSelectedId] = React.useState<string>("carpentry");
  const [syncViaNoteTag, setSyncViaNoteTag] = React.useState(true);
  const [ruleKeyword, setRuleKeyword] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!item) return;
    setSelectedId(item.bucket.id === "other" ? "carpentry" : item.bucket.id);
    setRuleKeyword("");
  }, [item]);

  if (!item) {
    return (
      <Dialog open={false} onOpenChange={() => onClose()}>
        <DialogContent />
      </Dialog>
    );
  }

  const saveAssignment = async () => {
    const chosen = buckets.find((b) => b.id === selectedId);
    if (!chosen) return;

    setBusy(true);
    // 1. Save local override immediately
    updateSettings((prev) => {
      const nextOverrides = { ...prev.txOverrides, [item.tx.id]: chosen.id };
      const kw = ruleKeyword.trim();
      const nextRules = kw
        ? [
            { id: `rule-${Date.now()}`, keyword: kw, bucketId: chosen.id },
            ...prev.customRules.filter(
              (r) => r.keyword.toLowerCase() !== kw.toLowerCase()
            ),
          ]
        : prev.customRules;
      return {
        ...prev,
        txOverrides: nextOverrides,
        customRules: nextRules,
      };
    });

    // 2. Optionally append non-destructive `[Section]` tag to note so partner's phone syncs too!
    if (syncViaNoteTag) {
      const nextNote = applyNoteBracketTag(item.tx.note, chosen, buckets);
      if (nextNote !== (item.tx.note ?? "")) {
        const { error } = await supabase
          .from("transactions")
          .update({ note: nextNote })
          .eq("id", item.tx.id);
        if (error) {
          toast.error(`Saved locally, couldn't update note tag: ${error.message}`);
        } else {
          qc.invalidateQueries({ queryKey: ["transactions"] });
        }
      }
    }

    setBusy(false);
    toast.success(`Assigned to ${chosen.shortLabel}`);
    onClose();
  };

  return (
    <Dialog open={!!item} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Home Section</DialogTitle>
          <DialogDescription>
            {item.tx.note
              ? `Note: "${item.tx.note}"`
              : "This entry has no note yet — pick which Home section it belongs to."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-1">
            {buckets.map((b) => {
              const active = selectedId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedId(b.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-all",
                    active
                      ? "border-primary bg-primary/10 font-medium ring-1 ring-primary/30"
                      : "hover:bg-accent"
                  )}
                >
                  <CategoryIcon name={b.icon} color={b.color} size={14} />
                  <span className="truncate flex-1">{b.shortLabel}</span>
                  {active && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>

          <label className="flex items-start gap-2.5 rounded-lg bg-accent/40 p-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={syncViaNoteTag}
              onChange={(e) => setSyncViaNoteTag(e.target.checked)}
              className="mt-0.5 rounded accent-primary"
            />
            <span>
              <strong>Sync with partner&apos;s phone</strong> — appends{" "}
              <code className="bg-muted px-1 rounded text-[10px]">
                [{buckets.find((b) => b.id === selectedId)?.shortLabel}]
              </code>{" "}
              to the end of the note without erasing anything.
            </span>
          </label>

          <div className="space-y-1">
            <Label className="text-xs">
              Optional: Always match a word from this note to this section
            </Label>
            <Input
              placeholder="e.g. contractor name or shop name"
              value={ruleKeyword}
              onChange={(e) => setRuleKeyword(e.target.value)}
              className="h-8 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" onClick={saveAssignment} disabled={busy}>
              {busy ? "Saving…" : "Save section"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatShortDate(iso: string, locale: string) {
  try {
    return new Date(iso).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}
