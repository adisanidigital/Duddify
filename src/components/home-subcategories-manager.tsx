"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CategoryIcon, ICON_NAMES } from "@/components/category-icon";
import { useAllTransactions } from "@/lib/hooks/use-data";
import { useHousehold } from "@/lib/hooks/use-household";
import {
  applyNoteBracketTag,
  BUILTIN_HOME_BUCKETS,
  getAllHomeBuckets,
  parseNoteBracketTag,
  useHomeTrackerSettings,
  type CustomHomeBucket,
  type HomeBucketDef,
  type HomePhase,
} from "@/lib/home-tracker";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCurrency } from "@/lib/utils";
import { Eye, EyeOff, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

const SUBCAT_COLORS = [
  "#0f766e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#ec4899",
  "#f43f5e",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#64748b",
];

export function HomeSubcategoriesManager({
  showHeaderAction = true,
}: {
  showHeaderAction?: boolean;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const { data: hh } = useHousehold();
  const { data: allTxs = [] } = useAllTransactions();
  const { settings, updateSettings } = useHomeTrackerSettings();

  const currency = hh?.currency ?? "INR";
  const locale = hh?.locale ?? "en-IN";

  const allBucketsWithHidden = React.useMemo(
    () => getAllHomeBuckets(settings, allTxs, { includeHidden: true }),
    [settings, allTxs]
  );

  const editableBuckets = React.useMemo(
    () =>
      allBucketsWithHidden.filter((b) => b.id !== "parents" && b.id !== "other"),
    [allBucketsWithHidden]
  );

  const purchaseBuckets = React.useMemo(
    () => editableBuckets.filter((b) => b.phase === "purchase"),
    [editableBuckets]
  );
  const renovationBuckets = React.useMemo(
    () => editableBuckets.filter((b) => b.phase === "renovation"),
    [editableBuckets]
  );

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingBucket, setEditingBucket] = React.useState<HomeBucketDef | null>(
    null
  );

  // Dialog form state
  const [name, setName] = React.useState("");
  const [fullLabel, setFullLabel] = React.useState("");
  const [phase, setPhase] = React.useState<HomePhase>("renovation");
  const [color, setColor] = React.useState(SUBCAT_COLORS[0]);
  const [icon, setIcon] = React.useState("hammer");
  const [budget, setBudget] = React.useState("");
  const [keywordsText, setKeywordsText] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const openCreate = () => {
    setEditingBucket(null);
    setName("");
    setFullLabel("");
    setPhase("renovation");
    setColor("#0ea5e9");
    setIcon("hammer");
    setBudget("");
    setKeywordsText("");
    setDialogOpen(true);
  };

  const openEdit = (b: HomeBucketDef) => {
    setEditingBucket(b);
    setName(b.shortLabel);
    setFullLabel(b.label);
    setPhase(b.phase === "purchase" ? "purchase" : "renovation");
    setColor(b.color);
    setIcon(b.icon);
    const curBudget = settings.bucketBudgets[b.id];
    setBudget(curBudget ? String(curBudget) : "");
    const customEntry = settings.customBuckets.find((cb) => cb.id === b.id);
    setKeywordsText(customEntry ? customEntry.keywords.join(", ") : "");
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const cleanShort = name.trim();
    if (!cleanShort) return toast.error("Sub-category name is required");
    const cleanFull = fullLabel.trim() || cleanShort;
    const budgetNum = budget.replace(/[^\d.]/g, "")
      ? parseFloat(budget.replace(/[^\d.]/g, ""))
      : 0;

    setSaving(true);

    if (!editingBucket) {
      // Create new custom sub-category
      const id =
        "custom-" +
        cleanShort
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 20) +
        "-" +
        Date.now().toString(36).slice(-3);

      const kwList = keywordsText
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      if (!kwList.includes(cleanShort.toLowerCase())) {
        kwList.unshift(cleanShort.toLowerCase());
      }

      const newCustom: CustomHomeBucket = {
        id,
        label: cleanFull,
        shortLabel: cleanShort,
        phase,
        color,
        icon,
        keywords: kwList,
      };

      updateSettings((prev) => {
        const nextBudgets = { ...prev.bucketBudgets };
        if (budgetNum > 0) nextBudgets[id] = budgetNum;
        return {
          ...prev,
          customBuckets: [...prev.customBuckets, newCustom],
          bucketBudgets: nextBudgets,
        };
      });

      setSaving(false);
      setDialogOpen(false);
      toast.success(`Created sub-category "${cleanShort}"`);
      return;
    }

    // Editing an existing sub-category (built-in OR custom)
    const targetId = editingBucket.id;
    const oldShort = editingBucket.shortLabel;
    const renamed = oldShort.toLowerCase() !== cleanShort.toLowerCase();

    updateSettings((prev) => {
      const nextBudgets = { ...prev.bucketBudgets };
      if (budgetNum > 0) nextBudgets[targetId] = budgetNum;
      else delete nextBudgets[targetId];

      const existingCustomIdx = prev.customBuckets.findIndex(
        (cb) => cb.id === targetId
      );
      let nextCustomBuckets = prev.customBuckets;

      if (existingCustomIdx >= 0) {
        const kwList = keywordsText
          .split(",")
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean);
        if (!kwList.includes(cleanShort.toLowerCase())) {
          kwList.unshift(cleanShort.toLowerCase());
        }
        nextCustomBuckets = prev.customBuckets.map((cb) =>
          cb.id === targetId
            ? {
                ...cb,
                label: cleanFull,
                shortLabel: cleanShort,
                phase,
                color,
                icon,
                keywords: kwList,
              }
            : cb
        );
      } else if (editingBucket.isCustom) {
        // Auto-discovered from note tag — promote to saved customBuckets so edits persist!
        nextCustomBuckets = [
          ...prev.customBuckets,
          {
            id: targetId,
            label: cleanFull,
            shortLabel: cleanShort,
            phase,
            color,
            icon,
            keywords: [cleanShort.toLowerCase(), oldShort.toLowerCase()],
          },
        ];
      }

      const nextOverrides = {
        ...(prev.bucketOverrides ?? {}),
        [targetId]: {
          ...(prev.bucketOverrides?.[targetId] ?? {}),
          label: cleanFull,
          shortLabel: cleanShort,
          color,
          icon,
        },
      };

      return {
        ...prev,
        bucketBudgets: nextBudgets,
        customBuckets: nextCustomBuckets,
        bucketOverrides: nextOverrides,
      };
    });

    // If renamed, also update any existing `[OldShortLabel]` bracket tags in Supabase
    // so both partners' devices see the new sub-category name in notes automatically!
    if (renamed && allTxs.length > 0) {
      const updatedBucketDef: HomeBucketDef = {
        ...editingBucket,
        label: cleanFull,
        shortLabel: cleanShort,
        legacyAliases: [
          ...(editingBucket.legacyAliases ?? []),
          oldShort.toLowerCase(),
          editingBucket.label.toLowerCase(),
        ],
      };
      const matchingTxs = allTxs.filter((tx) => {
        const matched = parseNoteBracketTag(tx.note, [editingBucket]);
        return matched?.id === targetId;
      });

      if (matchingTxs.length > 0) {
        await Promise.all(
          matchingTxs.map((tx) => {
            const nextNote = applyNoteBracketTag(
              tx.note,
              updatedBucketDef,
              allBucketsWithHidden
            );
            return supabase
              .from("transactions")
              .update({ note: nextNote })
              .eq("id", tx.id);
          })
        );
        qc.invalidateQueries({ queryKey: ["transactions"] });
      }
    }

    setSaving(false);
    setDialogOpen(false);
    toast.success(
      renamed
        ? `Renamed "${oldShort}" to "${cleanShort}"`
        : `Updated "${cleanShort}"`
    );
  };

  const toggleHidden = (b: HomeBucketDef) => {
    const currentlyHidden = Boolean(settings.bucketOverrides?.[b.id]?.hidden);
    updateSettings((prev) => ({
      ...prev,
      bucketOverrides: {
        ...(prev.bucketOverrides ?? {}),
        [b.id]: {
          ...(prev.bucketOverrides?.[b.id] ?? {}),
          hidden: !currentlyHidden,
        },
      },
    }));
    toast.success(
      currentlyHidden
        ? `Restored "${b.shortLabel}"`
        : `Hidden "${b.shortLabel}" from picker & tabs`
    );
  };

  const resetBuiltinOverride = (b: HomeBucketDef) => {
    const orig = BUILTIN_HOME_BUCKETS.find((x) => x.id === b.id);
    updateSettings((prev) => {
      const next = { ...(prev.bucketOverrides ?? {}) };
      delete next[b.id];
      return { ...prev, bucketOverrides: next };
    });
    toast.success(`Reset to default "${orig?.shortLabel ?? b.shortLabel}"`);
  };

  const deleteCustomBucket = (b: HomeBucketDef) => {
    updateSettings((prev) => {
      const nextOverrides = { ...(prev.bucketOverrides ?? {}) };
      nextOverrides[b.id] = { ...(nextOverrides[b.id] ?? {}), hidden: true };
      return {
        ...prev,
        customBuckets: prev.customBuckets.filter((cb) => cb.id !== b.id),
        bucketOverrides: nextOverrides,
      };
    });
    toast.success(`Removed "${b.shortLabel}"`);
  };

  const renderGroup = (title: string, subtitle: string, list: HomeBucketDef[]) => (
    <div className="space-y-2.5">
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h4>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {list.map((b) => {
          const isHidden = Boolean(settings.bucketOverrides?.[b.id]?.hidden);
          const hasOverride = Boolean(
            settings.bucketOverrides?.[b.id]?.label ||
              settings.bucketOverrides?.[b.id]?.shortLabel ||
              settings.bucketOverrides?.[b.id]?.color ||
              settings.bucketOverrides?.[b.id]?.icon
          );
          const bBudget = settings.bucketBudgets[b.id];

          return (
            <div
              key={b.id}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl border bg-card transition-colors",
                isHidden ? "opacity-55 bg-muted/30" : "hover:bg-accent/30"
              )}
            >
              <CategoryIcon name={b.icon} color={b.color} size={18} />
              <div
                onClick={() => openEdit(b)}
                className="flex-1 min-w-0 cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium truncate">
                    {b.shortLabel}
                  </span>
                  {b.isCustom && (
                    <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      Custom
                    </span>
                  )}
                  {isHidden && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      Hidden
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {bBudget
                    ? `Target budget: ${formatCurrency(bBudget, currency, locale)}`
                    : b.label !== b.shortLabel
                    ? b.label
                    : "Tap to rename, change icon, or set budget"}
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => openEdit(b)}
                  aria-label={`Edit ${b.shortLabel}`}
                  title="Rename or edit sub-category"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>

                {!b.isCustom && hasOverride && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground"
                    onClick={() => resetBuiltinOverride(b)}
                    aria-label="Reset to default name"
                    title="Reset to default"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                )}

                {b.isCustom ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteCustomBucket(b)}
                    aria-label={`Delete ${b.shortLabel}`}
                    title="Remove custom sub-category"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground"
                    onClick={() => toggleHidden(b)}
                    aria-label={isHidden ? "Show sub-category" : "Hide sub-category"}
                    title={isHidden ? "Show sub-category" : "Hide sub-category"}
                  >
                    {isHidden ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-base">
              Home Sub-categories ({editableBuckets.length})
            </CardTitle>
            <CardDescription>
              Rename, customise icons &amp; colors, set budgets, or add new sub-categories for your Home expenses, live sheets, and Excel export.
            </CardDescription>
          </div>
          {showHeaderAction && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New sub-category
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          {renderGroup(
            "Renovation, Interiors & Setup",
            "Each sub-category gets its own quick-pick pill when adding a Home expense and its own tab in Live Sheets & Excel.",
            renovationBuckets
          )}
          {renderGroup(
            "Purchase, Loan & Legal",
            "Consolidated together under the Purchase, Loan & Legal sheet.",
            purchaseBuckets
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingBucket ? "Edit sub-category" : "New Home sub-category"}
            </DialogTitle>
            <DialogDescription>
              {editingBucket
                ? "Renaming updates your Home Tracker, Add Expense chips, and Excel tabs while keeping all past transactions intact."
                : "Create a sub-category for your Home expenses and Excel workbook."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Sub-category / Tab Name</Label>
              <Input
                value={name}
                onChange={(e) => {
                  const v = e.target.value;
                  setName(v);
                  if (!editingBucket || fullLabel === editingBucket.shortLabel) {
                    setFullLabel(v);
                  }
                }}
                placeholder="e.g. Carpentry, Electrician, Solar, Flooring…"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label>Full Display Title (optional)</Label>
              <Input
                value={fullLabel}
                onChange={(e) => setFullLabel(e.target.value)}
                placeholder="e.g. Carpentry & Modular Kitchen"
              />
            </div>

            {(!editingBucket || editingBucket.isCustom) && (
              <div className="space-y-1.5">
                <Label>Group</Label>
                <Select
                  value={phase}
                  onValueChange={(v) => setPhase(v as HomePhase)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="renovation">
                      Renovation, Interiors &amp; Setup (Dedicated Tab)
                    </SelectItem>
                    <SelectItem value="purchase">
                      Purchase, Loan &amp; Legal
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {SUBCAT_COLORS.map((cl) => (
                  <button
                    key={cl}
                    type="button"
                    onClick={() => setColor(cl)}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 transition-transform",
                      color === cl
                        ? "border-foreground scale-110"
                        : "border-transparent"
                    )}
                    style={{ background: cl }}
                    aria-label={cl}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Icon</Label>
              <div className="grid grid-cols-7 gap-1.5 max-h-40 overflow-y-auto p-1 rounded-lg border bg-muted/20">
                {ICON_NAMES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setIcon(n)}
                    className={cn(
                      "p-2 rounded-lg border transition-colors grid place-items-center",
                      icon === n
                        ? "border-primary bg-primary/10"
                        : "border-transparent hover:bg-accent"
                    )}
                  >
                    <CategoryIcon name={n} color={color} size={16} />
                  </button>
                ))}
              </div>
            </div>

            {(!editingBucket || editingBucket.isCustom) && (
              <div className="space-y-1.5">
                <Label>Auto-match note keywords (comma separated, optional)</Label>
                <Input
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="e.g. solar, inverter, rooftop"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Target budget (optional)</Label>
              <Input
                inputMode="decimal"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="0"
              />
            </div>

            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full"
            >
              {saving ? "Saving…" : "Save sub-category"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
