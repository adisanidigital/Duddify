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
import type { BucketSummary, ClassifiedHomeTx, HomeBucketDef } from "@/lib/home-tracker";
import { cn, formatCurrency } from "@/lib/utils";
import {
  ArrowRightLeft,
  Calendar,
  FileText,
  Filter,
  Paperclip,
  Search,
  User,
} from "lucide-react";

/**
 * Opens immediately whenever the user taps any Home category card, KPI pillar,
 * or summary row — showing every single transaction, date, full note, matched
 * keyword, who paid, and amount inside that category, plus a 1-tap "Move"
 * button to re-assign any item if needed.
 */
export function HomeBucketDetailDialog({
  open,
  onOpenChange,
  bucketSummary,
  members,
  currency = "INR",
  locale = "en-IN",
  onSelectTransaction,
  onReassignItem,
  onFilterLedger,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  bucketSummary: BucketSummary | null;
  allBuckets?: HomeBucketDef[];
  members: Profile[];
  currency?: string;
  locale?: string;
  onSelectTransaction?: (tx: Transaction) => void;
  onReassignItem?: (item: ClassifiedHomeTx) => void;
  onFilterLedger?: (bucketId: string) => void;
}) {
  const [q, setQ] = React.useState("");

  React.useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const memberById = React.useMemo(
    () => new Map(members.map((m) => [m.id, m] as const)),
    [members]
  );

  const filtered = React.useMemo(() => {
    if (!bucketSummary) return [];
    const term = q.trim().toLowerCase();
    if (!term) return bucketSummary.items;
    return bucketSummary.items.filter((item) => {
      const payer =
        memberById.get(item.tx.paid_by ?? item.tx.user_id)?.display_name ?? "";
      const hay = `${item.tx.note ?? ""} ${payer} ${item.tx.occurred_on} ${
        item.tx.amount
      } ${item.room?.label ?? ""}`.toLowerCase();
      return hay.includes(term);
    });
  }, [bucketSummary, q, memberById]);

  const shownTotal = React.useMemo(
    () => filtered.reduce((s, x) => s + Number(x.tx.amount), 0),
    [filtered]
  );

  if (!bucketSummary) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl" />
      </Dialog>
    );
  }

  const { bucket } = bucketSummary;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-hidden p-0 flex flex-col gap-0">
        {/* Header */}
        <DialogHeader
          className="p-5 pb-4 border-b"
          style={{
            background: `linear-gradient(180deg, ${bucket.color}16 0%, transparent 100%)`,
          }}
        >
          <div className="flex items-start gap-3">
            <motion.div
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 360, damping: 24 }}
              className="h-11 w-11 rounded-2xl grid place-items-center shrink-0 ring-1"
              style={{
                background: `${bucket.color}24`,
                color: bucket.color,
                borderColor: `${bucket.color}40`,
              }}
            >
              <CategoryIcon name={bucket.icon} color={bucket.color} size={20} />
            </motion.div>

            <div className="min-w-0 flex-1 text-left">
              <DialogTitle className="text-base sm:text-lg leading-tight">
                {bucket.label}
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5 leading-relaxed">
                {bucketSummary.count}{" "}
                {bucketSummary.count === 1 ? "transaction" : "transactions"}
                {bucketSummary.pctOfProject > 0 &&
                  ` · ${bucketSummary.pctOfProject}% of project`}
              </DialogDescription>
            </div>

            <div className="text-right shrink-0 pr-4">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Category Total
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums">
                <PrivateValue mask="•••••">
                  {formatCurrency(bucketSummary.total, currency, locale)}
                </PrivateValue>
              </div>
            </div>
          </div>

          {bucketSummary.items.length > 4 && (
            <div className="relative pt-3">
              <Search className="absolute left-3 top-1/2 translate-y-[-10%] h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`Search within ${bucket.shortLabel} notes…`}
                className="pl-8 h-8 text-xs bg-background/80"
              />
            </div>
          )}
        </DialogHeader>

        {/* Scrollable Transactions List */}
        <div className="overflow-y-auto flex-1 divide-y divide-border/50 px-4 py-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {bucketSummary.items.length === 0
                ? `No transactions in ${bucket.label} for this date range.`
                : "No transactions match your search."}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const payer = memberById.get(item.tx.paid_by ?? item.tx.user_id);
              const note = item.tx.note?.trim();
              return (
                <div
                  key={item.tx.id}
                  className="py-3 flex items-start gap-3 group"
                >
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
                        Paid by {payer?.display_name ?? payer?.email ?? "Member"}
                      </span>
                      {item.room && (
                        <span className="rounded-full border px-1.5 py-0 text-[10px]">
                          {item.room.label}
                        </span>
                      )}
                      {item.tx.receipt_url && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-primary font-medium">
                          <Paperclip className="h-3 w-3" /> Bill attached
                        </span>
                      )}
                    </div>

                    <div
                      className={cn(
                        "text-sm flex items-start gap-1.5",
                        note ? "text-foreground font-medium" : "italic text-muted-foreground"
                      )}
                    >
                      <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary/80" />
                      <span className="break-words">
                        {note || "No note written on this transaction"}
                      </span>
                    </div>

                    {item.matchedReason && (
                      <div className="text-[10.5px] text-muted-foreground pl-5">
                        Categorised via: <span className="font-medium">{item.matchedReason}</span>
                      </div>
                    )}
                  </button>

                  <div className="text-right shrink-0 space-y-1">
                    <div className="text-sm sm:text-base font-semibold tabular-nums">
                      <PrivateValue mask="••••">
                        {formatCurrency(Number(item.tx.amount), currency, locale)}
                      </PrivateValue>
                    </div>
                    {onReassignItem && (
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
            Showing <strong className="text-foreground">{filtered.length}</strong> of{" "}
            {bucketSummary.count} ·{" "}
            <strong className="text-foreground tabular-nums">
              <PrivateValue mask="••••">
                {formatCurrency(shownTotal, currency, locale)}
              </PrivateValue>
            </strong>
          </div>
          <div className="flex items-center gap-2">
            {onFilterLedger && bucketSummary.count > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => {
                  onFilterLedger(bucket.id);
                  onOpenChange(false);
                }}
              >
                <Filter className="h-3.5 w-3.5" /> Filter on page
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              className="h-8 text-xs"
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
