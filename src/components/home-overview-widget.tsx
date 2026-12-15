"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/category-icon";
import { PrivateValue } from "@/components/private-value";
import { AnimatedCurrency } from "@/components/motion";
import { useAllTransactions, useCategories } from "@/lib/hooks/use-data";
import { useHousehold, useHouseholdMembers } from "@/lib/hooks/use-household";
import { useFeatureFlags } from "@/lib/feature-flags";
import {
  computeHomeAnalytics,
  getAllHomeBuckets,
  resolveHomeDateRange,
  selectAndClassifyHomeTransactions,
  useHomeTrackerSettings,
} from "@/lib/home-tracker";
import { formatCurrency, pct } from "@/lib/utils";
import { ArrowRight, HeartHandshake, Home, SlidersHorizontal } from "lucide-react";

export function HomeOverviewWidget() {
  const { flags } = useFeatureFlags();
  const { settings } = useHomeTrackerSettings();
  const { data: hh } = useHousehold();
  const { data: members = [] } = useHouseholdMembers();
  const { data: categories = [] } = useCategories({ includeArchived: true });
  const { data: allTxs = [] } = useAllTransactions();

  const currency = hh?.currency ?? "INR";
  const locale = hh?.locale ?? "en-IN";

  const allBuckets = React.useMemo(() => getAllHomeBuckets(settings), [settings]);
  const resolvedRange = React.useMemo(
    () => resolveHomeDateRange(settings),
    [settings]
  );

  const summary = React.useMemo(() => {
    const classified = selectAndClassifyHomeTransactions(
      allTxs,
      categories,
      settings
    );
    return computeHomeAnalytics(classified, allBuckets, members, settings);
  }, [allTxs, categories, settings, allBuckets, members]);

  if (!flags.homeTracker || !settings.showOnOverview) return null;

  const topSections = summary.bucketSummaries
    .filter((b) => b.total > 0 && b.bucket.phase !== "contribution")
    .slice(0, 4);

  return (
    <Card className="relative overflow-hidden border-primary/25 surface">
      <div className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      <CardContent className="p-4 md:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl gradient-primary text-primary-foreground grid place-items-center shadow-md shadow-primary/25 shrink-0">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-base leading-tight">
                  Home &amp; Renovation Tracker
                </h3>
                <span className="text-[10px] uppercase tracking-wider rounded-full bg-primary/10 text-primary px-2 py-0.5 font-medium">
                  {resolvedRange.label}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {summary.items.length > 0
                  ? `${summary.items.length} entries auto-categorised from your Home expenses & notes`
                  : "Track down payment, loan/EMIs, legal, plumbing, carpentry & parents' contributions"}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            {summary.items.length > 0 && (
              <div className="sm:text-right">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Total Home Outlay
                </div>
                <div className="text-xl md:text-2xl font-bold tabular-nums">
                  <PrivateValue mask="••••••">
                    <AnimatedCurrency
                      value={summary.totalProjectSpend}
                      currency={currency}
                      locale={locale}
                    />
                  </PrivateValue>
                </div>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Button asChild variant="ghost" size="icon" className="h-8 w-8" title="Tracker settings">
                <Link href="/settings#home-tracker-settings" aria-label="Home Tracker settings">
                  <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/home-tracker">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {topSections.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
            {topSections.map((bs) => (
              <Link
                key={bs.bucket.id}
                href="/home-tracker"
                className="rounded-xl border bg-background/60 hover:bg-accent/50 p-2.5 transition-colors"
              >
                <div className="flex items-center gap-2 mb-1">
                  <CategoryIcon
                    name={bs.bucket.icon}
                    color={bs.bucket.color}
                    size={13}
                  />
                  <span className="text-xs font-medium truncate">
                    {bs.bucket.shortLabel}
                  </span>
                </div>
                <div className="text-sm font-semibold tabular-nums">
                  <PrivateValue mask="••••">
                    {formatCurrency(bs.total, currency, locale)}
                  </PrivateValue>
                </div>
                <div className="h-1 w-full bg-secondary rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, bs.pctOfProject)}%`,
                      background: bs.bucket.color,
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        )}

        {(summary.parentsContributionTotal > 0 || settings.projectBudget) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs text-muted-foreground">
            {summary.parentsContributionTotal > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                <HeartHandshake className="h-3.5 w-3.5" />
                Parents&apos; contribution:{" "}
                <PrivateValue mask="••••">
                  {formatCurrency(
                    summary.parentsContributionTotal,
                    currency,
                    locale
                  )}
                </PrivateValue>{" "}
                <span className="text-muted-foreground font-normal">
                  · Couple net:{" "}
                  <PrivateValue mask="••••">
                    {formatCurrency(
                      summary.coupleNetOutOfPocket,
                      currency,
                      locale
                    )}
                  </PrivateValue>
                </span>
              </span>
            ) : (
              <span />
            )}

            {settings.projectBudget && (
              <span className="tabular-nums">
                {pct(summary.totalProjectSpend, settings.projectBudget)}% of{" "}
                <PrivateValue mask="••••">
                  {formatCurrency(settings.projectBudget, currency, locale)}
                </PrivateValue>{" "}
                budget
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
