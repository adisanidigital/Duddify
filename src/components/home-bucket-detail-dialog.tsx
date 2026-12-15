"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";
import { PrivateValue } from "@/components/private-value";
import type { Profile, Transaction } from "@/lib/types";
import type {
  BucketSummary,
  ClassifiedHomeTx,
  HomeAnalyticsSummary,
} from "@/lib/home-tracker";
import { cn, formatCurrency } from "@/lib/utils";
import {
  ArrowRightLeft,
  Calendar,
  FileText,
  Filter,
  HeartHandshake,
  Paperclip,
  Search,
  User,
  Users,
  Wrench,
} from "lucide-react";

export type DrilldownTarget =
  | { kind: "bucket"; bucketId: string }
  | { kind: "couple"; memberId?: string }
  | { kind: "parents"; contributor?: string }
  | { kind: "renovation" }
  | null;

export function HomeBucketDetailDialog({
  target,
  onClose,
  summary,
  members,
  currency = "INR",
  locale = "en-IN",
  onSelectTransaction,
  onReassignItem,
  onFilterLedger,
}: {
  target: DrilldownTarget;
  onClose: () => void;
  summary: HomeAnalyticsSummary;
  members: Profile[];
  currency?: string;
  locale?: string;
  onSelectTransaction?: (tx: Transaction) => void;
  onReassignItem?: (item: ClassifiedHomeTx) => void;
  onFilterLedger?: (bucketId: string) => void;
}) {
  const [q, setQ] = React.useState("");
  const [coupleMemberId, setCoupleMemberId] = React.useState<string>("all");
  const [parentTab, setParentTab] = React.useState<"contributed" | "used">(
    "contributed"
  );
  const [parentPerson, setParentPerson] = React.useState<string>("all");
  const [renoBucketId, setRenoBucketId] = React.useState<string>("all");

  React.useEffect(() => {
    setQ("");
    if (!target) return;
    if (target.kind === "couple") {
      setCoupleMemberId(target.memberId ?? "all");
    } else if (target.kind === "parents" || (target.kind === "bucket" && target.bucketId === "parents")) {
      setParentTab(
        summary.parentContributionItems.length > 0 ? "contributed" : "used"
      );
      setParentPerson(target.kind === "parents" ? target.contributor ?? "all" : "all");
    } else if (target.kind === "renovation") {
      setRenoBucketId("all");
    }
  }, [target, summary.parentContributionItems.length]);

  const memberById = React.useMemo(
    () => new Map(members.map((m) => [m.id, m] as const)),
    [members]
  );

  if (!target) {
    return (
      <Dialog open={false} onOpenChange={() => onClose()}>
        <DialogContent className="max-w-xl" />
      </Dialog>
    );
  }

  const effectiveTarget: NonNullable<DrilldownTarget> =
    target.kind === "bucket" && target.bucketId === "parents"
      ? { kind: "parents" }
      : target;

  // Resolve header metadata + source items based on `effectiveTarget.kind`
  let title = "Category Breakdown";
  let subtitle = "";
  let headerTotal = 0;
  let accentColor = "#0ea5e9";
  let headerIcon: React.ReactNode = null;
  let sourceItems: ClassifiedHomeTx[] = [];
  let showBucketBadgeOnRows = false;
  let activeBucketSummary: BucketSummary | null = null;

  if (effectiveTarget.kind === "bucket") {
    const bid = effectiveTarget.bucketId;
    activeBucketSummary =
      summary.bucketSummaries.find((b) => b.bucket.id === bid) ?? null;
    if (activeBucketSummary) {
      title = activeBucketSummary.bucket.label;
      subtitle = `${activeBucketSummary.count} ${
        activeBucketSummary.count === 1 ? "entry" : "entries"
      }${
        activeBucketSummary.pctOfProject > 0
          ? ` · ${activeBucketSummary.pctOfProject}% of total house spend`
          : ""
      }`;
      headerTotal = activeBucketSummary.total;
      accentColor = activeBucketSummary.bucket.color;
      headerIcon = (
        <CategoryIcon
          name={activeBucketSummary.bucket.icon}
          color={accentColor}
          size={20}
        />
      );
      sourceItems = activeBucketSummary.items;
    }
  } else if (effectiveTarget.kind === "couple") {
    accentColor = "#ec4899";
    headerIcon = <Users className="h-5 w-5" />;
    showBucketBadgeOnRows = true;
    const selectedMember =
      coupleMemberId !== "all"
        ? summary.memberBreakdown.find((m) => m.id === coupleMemberId)
        : null;
    if (selectedMember) {
      title = `${selectedMember.name}'s Contribution`;
      subtitle = `${selectedMember.count} Home ${
        selectedMember.count === 1 ? "expense" : "expenses"
      } paid from own funds`;
      headerTotal = selectedMember.total;
      sourceItems = selectedMember.items;
    } else {
      title = "Couple's Contribution";
      const names = summary.memberBreakdown
        .filter((m) => m.total > 0)
        .map((m) => m.name)
        .join(" & ");
      subtitle = `${summary.coupleOwnExpenseItems.length} Home expenses paid by ${
        names || "you & partner"
      } (excluding expenses using parents' funds)`;
      headerTotal = summary.coupleNetOutOfPocket;
      sourceItems = summary.coupleOwnExpenseItems;
    }
  } else if (effectiveTarget.kind === "parents") {
    accentColor = "#10b981";
    headerIcon = <HeartHandshake className="h-5 w-5" />;
    showBucketBadgeOnRows = true;
    title = "Parents' Contributions & Usage";
    const unused = Math.max(
      0,
      summary.parentsContributionTotal - summary.parentsUsedInExpensesTotal
    );
    subtitle =
      summary.parentContributionItems.length > 0
        ? `Contributed (Salary/Income): ${formatCurrency(
            summary.parentsContributionTotal,
            currency,
            locale
          )} · Used in Home expenses: ${formatCurrency(
            summary.parentsUsedInExpensesTotal,
            currency,
            locale
          )}${
            unused > 0
              ? ` · Unused: ${formatCurrency(unused, currency, locale)}`
              : ""
          }`
        : `${summary.parentUsedExpenseItems.length} entries mentioning Appayya / Maava / Ajji`;

    const pool =
      parentTab === "contributed"
        ? summary.parentContributionItems
        : summary.parentUsedExpenseItems;

    sourceItems =
      parentPerson === "all"
        ? pool
        : pool.filter(
            (x) =>
              (x.familyContributor ?? x.usedParentFund ?? "").toLowerCase() ===
              parentPerson.toLowerCase()
          );

    headerTotal = sourceItems.reduce((s, x) => s + Number(x.tx.amount), 0);
  } else if (effectiveTarget.kind === "renovation") {
    accentColor = "#f59e0b";
    headerIcon = <Wrench className="h-5 w-5" />;
    showBucketBadgeOnRows = true;
    const renoBuckets = summary.bucketSummaries.filter(
      (b) => b.bucket.phase === "renovation" && b.count > 0
    );
    const allRenoItems = renoBuckets
      .flatMap((b) => b.items)
      .sort((a, b) => b.tx.occurred_on.localeCompare(a.tx.occurred_on));
    sourceItems =
      renoBucketId === "all"
        ? allRenoItems
        : allRenoItems.filter((x) => x.bucket.id === renoBucketId);
    title = "Renovation, Interiors & Works";
    subtitle = `${sourceItems.length} transactions across renovation sections`;
    headerTotal = sourceItems.reduce((s, x) => s + Number(x.tx.amount), 0);
  }

  const term = q.trim().toLowerCase();
  const filtered = term
    ? sourceItems.filter((item) => {
        const payer =
          memberById.get(item.tx.paid_by ?? item.tx.user_id)?.display_name ?? "";
        const hay = `${item.tx.note ?? ""} ${item.bucket.label} ${payer} ${
          item.tx.occurred_on
        } ${item.tx.amount} ${item.room?.label ?? ""}`.toLowerCase();
        return hay.includes(term);
      })
    : sourceItems;

  const shownTotal = filtered.reduce((s, x) => s + Number(x.tx.amount), 0);
  const renoFilterOptions = summary.bucketSummaries.filter(
    (b) => b.bucket.phase === "renovation" && b.count > 0
  );

  return (
    <Dialog open={!!target} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-hidden p-0 flex flex-col gap-0">
        {/* Header */}
        <DialogHeader
          className="p-5 pb-3.5 border-b space-y-3"
          style={{
            background: `linear-gradient(180deg, ${accentColor}16 0%, transparent 100%)`,
          }}
        >
          <div className="flex items-start gap-3">
            <motion.div
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 360, damping: 24 }}
              className="h-11 w-11 rounded-2xl grid place-items-center shrink-0 ring-1"
              style={{
                background: `${accentColor}24`,
                color: accentColor,
                borderColor: `${accentColor}40`,
              }}
            >
              {headerIcon}
            </motion.div>

            <div className="min-w-0 flex-1 text-left">
              <DialogTitle className="text-base sm:text-lg leading-tight">
                {title}
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5 leading-relaxed">
                {subtitle}
              </DialogDescription>
            </div>

            <div className="text-right shrink-0 pr-4">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Total
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">
                <PrivateValue mask="•••••">
                  {formatCurrency(headerTotal, currency, locale)}
                </PrivateValue>
              </div>
            </div>
          </div>

          {/* Sub-filter pills for Couple view (All Couple / Sanidhya / Adi) */}
          {effectiveTarget.kind === "couple" && summary.memberBreakdown.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCoupleMemberId("all")}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-all",
                  coupleMemberId === "all"
                    ? "border-primary bg-primary text-primary-foreground font-medium"
                    : "bg-background/80 hover:bg-accent text-muted-foreground"
                )}
              >
                All Couple ·{" "}
                <PrivateValue mask="••••">
                  {formatCurrency(summary.coupleNetOutOfPocket, currency, locale)}
                </PrivateValue>
              </button>
              {summary.memberBreakdown.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCoupleMemberId(m.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition-all",
                    coupleMemberId === m.id
                      ? "border-primary bg-primary text-primary-foreground font-medium"
                      : "bg-background/80 hover:bg-accent text-foreground"
                  )}
                >
                  {m.name} ·{" "}
                  <PrivateValue mask="••••">
                    {formatCurrency(m.total, currency, locale)}
                  </PrivateValue>{" "}
                  <span className="opacity-75">({m.count})</span>
                </button>
              ))}
            </div>
          )}

          {/* Sub-tabs for Parents view: 1. Contributed (Salary) vs 2. Used in Expenses */}
          {effectiveTarget.kind === "parents" && (
            <div className="space-y-2">
              <div className="inline-flex rounded-lg border bg-background/80 p-0.5">
                <button
                  type="button"
                  onClick={() => setParentTab("contributed")}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    parentTab === "contributed"
                      ? "bg-emerald-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Contributed (Salary / Income) · {summary.parentContributionItems.length}
                </button>
                <button
                  type="button"
                  onClick={() => setParentTab("used")}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    parentTab === "used"
                      ? "bg-emerald-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Used in Home Expenses · {summary.parentUsedExpenseItems.length}
                </button>
              </div>

              {summary.familyContributors.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setParentPerson("all")}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] transition-colors",
                      parentPerson === "all"
                        ? "border-emerald-600 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-medium"
                        : "bg-background/80 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Everyone
                  </button>
                  {summary.familyContributors.map((fc) => (
                    <button
                      key={fc.key}
                      type="button"
                      onClick={() => setParentPerson(fc.label)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] transition-colors",
                        parentPerson.toLowerCase() === fc.key
                          ? "border-emerald-600 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-medium"
                          : "bg-background/80 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {fc.label}:{" "}
                      <PrivateValue mask="•••">
                        {formatCurrency(
                          parentTab === "contributed" ? fc.total : fc.usedTotal,
                          currency,
                          locale
                        )}
                      </PrivateValue>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sub-filter pills for Renovation view */}
          {effectiveTarget.kind === "renovation" && renoFilterOptions.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setRenoBucketId("all")}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] whitespace-nowrap",
                  renoBucketId === "all"
                    ? "border-primary bg-primary text-primary-foreground font-medium"
                    : "bg-background/80 text-muted-foreground hover:text-foreground"
                )}
              >
                All Renovation
              </button>
              {renoFilterOptions.map((rb) => (
                <button
                  key={rb.bucket.id}
                  type="button"
                  onClick={() => setRenoBucketId(rb.bucket.id)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] whitespace-nowrap",
                    renoBucketId === rb.bucket.id
                      ? "border-primary bg-primary text-primary-foreground font-medium"
                      : "bg-background/80 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {rb.bucket.shortLabel} ({rb.count})
                </button>
              ))}
            </div>
          )}

          {sourceItems.length > 4 && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search notes, person, room, or amount…"
                className="pl-8 h-8 text-xs bg-background/80"
              />
            </div>
          )}
        </DialogHeader>

        {/* Scrollable Transactions List */}
        <div className="overflow-y-auto flex-1 divide-y divide-border/50 px-4 py-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {sourceItems.length === 0
                ? "No transactions in this section for the selected date range."
                : "No transactions match your search."}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
              const note = item.tx.note?.trim();
              return (
                <div key={item.tx.id} className="py-3 flex items-start gap-3">
                  <div className="text-[11px] font-mono text-muted-foreground/70 w-5 pt-0.5 shrink-0 tabular-nums">
                    {idx + 1}.
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTransaction?.(item.tx)}
                    className="flex-1 min-w-0 text-left hover:opacity-90 transition-opacity space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {new Date(item.tx.occurred_on).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {item.tx.type === "income" ? "Received by " : "Paid by "}
                        {payer?.display_name ?? payer?.email ?? "Member"}
                      </span>
                      {item.category && (
                        <span className="text-muted-foreground/80">
                          · {item.category.name}
                        </span>
                      )}
                      {showBucketBadgeOnRows && (
                        <span
                          className="rounded-full px-2 py-0 text-[10px] font-medium border"
                          style={{
                            background: `${item.bucket.color}16`,
                            color: item.bucket.color,
                            borderColor: `${item.bucket.color}40`,
                          }}
                        >
                          {item.bucket.shortLabel}
                        </span>
                      )}
                      {item.usedParentFund && (
                        <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0 text-[10px] font-medium">
                          Used {item.usedParentFund}&apos;s funds
                        </span>
                      )}
                      {item.tx.receipt_url && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-primary font-medium">
                          <Paperclip className="h-3 w-3" /> Bill
                        </span>
                      )}
                    </div>

                    <div
                      className={cn(
                        "text-sm flex items-start gap-1.5",
                        note
                          ? "text-foreground font-medium"
                          : "italic text-muted-foreground"
                      )}
                    >
                      <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary/80" />
                      <span className="break-words">
                        {note || "No note written on this transaction"}
                      </span>
                    </div>

                    {item.matchedReason && (
                      <div className="text-[10.5px] text-muted-foreground pl-5">
                        {item.matchedReason}
                      </div>
                    )}
                  </button>

                  <div className="text-right shrink-0 space-y-1">
                    <div
                      className={cn(
                        "text-sm sm:text-base font-semibold tabular-nums",
                        item.tx.type === "income" &&
                          "text-emerald-600 dark:text-emerald-400"
                      )}
                    >
                      {item.tx.type === "income" ? "+" : ""}
                      <PrivateValue mask="••••">
                        {formatCurrency(Number(item.tx.amount), currency, locale)}
                      </PrivateValue>
                    </div>
                    {onReassignItem && item.tx.type !== "income" && (
                      <button
                        type="button"
                        onClick={() => onReassignItem(item)}
                        className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        title="Move to a different Home category"
                      >
                        <ArrowRightLeft className="h-2.5 w-2.5" /> Move
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-5 py-3 bg-muted/30 flex items-center justify-between gap-2 text-xs">
          <div className="text-muted-foreground">
            Showing <strong className="text-foreground">{filtered.length}</strong>{" "}
            {filtered.length === 1 ? "entry" : "entries"} ·{" "}
            <strong className="text-foreground tabular-nums">
              <PrivateValue mask="••••">
                {formatCurrency(shownTotal, currency, locale)}
              </PrivateValue>
            </strong>
          </div>
          <div className="flex items-center gap-2">
            {activeBucketSummary && onFilterLedger && activeBucketSummary.count > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => {
                  onFilterLedger(activeBucketSummary!.bucket.id);
                  onClose();
                }}
              >
                <Filter className="h-3.5 w-3.5" /> Filter on page
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              className="h-8 text-xs"
              onClick={() => onClose()}
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
