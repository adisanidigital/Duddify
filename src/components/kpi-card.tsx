"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AnimatedCurrency, AnimatedNumber } from "@/components/motion";
import { PrivateValue } from "@/components/private-value";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  delta,
  invertColors,
  currency = "INR",
  locale = "en-IN",
  hint,
  accent = "primary",
  isPercent = false,
}: {
  label: string;
  value: number;
  delta?: number;
  invertColors?: boolean;
  currency?: string;
  locale?: string;
  hint?: string;
  accent?: "primary" | "destructive" | "warning" | "success" | "muted";
  isPercent?: boolean;
}) {
  const positive = (delta ?? 0) >= 0;
  const goodDirection = invertColors ? !positive : positive;
  const dotClass = {
    primary: "bg-primary",
    destructive: "bg-destructive",
    warning: "bg-warning",
    success: "bg-success",
    muted: "bg-muted-foreground",
  }[accent];

  return (
    <Card className="h-full">
      <div className="p-4 md:p-5">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span aria-hidden className={cn("h-2 w-2 rounded-full shrink-0", dotClass)} />
          <span className="truncate">{label}</span>
        </div>
        <div className="text-xl md:text-2xl font-semibold tracking-tight tabular-nums text-foreground mt-2">
          <PrivateValue mask="••••••">
            {isPercent ? (
              <AnimatedNumber value={value} suffix="%" />
            ) : (
              <AnimatedCurrency value={value} currency={currency} locale={locale} />
            )}
          </PrivateValue>
        </div>
        <div className="flex items-center gap-2 mt-2 min-h-[20px]">
          {delta !== undefined && (
            <span
              className={cn(
                "inline-flex items-center text-xs font-medium gap-0.5 rounded-md px-1.5 py-0.5 tabular-nums",
                goodDirection
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              {positive ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(delta)}%
            </span>
          )}
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
      </div>
    </Card>
  );
}
