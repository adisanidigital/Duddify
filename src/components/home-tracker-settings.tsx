"use client";

import * as React from "react";
import Link from "next/link";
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
import { Separator } from "@/components/ui/separator";
import { CategoryIcon, ICON_NAMES } from "@/components/category-icon";
import { useCategories } from "@/lib/hooks/use-data";
import { useHousehold } from "@/lib/hooks/use-household";
import {
  getActiveHomeCategoryIds,
  getAllHomeBuckets,
  getAutoHomeCategories,
  PHASE_META,
  useHomeTrackerSettings,
  type CustomHomeBucket,
  type HomeDatePreset,
  type HomePhase,
  type ParentContributionMode,
} from "@/lib/home-tracker";
import type { TxType } from "@/lib/types";
import { cn, formatCurrency } from "@/lib/utils";
import {
  Home,
  Plus,
  Trash2,
  RotateCcw,
  Share2,
  Upload,
  Check,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

const PRESET_OPTIONS: { id: HomeDatePreset; label: string }[] = [
  { id: "all", label: "All time (entire house project)" },
  { id: "this-year", label: "This year" },
  { id: "last-6m", label: "Last 6 months" },
  { id: "last-3m", label: "Last 3 months" },
  { id: "this-month", label: "This month" },
  { id: "last-year", label: "Last year" },
  { id: "custom", label: "Custom date range" },
];

const BUCKET_COLORS = [
  "#0ea5e9", "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e",
  "#f97316", "#f59e0b", "#eab308", "#10b981", "#14b8a6", "#06b6d4",
];

/**
 * Reusable settings controls for the Home & Renovation Tracker.
 * Rendered both inside `/settings` (as a Card) and inside `/home-tracker`
 * (inside a Dialog / Sheet so users never have to leave the tracker).
 */
export function HomeTrackerSettingsBody({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { data: hh } = useHousehold();
  const { data: categories = [] } = useCategories({ includeArchived: true });
  const {
    settings,
    updateSettings,
    resetSettings,
    exportSettingsJson,
    importSettingsJson,
  } = useHomeTrackerSettings();

  const currency = hh?.currency ?? "INR";
  const locale = hh?.locale ?? "en-IN";

  const autoCats = React.useMemo(() => getAutoHomeCategories(categories), [categories]);
  const autoIds = React.useMemo(() => new Set(autoCats.map((c) => c.id)), [autoCats]);
  const activeIds = React.useMemo(
    () => getActiveHomeCategoryIds(categories, settings),
    [categories, settings]
  );
  const allBuckets = React.useMemo(() => getAllHomeBuckets(settings), [settings]);

  // Budget input local text
  const [budgetText, setBudgetText] = React.useState<string>(
    settings.projectBudget ? String(settings.projectBudget) : ""
  );
  React.useEffect(() => {
    setBudgetText(settings.projectBudget ? String(settings.projectBudget) : "");
  }, [settings.projectBudget]);

  // New keyword rule form
  const [ruleKw, setRuleKw] = React.useState("");
  const [ruleBucketId, setRuleBucketId] = React.useState("carpentry");

  // New custom bucket form
  const [showNewBucket, setShowNewBucket] = React.useState(false);
  const [newBucketLabel, setNewBucketLabel] = React.useState("");
  const [newBucketPhase, setNewBucketPhase] = React.useState<HomePhase>("renovation");
  const [newBucketColor, setNewBucketColor] = React.useState(BUCKET_COLORS[0]);
  const [newBucketIcon, setNewBucketIcon] = React.useState("hammer");
  const [newBucketKeywords, setNewBucketKeywords] = React.useState("");

  // Import JSON state
  const [showImport, setShowImport] = React.useState(false);
  const [importText, setImportText] = React.useState("");

  const toggleCategory = (catId: string) => {
    const currentlyOn = activeIds.has(catId);
    const isAuto = autoIds.has(catId);
    updateSettings((prev) => {
      const inc = new Set(prev.includedCategoryIds);
      const exc = new Set(prev.excludedCategoryIds);
      if (currentlyOn) {
        inc.delete(catId);
        if (isAuto) exc.add(catId);
      } else {
        exc.delete(catId);
        if (!isAuto) inc.add(catId);
      }
      return {
        ...prev,
        includedCategoryIds: [...inc],
        excludedCategoryIds: [...exc],
      };
    });
  };

  const toggleTxType = (t: TxType) => {
    updateSettings((prev) => ({
      ...prev,
      includeTypes: {
        ...prev.includeTypes,
        [t]: !prev.includeTypes[t],
      },
    }));
  };

  const saveProjectBudget = () => {
    const cleaned = budgetText.replace(/[^\d.]/g, "");
    const num = cleaned ? parseFloat(cleaned) : null;
    updateSettings({ projectBudget: num && num > 0 ? num : null });
    toast.success(num && num > 0 ? "Home budget updated" : "Home budget cleared");
  };

  const addKeywordRule = () => {
    const kw = ruleKw.trim();
    if (!kw) return toast.error("Enter a note keyword or vendor name");
    updateSettings((prev) => ({
      ...prev,
      customRules: [
        {
          id: `rule-${Date.now()}`,
          keyword: kw,
          bucketId: ruleBucketId,
        },
        ...prev.customRules.filter(
          (r) => r.keyword.toLowerCase() !== kw.toLowerCase()
        ),
      ],
    }));
    setRuleKw("");
    toast.success(`Notes containing "${kw}" will map to this section`);
  };

  const removeRule = (id: string) => {
    updateSettings((prev) => ({
      ...prev,
      customRules: prev.customRules.filter((r) => r.id !== id),
    }));
  };

  const addCustomBucket = () => {
    const label = newBucketLabel.trim();
    if (!label) return toast.error("Enter a name for the custom section");
    const keywords = newBucketKeywords
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const bucket: CustomHomeBucket = {
      id: `custom-${Date.now()}`,
      label,
      shortLabel: label.slice(0, 20),
      phase: newBucketPhase,
      color: newBucketColor,
      icon: newBucketIcon,
      keywords,
    };
    updateSettings((prev) => ({
      ...prev,
      customBuckets: [...prev.customBuckets, bucket],
    }));
    setNewBucketLabel("");
    setNewBucketKeywords("");
    setShowNewBucket(false);
    toast.success(`Added "${label}" to Home Tracker`);
  };

  const removeCustomBucket = (id: string) => {
    updateSettings((prev) => ({
      ...prev,
      customBuckets: prev.customBuckets.filter((b) => b.id !== id),
    }));
  };

  const copySettingsForPartner = async () => {
    const json = exportSettingsJson();
    try {
      await navigator.clipboard.writeText(json);
      toast.success("Tracker settings copied — share with your partner to import");
    } catch {
      toast.error("Couldn't copy settings");
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Default Date Window */}
      <div className="space-y-2">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
          Default Date Range
        </Label>
        <Select
          value={settings.datePreset}
          onValueChange={(v) => updateSettings({ datePreset: v as HomeDatePreset })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRESET_OPTIONS.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {settings.datePreset === "custom" && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">From date</Label>
              <Input
                type="date"
                value={settings.customFrom}
                onChange={(e) => updateSettings({ customFrom: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">To date</Label>
              <Input
                type="date"
                value={settings.customTo}
                onChange={(e) => updateSettings({ customTo: e.target.value })}
              />
            </div>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Defaults to <strong>All time</strong> so your down payment, legal fees, EMIs, and ongoing renovation expenses all show together.
        </p>
      </div>

      <Separator />

      {/* 2. Tracked Categories */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">
            Categories Feeding Home Tracker
          </Label>
          <span className="text-[11px] text-muted-foreground">
            {activeIds.size} selected
          </span>
        </div>
        {categories.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Loading household categories…
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => {
              const on = activeIds.has(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCategory(c.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border pl-1.5 pr-2.5 py-1 text-xs transition-all",
                    on
                      ? "border-primary bg-primary/10 text-foreground font-medium ring-1 ring-primary/30"
                      : "border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <CategoryIcon name={c.icon} color={c.color} size={12} />
                  <span>{c.name}</span>
                  {c.type !== "expense" && (
                    <span className="text-[9px] uppercase opacity-70">({c.type})</span>
                  )}
                  {on && <Check className="h-3 w-3 text-primary" />}
                </button>
              );
            })}
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Your <strong>Home</strong> category is selected automatically. Tap any other category (e.g. <em>Rent / EMI</em> or <em>Real Estate</em>) if you also logged house items there.
        </p>
      </div>

      {/* 3. Transaction Types & Cross-Note Scanning */}
      <div className="space-y-2.5">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
          Smart Filters &amp; Parents&apos; Contributions
        </Label>

        <div className="flex flex-wrap gap-1.5">
          {(["expense", "investment", "income", "transfer"] as TxType[]).map((t) => {
            const on = settings.includeTypes[t];
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleTxType(t)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs capitalize transition-colors",
                  on
                    ? "border-primary bg-primary/10 text-primary font-medium"
                    : "border-border text-muted-foreground hover:bg-accent"
                )}
              >
                {on ? "✓ " : ""}{t}s
              </button>
            );
          })}
        </div>

        <SettingSwitchRow
          title="Auto-detect parent contributions in Income / Transfers"
          description="Includes income/transfer entries from other categories when notes mention both the house and parents/family."
          checked={settings.autoDetectParentInflows}
          onChange={(v) => updateSettings({ autoDetectParentInflows: v })}
        />

        <SettingSwitchRow
          title="Scan notes across all categories for Home items"
          description="Also include entries in other categories if the note explicitly mentions 'home loan', 'down payment', 'stamp duty', '[Home]', etc."
          checked={settings.crossScanAllCategories}
          onChange={(v) => updateSettings({ crossScanAllCategories: v })}
        />

        <div className="space-y-1.5 pt-1">
          <Label className="text-xs">How should Parents&apos; Contributions affect totals?</Label>
          <Select
            value={settings.parentContributionMode}
            onValueChange={(v) =>
              updateSettings({ parentContributionMode: v as ParentContributionMode })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="offset">
                Funding offset — deduct from Couple&apos;s Net Out-of-Pocket
              </SelectItem>
              <SelectItem value="paid_by_parents">
                Paid directly by parents — add to Total Project Cost &amp; deduct for Net Out-of-Pocket
              </SelectItem>
              <SelectItem value="regular">
                Regular category — count alongside all other Home expenses
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Separator />

      {/* 4. Overall Home / Renovation Budget */}
      <div className="space-y-2">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
          Overall Home / Renovation Budget (Optional)
        </Label>
        <div className="flex gap-2">
          <Input
            inputMode="decimal"
            placeholder={`e.g. 2500000 (${currency})`}
            value={budgetText}
            onChange={(e) => setBudgetText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveProjectBudget()}
          />
          <Button type="button" variant="outline" onClick={saveProjectBudget}>
            Save
          </Button>
        </div>
        {settings.projectBudget && (
          <p className="text-[11px] text-muted-foreground">
            Current target:{" "}
            <span className="font-medium text-foreground">
              {formatCurrency(settings.projectBudget, currency, locale)}
            </span>
          </p>
        )}
      </div>

      <Separator />

      {/* 5. Custom Note Keyword Rules */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">
              Note Keyword &amp; Vendor Rules
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Map contractor names or custom words in your notes (e.g. &ldquo;Ramesh&rdquo; → Carpentry)
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="Note word or vendor name…"
            value={ruleKw}
            onChange={(e) => setRuleKw(e.target.value)}
            className="flex-1"
            onKeyDown={(e) => e.key === "Enter" && addKeywordRule()}
          />
          <Select value={ruleBucketId} onValueChange={setRuleBucketId}>
            <SelectTrigger className="sm:w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {allBuckets
                .filter((b) => b.id !== "other")
                .map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.shortLabel}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Button type="button" onClick={addKeywordRule} className="shrink-0">
            <Plus className="h-4 w-4" /> Add rule
          </Button>
        </div>

        {settings.customRules.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {settings.customRules.map((r) => {
              const target = allBuckets.find((b) => b.id === r.bucketId);
              return (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-accent/50 px-2.5 py-1 text-xs"
                >
                  <span className="font-medium">&ldquo;{r.keyword}&rdquo;</span>
                  <span className="text-muted-foreground">→</span>
                  <span style={{ color: target?.color }} className="font-medium">
                    {target?.shortLabel ?? r.bucketId}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRule(r.id)}
                    className="text-muted-foreground hover:text-destructive ml-0.5"
                    aria-label={`Delete rule ${r.keyword}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. Custom Sub-Categories */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">
            Custom Tracker Sections ({settings.customBuckets.length})
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowNewBucket((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" /> New section
          </Button>
        </div>

        {showNewBucket && (
          <div className="rounded-xl border bg-accent/30 p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Section name</Label>
                <Input
                  placeholder="e.g. Solar & Inverter"
                  value={newBucketLabel}
                  onChange={(e) => setNewBucketLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Group</Label>
                <Select
                  value={newBucketPhase}
                  onValueChange={(v) => setNewBucketPhase(v as HomePhase)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PHASE_META) as HomePhase[]).map((ph) => (
                      <SelectItem key={ph} value={ph}>
                        {PHASE_META[ph].shortLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Note keywords (comma-separated)</Label>
              <Input
                placeholder="e.g. solar, rooftop, net meter"
                value={newBucketKeywords}
                onChange={(e) => setNewBucketKeywords(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Label className="text-xs mr-1">Color:</Label>
              {BUCKET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewBucketColor(c)}
                  className={cn(
                    "h-6 w-6 rounded-full border-2 transition-transform",
                    newBucketColor === c ? "border-foreground scale-110" : "border-transparent"
                  )}
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1 rounded border bg-background/60">
              {ICON_NAMES.slice(0, 28).map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setNewBucketIcon(ic)}
                  className={cn(
                    "p-1.5 rounded-md border",
                    newBucketIcon === ic ? "border-primary bg-primary/10" : "border-transparent hover:bg-accent"
                  )}
                >
                  <CategoryIcon name={ic} color={newBucketColor} size={14} />
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowNewBucket(false)}>
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={addCustomBucket}>
                Create section
              </Button>
            </div>
          </div>
        )}

        {settings.customBuckets.length > 0 && (
          <div className="space-y-1.5">
            {settings.customBuckets.map((cb) => (
              <div
                key={cb.id}
                className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CategoryIcon name={cb.icon} color={cb.color} size={14} />
                  <div className="truncate">
                    <span className="font-medium">{cb.label}</span>
                    {cb.keywords.length > 0 && (
                      <span className="text-muted-foreground ml-1.5">
                        ({cb.keywords.join(", ")})
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => removeCustomBucket(cb.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* 7. Display & Navigation Preferences */}
      <div className="space-y-2.5">
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
          App Placement
        </Label>
        <SettingSwitchRow
          title="Show live Home & Renovation card on Overview"
          description="Displays a real-time summary widget on the main Overview screen."
          checked={settings.showOnOverview}
          onChange={(v) => updateSettings({ showOnOverview: v })}
        />
        <SettingSwitchRow
          title="Pin Home Tracker in mobile bottom bar"
          description="Adds a quick 1-tap Home Tracker shortcut right in your phone's bottom navigation bar."
          checked={settings.pinToMobileNav}
          onChange={(v) => updateSettings({ pinToMobileNav: v })}
        />
      </div>

      {/* 8. Sync / Share Config with Partner & Reset */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copySettingsForPartner}>
            <Share2 className="h-3.5 w-3.5" /> Share rules with partner
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowImport((v) => !v)}
          >
            <Upload className="h-3.5 w-3.5" /> Import rules
          </Button>
        </div>
        {!compact && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              resetSettings();
              toast.success("Home Tracker settings reset to defaults");
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset defaults
          </Button>
        )}
      </div>

      {showImport && (
        <div className="rounded-lg border p-3 space-y-2 bg-accent/20">
          <Label className="text-xs">Paste settings JSON from your partner</Label>
          <Input
            placeholder='{"datePreset":"all", ...}'
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowImport(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (importSettingsJson(importText)) {
                  toast.success("Tracker rules imported");
                  setImportText("");
                  setShowImport(false);
                } else {
                  toast.error("Invalid settings code");
                }
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function HomeTrackerSettingsCard() {
  return (
    <Card id="home-tracker-settings">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-4 w-4 text-primary" /> Home &amp; Renovation Tracker
            </CardTitle>
            <CardDescription>
              Configure date range, tracked categories, parent contributions &amp; note keyword rules
            </CardDescription>
          </div>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link href="/home-tracker">
              Open tracker <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <HomeTrackerSettingsBody />
      </CardContent>
    </Card>
  );
}

function SettingSwitchRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg bg-accent/40 p-3">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium">{title}</div>
        <div className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
          {description}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors shrink-0 mt-0.5",
          checked ? "bg-primary" : "bg-input"
        )}
      >
        <motion.span
          layout
          className="block h-5 w-5 rounded-full bg-background shadow-md absolute top-0.5"
          animate={{ left: checked ? 22 : 2 }}
          transition={{ type: "spring", stiffness: 480, damping: 30 }}
        />
      </button>
    </div>
  );
}
