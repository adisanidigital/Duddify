"use client";

import * as React from "react";
import type { Category, Profile, Transaction, TxType } from "@/lib/types";
import { useHousehold } from "@/lib/hooks/use-household";
import { endOfMonth, isoDate, monthKey, startOfMonth } from "@/lib/utils";

export type HomePhase = "purchase" | "renovation" | "contribution";

export interface HomeBucketDef {
  id: string;
  label: string;
  shortLabel: string;
  phase: HomePhase;
  color: string;
  icon: string;
  description: string;
  strongPhrases: string[];
  wordTokens: string[];
  stems: string[];
  isCustom?: boolean;
}

export interface CustomHomeBucket {
  id: string;
  label: string;
  shortLabel?: string;
  phase: HomePhase;
  color: string;
  icon: string;
  keywords: string[];
}

export interface CustomKeywordRule {
  id: string;
  keyword: string;
  bucketId: string;
}

export type HomeDatePreset =
  | "all"
  | "this-month"
  | "last-3m"
  | "last-6m"
  | "this-year"
  | "last-year"
  | "custom";

export type ParentContributionMode = "offset" | "paid_by_parents" | "regular";

export interface HomeTrackerSettings {
  datePreset: HomeDatePreset;
  customFrom: string;
  customTo: string;
  includedCategoryIds: string[];
  excludedCategoryIds: string[];
  autoDetectParentInflows: boolean;
  crossScanAllCategories: boolean;
  includeTypes: Record<TxType, boolean>;
  parentContributionMode: ParentContributionMode;
  projectBudget: number | null;
  bucketBudgets: Record<string, number>;
  customBuckets: CustomHomeBucket[];
  customRules: CustomKeywordRule[];
  txOverrides: Record<string, string>;
  showOnOverview: boolean;
  pinToMobileNav: boolean;
}

export const DEFAULT_HOME_SETTINGS: HomeTrackerSettings = {
  datePreset: "all",
  customFrom: "",
  customTo: "",
  includedCategoryIds: [],
  excludedCategoryIds: [],
  autoDetectParentInflows: true,
  crossScanAllCategories: false,
  includeTypes: {
    expense: true,
    investment: true,
    income: true,
    transfer: true,
  },
  parentContributionMode: "offset",
  projectBudget: null,
  bucketBudgets: {},
  customBuckets: [],
  customRules: [],
  txOverrides: {},
  showOnOverview: true,
  pinToMobileNav: false,
};

export const PHASE_META: Record<
  HomePhase,
  { label: string; shortLabel: string; description: string; color: string }
> = {
  purchase: {
    label: "Purchase, Loan & Legal",
    shortLabel: "Purchase & Loan",
    description: "Down payment, home loan EMIs, stamp duty, registration & legal fees",
    color: "#6366f1",
  },
  renovation: {
    label: "Renovation, Interiors & Setup",
    shortLabel: "Renovation & Works",
    description: "Water, plumbing, carpentry, electrical, civil, painting, appliances & more",
    color: "#f59e0b",
  },
  contribution: {
    label: "Parents & Family Contributions",
    shortLabel: "Family Contributions",
    description: "Support and contributions from parents & family towards the house",
    color: "#10b981",
  },
};

export const BUILTIN_HOME_BUCKETS: HomeBucketDef[] = [
  {
    id: "downpayment",
    label: "Down Payment & Purchase",
    shortLabel: "Down Payment",
    phase: "purchase",
    color: "#0ea5e9",
    icon: "key-round",
    description: "Booking token, down payment, margin money, builder or seller payments",
    strongPhrases: [
      "down payment",
      "downpayment",
      "down-payment",
      "booking amount",
      "booking token",
      "token amount",
      "token advance",
      "earnest money",
      "margin money",
      "self contribution",
      "own contribution",
      "sale consideration",
      "seller payment",
      "paid to seller",
      "paid to builder",
      "builder demand",
      "builder installment",
      "builder payment",
      "house purchase",
      "flat purchase",
      "property purchase",
      "allotment",
    ],
    wordTokens: ["token", "booking", "seller", "builder", "tranche"],
    stems: ["downpay", "allotment"],
  },
  {
    id: "loan",
    label: "Loan & EMI Paid",
    shortLabel: "Loan & EMI",
    phase: "purchase",
    color: "#6366f1",
    icon: "landmark",
    description: "Monthly EMIs, home loan prepayments, principal, interest & bank fees",
    strongPhrases: [
      "home loan",
      "house loan",
      "housing loan",
      "loan emi",
      "pre emi",
      "pre-emi",
      "part payment",
      "part prepayment",
      "loan prepayment",
      "loan principal",
      "loan interest",
      "processing fee",
      "loan processing",
      "modt",
      "cersai",
      "bank valuation",
      "loan insurance",
      "lic hfl",
      "bajaj housing",
      "sbi loan",
      "hdfc loan",
      "icici loan",
      "axis loan",
      "kotak loan",
      "bank of baroda",
    ],
    wordTokens: [
      "loan",
      "emi",
      "emis",
      "hdfc",
      "sbi",
      "icici",
      "kotak",
      "modt",
      "cersai",
      "principal",
    ],
    stems: ["mortgage", "prepay", "disburse"],
  },
  {
    id: "legal",
    label: "Legal, Stamp Duty & Reg.",
    shortLabel: "Legal & Fees",
    phase: "purchase",
    color: "#8b5cf6",
    icon: "scale",
    description: "Lawyer fees, stamp duty, registration, sale deed, khata, EC & brokerage",
    strongPhrases: [
      "legal fee",
      "legal fees",
      "legal charge",
      "legal opinion",
      "stamp duty",
      "sale deed",
      "sale agreement",
      "agreement to sell",
      "sub registrar",
      "registrar office",
      "khata transfer",
      "e-khata",
      "ekhata",
      "encumbrance",
      "property tax",
      "society transfer",
      "transfer fee",
      "document writer",
      "deed drafting",
      "title verification",
    ],
    wordTokens: [
      "legal",
      "lawyer",
      "advocate",
      "notary",
      "khata",
      "ec",
      "noc",
      "rera",
      "broker",
      "deed",
      "challan",
    ],
    stems: ["registr", "franking", "mutation", "brokerage", "stamp"],
  },
  {
    id: "water",
    label: "Water, Borewell & Tank",
    shortLabel: "Water",
    phase: "renovation",
    color: "#06b6d4",
    icon: "droplets",
    description: "Water supply, borewell, sump, overhead tank, motor/pump, RO & waterproofing",
    strongPhrases: [
      "water tank",
      "overhead tank",
      "underground sump",
      "water sump",
      "water motor",
      "submersible pump",
      "pressure pump",
      "booster pump",
      "water pump",
      "water purifier",
      "ro purifier",
      "water softener",
      "water connection",
      "water meter",
      "water bill",
      "water tanker",
      "tanker water",
      "cauvery water",
      "rainwater",
      "dr fixit",
      "dr. fixit",
      "damp proof",
    ],
    wordTokens: [
      "water",
      "borewell",
      "sump",
      "sintex",
      "ro",
      "aquaguard",
      "kent",
      "livpure",
      "bwssb",
      "cauvery",
      "tanker",
      "seepage",
    ],
    stems: ["waterproof", "borewell", "softener"],
  },
  {
    id: "plumbing",
    label: "Plumbing & Sanitary",
    shortLabel: "Plumbing",
    phase: "renovation",
    color: "#14b8a6",
    icon: "wrench",
    description: "Plumber labour, pipes, bathroom fittings, taps, commode, sink & geyser",
    strongPhrases: [
      "bathroom fitting",
      "bathroom fittings",
      "sanitary ware",
      "sanitaryware",
      "wash basin",
      "washbasin",
      "kitchen sink",
      "floor trap",
      "angle valve",
      "health faucet",
      "flush tank",
      "concealed cistern",
      "wall mixer",
      "rain shower",
      "water heater",
      "solar heater",
      "cpvc pipe",
      "upvc pipe",
      "pvc pipe",
    ],
    wordTokens: [
      "tap",
      "taps",
      "faucet",
      "mixer",
      "diverter",
      "shower",
      "commode",
      "wc",
      "basin",
      "sink",
      "geyser",
      "racold",
      "ao smith",
      "jaquar",
      "jaguar",
      "kohler",
      "grohe",
      "hindware",
      "cera",
      "parryware",
      "astral",
      "ashirvad",
      "carysil",
      "cpvc",
      "pvc",
      "drain",
      "pipe",
      "pipes",
    ],
    stems: ["plumb", "sanitary", "cistern"],
  },
  {
    id: "carpentry",
    label: "Carpentry & Woodwork",
    shortLabel: "Carpentry",
    phase: "renovation",
    color: "#f59e0b",
    icon: "hammer",
    description: "Carpenter, plywood, laminates, modular kitchen, wardrobes, doors & hardware",
    strongPhrases: [
      "modular kitchen",
      "kitchen cabinet",
      "kitchen cabinets",
      "kitchen woodwork",
      "tv unit",
      "crockery unit",
      "pooja unit",
      "mandir unit",
      "shoe rack",
      "study table",
      "dressing unit",
      "vanity unit",
      "main door",
      "teak wood",
      "wood frame",
      "door frame",
      "flush door",
      "tandem box",
      "soft close",
      "edge band",
      "century ply",
      "royal touche",
      "hydraulic bed",
    ],
    wordTokens: [
      "ply",
      "mdf",
      "hdhmr",
      "bwp",
      "bwmr",
      "mica",
      "veneer",
      "fevicol",
      "hettich",
      "hafele",
      "ebco",
      "godrej",
      "merino",
      "greenlam",
      "greenply",
      "hinge",
      "hinges",
      "handle",
      "handles",
      "latch",
      "lock",
      "door",
      "doors",
      "shutter",
      "shutters",
      "loft",
      "shelf",
      "shelves",
      "cot",
      "wood",
    ],
    stems: ["carpent", "woodwork", "plywood", "laminat", "wardrobe", "cupboard", "cabinet", "hardware"],
  },
  {
    id: "electrical",
    label: "Electrical & Lighting",
    shortLabel: "Electrical",
    phase: "renovation",
    color: "#eab308",
    icon: "zap",
    description: "Electrician, wiring, switches, MCB/DB, lights, fans, inverter & UPS",
    strongPhrases: [
      "db box",
      "distribution board",
      "profile light",
      "cove light",
      "spot light",
      "cob light",
      "tube light",
      "ceiling fan",
      "exhaust fan",
      "ups wiring",
      "switch board",
      "switchboard",
      "rr kabel",
      "gm switch",
    ],
    wordTokens: [
      "wire",
      "wires",
      "cable",
      "cables",
      "switch",
      "switches",
      "socket",
      "mcb",
      "rccb",
      "led",
      "leds",
      "bulb",
      "bulbs",
      "light",
      "lights",
      "fan",
      "fans",
      "ups",
      "polycab",
      "finolex",
      "havells",
      "anchor",
      "legrand",
      "schneider",
      "atomberg",
      "crompton",
      "orient",
      "luminous",
    ],
    stems: ["electric", "wiring", "chandelier", "inverter", "earthing", "conduit", "lighting"],
  },
  {
    id: "civil",
    label: "Civil, Tiles & Flooring",
    shortLabel: "Civil & Tiles",
    phase: "renovation",
    color: "#f97316",
    icon: "hard-hat",
    description: "Masonry, cement, sand, wall changes, tiles, granite, marble & flooring",
    strongPhrases: [
      "civil work",
      "wall breaking",
      "core cutting",
      "aac block",
      "aac blocks",
      "m sand",
      "m-sand",
      "p-sand",
      "tile adhesive",
      "epoxy grout",
      "kitchen platform",
      "kitchen countertop",
      "wooden flooring",
      "vinyl flooring",
    ],
    wordTokens: [
      "civil",
      "mason",
      "mistri",
      "sand",
      "msand",
      "brick",
      "bricks",
      "block",
      "blocks",
      "tile",
      "tiles",
      "dado",
      "grout",
      "roff",
      "kajaria",
      "somany",
      "nitco",
      "ultratech",
      "ambuja",
      "laticrete",
    ],
    stems: [
      "masonry",
      "cement",
      "plaster",
      "demolit",
      "tiling",
      "vitrified",
      "granite",
      "marble",
      "quartz",
      "countertop",
      "skirting",
      "flooring",
      "concrete",
    ],
  },
  {
    id: "painting",
    label: "Painting, Ceiling & Polish",
    shortLabel: "Paint & Ceiling",
    phase: "renovation",
    color: "#ec4899",
    icon: "paintbrush",
    description: "Interior/exterior paint, primer, putty, wood polish, false ceiling & POP",
    strongPhrases: [
      "false ceiling",
      "gypsum ceiling",
      "pop ceiling",
      "grid ceiling",
      "saint gobain",
      "asian paints",
      "birla opus",
      "birla white",
      "jk putty",
      "wall putty",
      "wood polish",
      "pu polish",
      "duco paint",
      "texture paint",
      "tractor emulsion",
    ],
    wordTokens: [
      "paint",
      "paints",
      "primer",
      "putty",
      "royale",
      "apcolite",
      "apex",
      "berger",
      "nerolac",
      "dulux",
      "duco",
      "enamel",
      "pop",
      "gypsum",
      "polish",
    ],
    stems: ["painter", "painting", "emulsion", "melamine", "ceiling", "wallpaper"],
  },
  {
    id: "fabrication",
    label: "Grill, Windows & Glass",
    shortLabel: "Grill & Glass",
    phase: "renovation",
    color: "#3b82f6",
    icon: "layers",
    description: "Safety grills, MS/SS fabrication, UPVC windows, mosquito mesh, glass & mirrors",
    strongPhrases: [
      "safety grill",
      "balcony grill",
      "invisible grill",
      "safety door",
      "ms gate",
      "ss railing",
      "glass railing",
      "mosquito mesh",
      "pleated mesh",
      "upvc window",
      "upvc windows",
      "sliding window",
      "toughened glass",
      "shower partition",
      "glass partition",
    ],
    wordTokens: [
      "grill",
      "grills",
      "railing",
      "mesh",
      "upvc",
      "fenesta",
      "glass",
      "mirror",
      "mirrors",
      "pergola",
      "skylight",
      "gate",
    ],
    stems: ["fabricat", "welding", "aluminium", "window", "partition", "roofing"],
  },
  {
    id: "design",
    label: "Architect, Design & Labour",
    shortLabel: "Design & Labour",
    phase: "renovation",
    color: "#a855f7",
    icon: "briefcase",
    description: "Architect, interior design, turnkey contractor, site labour, debris & deep clean",
    strongPhrases: [
      "interior design",
      "interior designer",
      "floor plan",
      "3d design",
      "site supervision",
      "design cafe",
      "debris removal",
      "garbage disposal",
      "deep clean",
      "deep cleaning",
    ],
    wordTokens: [
      "3d",
      "vastu",
      "vaastu",
      "turnkey",
      "livspace",
      "homelane",
      "labour",
      "labor",
      "helper",
      "coolie",
      "porter",
      "debris",
    ],
    stems: ["architect", "designer", "contractor", "supervis", "unloading", "cleaning"],
  },
  {
    id: "appliances",
    label: "Appliances, Furniture & Decor",
    shortLabel: "Appliances & Decor",
    phase: "renovation",
    color: "#f43f5e",
    icon: "sofa",
    description: "Kitchen chimney/hob, AC, white goods, sofa, beds, mattress, curtains & decor",
    strongPhrases: [
      "washing machine",
      "air conditioner",
      "split ac",
      "gas stove",
      "dining table",
      "coffee table",
      "center table",
      "curtain rod",
      "curtain rods",
      "roman blind",
      "indoor plant",
    ],
    wordTokens: [
      "chimney",
      "faber",
      "elica",
      "kaff",
      "hob",
      "dishwasher",
      "bosch",
      "fridge",
      "ac",
      "daikin",
      "voltas",
      "lg",
      "samsung",
      "ifb",
      "oven",
      "otg",
      "microwave",
      "sofa",
      "couch",
      "recliner",
      "chair",
      "chairs",
      "bed",
      "wakefit",
      "sleepwell",
      "rug",
      "carpet",
      "blinds",
      "decor",
    ],
    stems: ["appliance", "refrigerat", "furniture", "mattress", "curtain"],
  },
  {
    id: "shifting",
    label: "Shifting, Pooja & Society",
    shortLabel: "Shifting & Society",
    phase: "renovation",
    color: "#84cc16",
    icon: "truck",
    description: "Packers & movers, housewarming pooja, society maintenance, corpus & utility setup",
    strongPhrases: [
      "packers and movers",
      "packers & movers",
      "griha pravesh",
      "grihapravesh",
      "gruhapravesam",
      "house warming",
      "housewarming",
      "corpus fund",
      "sinking fund",
      "society maintenance",
      "electricity bill",
      "eb bill",
      "gas connection",
      "piped gas",
    ],
    wordTokens: [
      "packers",
      "movers",
      "havan",
      "homam",
      "pandit",
      "purohit",
      "society",
      "corpus",
      "bescom",
    ],
    stems: ["shifting", "housewarm", "gruhapraves", "maintenan", "associat"],
  },
  {
    id: "parents",
    label: "Parents & Family Contributions",
    shortLabel: "Parents' Contribution",
    phase: "contribution",
    color: "#10b981",
    icon: "heart-handshake",
    description:
      "Contributions, gifts, or direct payments from Appayya, Maava, Ajji, parents & family",
    strongPhrases: [
      "from appayya",
      "by appayya",
      "appayya contribution",
      "from maava",
      "by maava",
      "maava contribution",
      "from mava",
      "by mava",
      "mava contribution",
      "from ajji",
      "by ajji",
      "ajji contribution",
      "from atthe",
      "from atte",
      "from parents",
      "by parents",
      "parents contribution",
      "parent contribution",
      "parents' contribution",
      "contribution from parents",
      "contributed by parents",
      "parents support",
      "parents paid",
      "from mom",
      "from dad",
      "from father",
      "from mother",
      "from appa",
      "from amma",
      "from papa",
      "from mummy",
      "from in-laws",
      "from inlaws",
      "in-laws contribution",
      "father in law",
      "mother in law",
      "father-in-law",
      "mother-in-law",
      "family contribution",
      "family support",
      "gift from parents",
    ],
    wordTokens: [
      "appayya",
      "apayya",
      "appaya",
      "apaya",
      "appaiah",
      "apaiah",
      "appaiya",
      "appayyas",
      "appayyana",
      "maava",
      "mava",
      "mawa",
      "mavaa",
      "maavas",
      "mavas",
      "maavana",
      "ajji",
      "aji",
      "aaji",
      "ajjis",
      "ajjina",
      "ajja",
      "aaja",
      "thatha",
      "taatha",
      "atthe",
      "atte",
      "athey",
      "avva",
      "awwa",
      "doddappa",
      "doddamma",
      "chikkappa",
      "chikkamma",
      "parents",
      "parent",
      "mom",
      "dad",
      "mother",
      "father",
      "amma",
      "appa",
      "papa",
      "mummy",
      "fil",
      "mil",
      "sasur",
    ],
    stems: ["appayya", "apayya", "appaya", "appaiah", "maava", "in-law", "inlaw"],
  },
  {
    id: "other",
    label: "General / Other Home",
    shortLabel: "General Home",
    phase: "renovation",
    color: "#64748b",
    icon: "home",
    description: "Home entries without a specific note keyword yet — tap any row to tag",
    strongPhrases: [],
    wordTokens: [],
    stems: [],
  },
];

/* ---------- Room / Zone Extraction from Notes ---------- */

export interface RoomDef {
  id: string;
  label: string;
  color: string;
  tokens: string[];
}

export const ROOM_DEFS: RoomDef[] = [
  { id: "kitchen", label: "Kitchen & Utility", color: "#f59e0b", tokens: ["kitchen", "utility", "pantry", "wash area"] },
  { id: "bathroom", label: "Bathrooms & Washrooms", color: "#14b8a6", tokens: ["bathroom", "washroom", "toilet", "restroom", "powder room"] },
  { id: "master", label: "Master Bedroom", color: "#6366f1", tokens: ["master bedroom", "master room", "mbr"] },
  { id: "bedroom", label: "Other Bedrooms", color: "#8b5cf6", tokens: ["guest bedroom", "guest room", "kids room", "children room", "bedroom", "parents room"] },
  { id: "living", label: "Living, Hall & Dining", color: "#0ea5e9", tokens: ["living", "hall", "foyer", "dining", "drawing room"] },
  { id: "balcony", label: "Balcony, Sit-out & Terrace", color: "#10b981", tokens: ["balcony", "terrace", "sitout", "sit-out", "exterior", "garden"] },
  { id: "pooja", label: "Pooja / Study Room", color: "#ec4899", tokens: ["pooja room", "mandir", "study room", "home office"] },
];

export function detectRoom(note: string | null | undefined): RoomDef | null {
  if (!note) return null;
  const lower = note.toLowerCase();
  for (const r of ROOM_DEFS) {
    for (const tok of r.tokens) {
      if (tok.includes(" ")) {
        if (lower.includes(tok)) return r;
      } else {
        const re = new RegExp(`\\b${escapeRegex(tok)}s?\\b`, "i");
        if (re.test(lower)) return r;
      }
    }
  }
  return null;
}

/* ---------- Date Preset Resolver ---------- */

export function resolveHomeDateRange(settings: HomeTrackerSettings): {
  from?: string;
  to?: string;
  label: string;
} {
  const now = new Date();
  switch (settings.datePreset) {
    case "all":
      return { label: "All time (entire project)" };
    case "this-month":
      return {
        from: isoDate(startOfMonth(now)),
        to: isoDate(endOfMonth(now)),
        label: "This month",
      };
    case "last-3m": {
      const s = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      return {
        from: isoDate(startOfMonth(s)),
        to: isoDate(endOfMonth(now)),
        label: "Last 3 months",
      };
    }
    case "last-6m": {
      const s = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      return {
        from: isoDate(startOfMonth(s)),
        to: isoDate(endOfMonth(now)),
        label: "Last 6 months",
      };
    }
    case "this-year":
      return {
        from: isoDate(new Date(now.getFullYear(), 0, 1)),
        to: isoDate(now),
        label: `This year (${now.getFullYear()})`,
      };
    case "last-year": {
      const yr = now.getFullYear() - 1;
      return {
        from: isoDate(new Date(yr, 0, 1)),
        to: isoDate(new Date(yr, 11, 31)),
        label: `Last year (${yr})`,
      };
    }
    case "custom": {
      const f = settings.customFrom || undefined;
      const t = settings.customTo || undefined;
      if (f && t) return { from: f, to: t, label: `${f} → ${t}` };
      if (f) return { from: f, label: `Since ${f}` };
      if (t) return { to: t, label: `Up to ${t}` };
      return { label: "All time (custom)" };
    }
  }
}

/* ---------- Auto-Detect Home Categories ---------- */

export function getAutoHomeCategories(categories: Category[]): Category[] {
  // 1. Exact "home" match (any transaction type)
  const exact = categories.filter((c) => c.name.trim().toLowerCase() === "home");
  if (exact.length > 0) return exact;

  // 2. Categories containing home / house / renovation (excluding generic Rent if Home exists)
  const broad = categories.filter((c) => {
    const n = c.name.trim().toLowerCase();
    return (
      n.includes("home") ||
      n.includes("house") ||
      n.includes("renovat") ||
      n === "real estate"
    );
  });
  return broad;
}

export function getActiveHomeCategoryIds(
  categories: Category[],
  settings: HomeTrackerSettings
): Set<string> {
  const auto = getAutoHomeCategories(categories);
  const excluded = new Set(settings.excludedCategoryIds);
  const active = new Set<string>();
  for (const c of auto) {
    if (!excluded.has(c.id)) active.add(c.id);
  }
  for (const id of settings.includedCategoryIds) {
    if (!excluded.has(id)) active.add(id);
  }
  return active;
}

/* ---------- Bucket List Builder ---------- */

export function getAllHomeBuckets(settings: HomeTrackerSettings): HomeBucketDef[] {
  const customDefs: HomeBucketDef[] = settings.customBuckets.map((cb) => ({
    id: cb.id,
    label: cb.label,
    shortLabel: cb.shortLabel?.trim() || cb.label,
    phase: cb.phase,
    color: cb.color,
    icon: cb.icon || "home",
    description: `Custom workstream · keywords: ${cb.keywords.join(", ") || "manual"}`,
    strongPhrases: cb.keywords.filter((k) => k.includes(" ")).map((k) => k.toLowerCase()),
    wordTokens: cb.keywords
      .filter((k) => !k.includes(" ") && k.trim().length <= 4)
      .map((k) => k.trim().toLowerCase()),
    stems: cb.keywords
      .filter((k) => !k.includes(" ") && k.trim().length > 4)
      .map((k) => k.trim().toLowerCase()),
    isCustom: true,
  }));

  // Insert custom buckets right before "other"
  const withoutOther = BUILTIN_HOME_BUCKETS.filter((b) => b.id !== "other");
  const other = BUILTIN_HOME_BUCKETS.find((b) => b.id === "other")!;
  return [...withoutOther, ...customDefs, other];
}

/* ---------- Classification Engine ---------- */

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface ClassifiedHomeTx {
  tx: Transaction;
  category: Category | undefined;
  bucket: HomeBucketDef;
  matchedReason: string | null;
  room: RoomDef | null;
  familyContributor: string | null;
  /** True if included via cross-category parent/note scan rather than primary Home category */
  fromCrossScan: boolean;
}

export function detectFamilyContributor(note: string | null | undefined): string | null {
  if (!note) return null;
  if (/\b(appayya|apayya|appaya|apaya|appaiah|apaiah|appaiya|appayyas|appayyana)\b/i.test(note)) {
    return "Appayya";
  }
  if (/\b(maava|mava|mawa|mavaa|maavas|mavas|maavana)\b/i.test(note)) {
    return "Maava";
  }
  if (/\b(ajji|aji|aaji|ajjis|ajjina)\b/i.test(note)) {
    return "Ajji";
  }
  if (/\b(atthe|atte|athey)\b/i.test(note)) {
    return "Atthe";
  }
  if (/\b(ajja|aaja|thatha|taatha)\b/i.test(note)) {
    return "Ajja";
  }
  if (/\b(amma|appa|avva|mom|dad|mother|father|papa|mummy|parents?|in-?laws?)\b/i.test(note)) {
    return "Parents";
  }
  return null;
}

/**
 * Extracts an explicit bracket tag like `[Carpentry]` or `[Plumbing]` from a note.
 * This allows a user to tag a transaction in Supabase `note` so both partners'
 * phones classify it identically in real time without altering the schema!
 */
export function parseNoteBracketTag(
  note: string | null | undefined,
  buckets: HomeBucketDef[]
): HomeBucketDef | null {
  if (!note) return null;
  const matches = note.match(/\[([^\]]+)\]/g);
  if (!matches) return null;
  for (const raw of matches) {
    const clean = raw.slice(1, -1).trim().toLowerCase();
    const found = buckets.find(
      (b) =>
        b.id.toLowerCase() === clean ||
        b.label.toLowerCase() === clean ||
        b.shortLabel.toLowerCase() === clean
    );
    if (found) return found;
  }
  return null;
}

/** Formats a note with an explicit `[ShortLabel]` tag, replacing any prior bucket tag cleanly. */
export function applyNoteBracketTag(
  currentNote: string | null | undefined,
  bucket: HomeBucketDef,
  allBuckets: HomeBucketDef[]
): string {
  const knownTags = new Set<string>();
  for (const b of allBuckets) {
    knownTags.add(b.id.toLowerCase());
    knownTags.add(b.label.toLowerCase());
    knownTags.add(b.shortLabel.toLowerCase());
  }
  const stripped = (currentNote ?? "")
    .replace(/\s*·?\s*\[([^\]]+)\]/g, (full, inner) =>
      knownTags.has(String(inner).trim().toLowerCase()) ? "" : full
    )
    .trim();
  const tag = `[${bucket.shortLabel}]`;
  return stripped ? `${stripped} · ${tag}` : tag;
}

export function classifySingleHomeTx(
  tx: Transaction,
  category: Category | undefined,
  buckets: HomeBucketDef[],
  settings: HomeTrackerSettings
): { bucket: HomeBucketDef; reason: string | null } {
  const byId = new Map(buckets.map((b) => [b.id, b] as const));
  const fallback = byId.get("other") ?? buckets[buckets.length - 1];

  // 1. Local transaction override
  const overrideId = settings.txOverrides[tx.id];
  if (overrideId && byId.has(overrideId)) {
    return { bucket: byId.get(overrideId)!, reason: "Manual tag" };
  }

  // 2. Explicit `[Bucket]` tag inside transaction note (syncs across devices!)
  const bracketMatch = parseNoteBracketTag(tx.note, buckets);
  if (bracketMatch) {
    return { bucket: bracketMatch, reason: `[${bracketMatch.shortLabel}] tag` };
  }

  const rawNote = (tx.note ?? "").trim();
  const lowerNote = rawNote.toLowerCase();

  // 3. User-defined custom keyword rules
  for (const rule of settings.customRules) {
    const kw = rule.keyword.trim().toLowerCase();
    if (!kw) continue;
    const target = byId.get(rule.bucketId);
    if (!target) continue;
    const matched =
      kw.length <= 3
        ? new RegExp(`\\b${escapeRegex(kw)}\\b`, "i").test(lowerNote)
        : lowerNote.includes(kw);
    if (matched) {
      return { bucket: target, reason: `Rule: "${rule.keyword}"` };
    }
  }

  // 4. Score against all buckets (excluding "other")
  let bestBucket: HomeBucketDef | null = null;
  let bestScore = 0;
  let bestKeyword: string | null = null;

  for (const b of buckets) {
    if (b.id === "other") continue;
    let score = 0;
    let matchedKw: string | null = null;

    for (const phrase of b.strongPhrases) {
      if (!phrase) continue;
      if (lowerNote.includes(phrase)) {
        const pts = 14 + Math.min(8, phrase.length / 3);
        score += pts;
        if (!matchedKw) matchedKw = phrase;
      }
    }

    for (const tok of b.wordTokens) {
      if (!tok) continue;
      const re = new RegExp(`\\b${escapeRegex(tok)}\\b`, "i");
      if (re.test(lowerNote)) {
        score += 8;
        if (!matchedKw) matchedKw = tok;
      }
    }

    for (const stem of b.stems) {
      if (!stem) continue;
      if (lowerNote.includes(stem)) {
        score += 6;
        if (!matchedKw) matchedKw = stem;
      }
    }

    // Custom buckets get a slight tie-breaker boost when matched
    if (b.isCustom && score > 0) score += 3;

    // Strongly prioritise family/parent contributions whenever kinship words
    // (like appayya, maava, ajji, parents, amma, appa) appear in the note,
    // even if the note also mentions what the money went towards (e.g. "loan appayya").
    if (b.id === "parents" && score > 0) {
      score += 20;
    }

    if (score > bestScore) {
      bestScore = score;
      bestBucket = b;
      bestKeyword = matchedKw;
    }
  }

  if (bestBucket && bestScore > 0) {
    return { bucket: bestBucket, reason: bestKeyword ? `Matched "${bestKeyword}"` : null };
  }

  // 5. Category-level hints (if user also tracks e.g. "Rent / EMI" or an Income category)
  const catName = (category?.name ?? "").toLowerCase();
  if (catName.includes("emi") || catName.includes("loan")) {
    return { bucket: byId.get("loan") ?? fallback, reason: `Category: ${category?.name}` };
  }
  if (tx.type === "income" || tx.type === "transfer") {
    return { bucket: byId.get("parents") ?? fallback, reason: "Home inflow / contribution" };
  }

  return { bucket: fallback, reason: null };
}

/* ---------- Cross-Category Smart Detection ---------- */

const HOME_ANCHOR_RE = /\b(home|house|flat|apartment|villa|renovation|interiors?|property)\b/i;
const PARENT_ANCHOR_RE =
  /\b(appayya|apayya|appaya|apaya|appaiah|apaiah|appaiya|maava|mava|mawa|mavaa|ajji|aji|aaji|ajja|atthe|atte|avva|parents?|mom|dad|mother|father|amma|appa|papa|mummy|in-?laws?|family contribution|gift from)\b/i;
const DIRECT_KINSHIP_INFLOW_RE =
  /\b(appayya|apayya|appaya|apaya|appaiah|apaiah|appaiya|maava|mava|mawa|mavaa|ajji|aji|aaji)\b/i;
const STRONG_CROSS_RE =
  /\b(home loan|house loan|down\s?payment|stamp duty|sale deed|griha\s?pravesh|gruhapravesam|modular kitchen|borewell)\b/i;

export function selectAndClassifyHomeTransactions(
  allTxs: Transaction[],
  categories: Category[],
  settings: HomeTrackerSettings,
  overrideRange?: { from?: string; to?: string }
): ClassifiedHomeTx[] {
  const activeCatIds = getActiveHomeCategoryIds(categories, settings);
  const catById = new Map(categories.map((c) => [c.id, c] as const));
  const buckets = getAllHomeBuckets(settings);
  const resolved = overrideRange ?? resolveHomeDateRange(settings);

  const out: ClassifiedHomeTx[] = [];

  for (const tx of allTxs) {
    if (resolved.from && tx.occurred_on < resolved.from) continue;
    if (resolved.to && tx.occurred_on > resolved.to) continue;
    if (!settings.includeTypes[tx.type]) continue;

    const inPrimaryCat = activeCatIds.has(tx.category_id);
    const hasManualOverride = Boolean(settings.txOverrides[tx.id]);
    let fromCrossScan = false;

    if (!inPrimaryCat && !hasManualOverride) {
      const note = tx.note ?? "";
      if (!note) continue;

      // Auto-detect parent contributions logged under Income/Transfer/Gifts mentioning home/house
      // OR explicitly mentioning Appayya / Maava / Ajji on an Income/Transfer entry
      const isParentHomeInflow =
        settings.autoDetectParentInflows &&
        (tx.type === "income" || tx.type === "transfer") &&
        ((HOME_ANCHOR_RE.test(note) && PARENT_ANCHOR_RE.test(note)) ||
          DIRECT_KINSHIP_INFLOW_RE.test(note));

      // Optional broader cross-category note scan
      const isCrossNoteMatch =
        settings.crossScanAllCategories &&
        (STRONG_CROSS_RE.test(note) || /\b\[home\]/i.test(note));

      if (!isParentHomeInflow && !isCrossNoteMatch) continue;
      fromCrossScan = true;
    }

    const cat = catById.get(tx.category_id);
    const { bucket, reason } = classifySingleHomeTx(tx, cat, buckets, settings);
    const room = detectRoom(tx.note);
    const familyContributor = detectFamilyContributor(tx.note);

    out.push({
      tx,
      category: cat,
      bucket,
      matchedReason: reason,
      room,
      familyContributor,
      fromCrossScan,
    });
  }

  return out;
}

/* ---------- Aggregations & Analytics ---------- */

export interface BucketSummary {
  bucket: HomeBucketDef;
  total: number;
  count: number;
  pctOfProject: number;
  budget: number | null;
  latestDate: string | null;
  items: ClassifiedHomeTx[];
}

export interface NoteKeywordStat {
  word: string;
  total: number;
  count: number;
}

export interface HomeAnalyticsSummary {
  items: ClassifiedHomeTx[];
  /** Total Purchase + Loan + Legal + Renovation spend (excludes pure inflows; respects parentContributionMode) */
  totalProjectSpend: number;
  /** Purchase + Loan + Legal */
  purchasePhaseTotal: number;
  /** Renovation & Setup works */
  renovationPhaseTotal: number;
  /** Down payment bucket total */
  downpaymentTotal: number;
  /** Loan & EMI bucket total */
  loanTotal: number;
  /** Legal & Registration bucket total */
  legalTotal: number;
  /** Parents & Family Contributions total */
  parentsContributionTotal: number;
  /** Net paid out-of-pocket by the couple after accounting for parent contributions */
  coupleNetOutOfPocket: number;
  /** Gross sum of every tracked entry */
  grossDocumentedTotal: number;
  firstDate: string | null;
  latestDate: string | null;
  bucketSummaries: BucketSummary[];
  roomSummaries: { room: RoomDef; total: number; count: number }[];
  memberBreakdown: {
    id: string;
    name: string;
    total: number;
    count: number;
    pct: number;
  }[];
  familyContributors: {
    key: string;
    label: string;
    searchToken: string;
    total: number;
    count: number;
  }[];
  monthlySeries: {
    rows: Record<string, string | number>[];
    series: { key: string; name: string; color: string }[];
    cumulative: { month: string; monthly: number; cumulative: number }[];
  };
  frequentNoteTerms: NoteKeywordStat[];
  uncategorizedItems: ClassifiedHomeTx[];
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "paid", "payment", "home", "house",
  "work", "works", "bill", "charges", "charge", "amount", "fee", "fees",
  "cash", "upi", "bank", "transfer", "online", "part", "full", "final",
  "first", "second", "third", "new", "old", "extra", "misc", "other",
  "item", "items", "bought", "purchase", "purchased", "day", "month",
]);

export function computeHomeAnalytics(
  items: ClassifiedHomeTx[],
  buckets: HomeBucketDef[],
  members: Profile[],
  settings: HomeTrackerSettings
): HomeAnalyticsSummary {
  let purchasePhaseTotal = 0;
  let renovationPhaseTotal = 0;
  let parentsContributionTotal = 0;
  let grossDocumentedTotal = 0;

  let firstDate: string | null = null;
  let latestDate: string | null = null;

  const byBucket = new Map<string, ClassifiedHomeTx[]>();
  for (const b of buckets) byBucket.set(b.id, []);

  for (const item of items) {
    const amt = Number(item.tx.amount);
    grossDocumentedTotal += amt;

    if (!firstDate || item.tx.occurred_on < firstDate) firstDate = item.tx.occurred_on;
    if (!latestDate || item.tx.occurred_on > latestDate) latestDate = item.tx.occurred_on;

    const list = byBucket.get(item.bucket.id) ?? [];
    list.push(item);
    byBucket.set(item.bucket.id, list);

    if (item.bucket.phase === "contribution" || item.bucket.id === "parents") {
      parentsContributionTotal += amt;
    } else if (item.tx.type === "income") {
      // Any other home inflow counts towards contributions/inflows rather than spend
      parentsContributionTotal += amt;
    } else if (item.bucket.phase === "purchase") {
      purchasePhaseTotal += amt;
    } else {
      renovationPhaseTotal += amt;
    }
  }

  // Respect parentContributionMode
  let totalProjectSpend = purchasePhaseTotal + renovationPhaseTotal;
  let coupleNetOutOfPocket = totalProjectSpend;

  if (settings.parentContributionMode === "offset") {
    // Parents' contribution entries are funding towards the project; deduct from couple's net out-of-pocket
    coupleNetOutOfPocket = Math.max(0, totalProjectSpend - parentsContributionTotal);
  } else if (settings.parentContributionMode === "paid_by_parents") {
    // Parents directly paid for additional house expenses beyond purchase+renovation rows
    // (only add expense-type parent items into project cost; income-type are inflows)
    const parentExpensePaid = (byBucket.get("parents") ?? [])
      .filter((x) => x.tx.type !== "income")
      .reduce((s, x) => s + Number(x.tx.amount), 0);
    totalProjectSpend += parentExpensePaid;
    coupleNetOutOfPocket = Math.max(0, totalProjectSpend - parentsContributionTotal);
  } else {
    // "regular": everything included in spend, no offset subtraction
    const parentExpensePaid = (byBucket.get("parents") ?? [])
      .filter((x) => x.tx.type !== "income")
      .reduce((s, x) => s + Number(x.tx.amount), 0);
    totalProjectSpend += parentExpensePaid;
    coupleNetOutOfPocket = totalProjectSpend;
  }

  const denominator = Math.max(1, totalProjectSpend || grossDocumentedTotal);

  const bucketSummaries: BucketSummary[] = buckets
    .map((bucket) => {
      const bItems = (byBucket.get(bucket.id) ?? []).sort((a, b) =>
        b.tx.occurred_on.localeCompare(a.tx.occurred_on)
      );
      const total = bItems.reduce((s, x) => s + Number(x.tx.amount), 0);
      const budget = settings.bucketBudgets[bucket.id] ?? null;
      return {
        bucket,
        total,
        count: bItems.length,
        pctOfProject: total > 0 ? Math.round((total / denominator) * 100) : 0,
        budget: budget && budget > 0 ? budget : null,
        latestDate: bItems[0]?.tx.occurred_on ?? null,
        items: bItems,
      };
    })
    .sort((a, b) => b.total - a.total);

  const sumOfBucket = (id: string) =>
    (byBucket.get(id) ?? []).reduce((s, x) => s + Number(x.tx.amount), 0);

  const downpaymentTotal = sumOfBucket("downpayment");
  const loanTotal = sumOfBucket("loan");
  const legalTotal = sumOfBucket("legal");

  // Room breakdown
  const roomMap = new Map<string, { room: RoomDef; total: number; count: number }>();
  for (const item of items) {
    if (!item.room || item.bucket.phase === "contribution") continue;
    const cur = roomMap.get(item.room.id) ?? { room: item.room, total: 0, count: 0 };
    cur.total += Number(item.tx.amount);
    cur.count += 1;
    roomMap.set(item.room.id, cur);
  }
  const roomSummaries = [...roomMap.values()].sort((a, b) => b.total - a.total);

  // Member breakdown (for couple's direct expenses/investments)
  const memberMap = new Map<string, { id: string; name: string; total: number; count: number }>();
  for (const m of members) {
    memberMap.set(m.id, {
      id: m.id,
      name: m.display_name ?? m.email?.split("@")[0] ?? "Member",
      total: 0,
      count: 0,
    });
  }
  let memberSum = 0;
  for (const item of items) {
    if (item.tx.type === "income") continue;
    if (
      settings.parentContributionMode !== "regular" &&
      item.bucket.phase === "contribution"
    ) {
      continue;
    }
    const key = item.tx.paid_by ?? item.tx.user_id;
    let row = memberMap.get(key);
    if (!row) {
      row = { id: key, name: "Household Member", total: 0, count: 0 };
      memberMap.set(key, row);
    }
    const amt = Number(item.tx.amount);
    row.total += amt;
    row.count += 1;
    memberSum += amt;
  }
  const memberBreakdown = [...memberMap.values()]
    .map((m) => ({
      ...m,
      pct: memberSum > 0 ? Math.round((m.total / memberSum) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Monthly stacked series + cumulative curve
  const spendItems = items.filter(
    (x) =>
      x.tx.type !== "income" &&
      !(settings.parentContributionMode === "offset" && x.bucket.phase === "contribution")
  );
  const topBucketIds = bucketSummaries
    .filter((b) => b.total > 0 && b.bucket.phase !== "contribution")
    .slice(0, 7)
    .map((b) => b.bucket.id);
  const topSet = new Set(topBucketIds);
  const monthRowMap = new Map<string, Record<string, string | number>>();
  const monthTotalMap = new Map<string, number>();

  for (const item of spendItems) {
    const mk = monthKey(new Date(item.tx.occurred_on));
    const row = monthRowMap.get(mk) ?? { month: mk };
    const key = topSet.has(item.bucket.id) ? item.bucket.id : "__other";
    const amt = Number(item.tx.amount);
    row[key] = (Number(row[key]) || 0) + amt;
    monthRowMap.set(mk, row);
    monthTotalMap.set(mk, (monthTotalMap.get(mk) ?? 0) + amt);
  }

  const sortedMonths = [...monthRowMap.keys()].sort((a, b) => a.localeCompare(b));
  const rows = sortedMonths.map((mk) => ({
    ...monthRowMap.get(mk)!,
    month: formatShortMonthKey(mk),
  }));

  const bucketById = new Map(buckets.map((b) => [b.id, b] as const));
  const series = topBucketIds.map((id) => {
    const b = bucketById.get(id)!;
    return { key: id, name: b.shortLabel, color: b.color };
  });
  if (spendItems.some((x) => !topSet.has(x.bucket.id))) {
    series.push({ key: "__other", name: "Other Home", color: "#64748b" });
  }

  let running = 0;
  const cumulative = sortedMonths.map((mk) => {
    const monthly = monthTotalMap.get(mk) ?? 0;
    running += monthly;
    return {
      month: formatShortMonthKey(mk),
      monthly,
      cumulative: running,
    };
  });

  // Frequent note keywords / vendor terms
  const wordStats = new Map<string, { total: number; count: number }>();
  for (const item of items) {
    const note = (item.tx.note ?? "")
      .replace(/\[[^\]]+\]/g, " ")
      .toLowerCase();
    if (!note.trim()) continue;
    const tokens = new Set(
      note
        .split(/[^a-z0-9]+/i)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOP_WORDS.has(w))
    );
    const amt = Number(item.tx.amount);
    for (const tok of tokens) {
      const cur = wordStats.get(tok) ?? { total: 0, count: 0 };
      cur.total += amt;
      cur.count += 1;
      wordStats.set(tok, cur);
    }
  }
  const frequentNoteTerms: NoteKeywordStat[] = [...wordStats.entries()]
    .map(([word, s]) => ({ word, total: s.total, count: s.count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : b.total - a.total))
    .slice(0, 18);

  const uncategorizedItems = (byBucket.get("other") ?? []).sort((a, b) =>
    b.tx.occurred_on.localeCompare(a.tx.occurred_on)
  );

  // Per-contributor breakdown inside Parents & Family Contributions
  const FAMILY_GROUPS: { key: string; label: string; searchToken: string; re: RegExp }[] = [
    {
      key: "appayya",
      label: "Appayya",
      searchToken: "appayya",
      re: /\b(appayya|apayya|appaya|apaya|appaiah|apaiah|appaiya|appayyas|appayyana)\b/i,
    },
    {
      key: "maava",
      label: "Maava",
      searchToken: "maava",
      re: /\b(maava|mava|mawa|mavaa|maavas|mavas|maavana)\b/i,
    },
    {
      key: "ajji",
      label: "Ajji",
      searchToken: "ajji",
      re: /\b(ajji|aji|aaji|ajjis|ajjina)\b/i,
    },
    {
      key: "atthe",
      label: "Atthe",
      searchToken: "atthe",
      re: /\b(atthe|atte|athey)\b/i,
    },
    {
      key: "amma-appa",
      label: "Amma / Appa / Parents",
      searchToken: "parents",
      re: /\b(amma|appa|avva|mom|dad|mother|father|papa|mummy|parents?|in-?laws?)\b/i,
    },
  ];
  const contribMap = new Map<
    string,
    { key: string; label: string; searchToken: string; total: number; count: number }
  >();
  for (const item of byBucket.get("parents") ?? []) {
    const note = item.tx.note ?? "";
    const amt = Number(item.tx.amount);
    let matchedAny = false;
    for (const fg of FAMILY_GROUPS) {
      if (fg.re.test(note)) {
        const cur = contribMap.get(fg.key) ?? {
          key: fg.key,
          label: fg.label,
          searchToken: fg.searchToken,
          total: 0,
          count: 0,
        };
        cur.total += amt;
        cur.count += 1;
        contribMap.set(fg.key, cur);
        matchedAny = true;
      }
    }
    if (!matchedAny) {
      const cur = contribMap.get("family-other") ?? {
        key: "family-other",
        label: "Family",
        searchToken: "",
        total: 0,
        count: 0,
      };
      cur.total += amt;
      cur.count += 1;
      contribMap.set("family-other", cur);
    }
  }
  const familyContributors = [...contribMap.values()].sort((a, b) => b.total - a.total);

  return {
    items,
    totalProjectSpend,
    purchasePhaseTotal,
    renovationPhaseTotal,
    downpaymentTotal,
    loanTotal,
    legalTotal,
    parentsContributionTotal,
    coupleNetOutOfPocket,
    grossDocumentedTotal,
    firstDate,
    latestDate,
    bucketSummaries,
    roomSummaries,
    memberBreakdown,
    familyContributors,
    monthlySeries: { rows, series, cumulative },
    frequentNoteTerms,
    uncategorizedItems,
  };
}

function formatShortMonthKey(mk: string) {
  const [y, m] = mk.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${names[idx]} '${y.slice(2)}`;
}

/* ---------- Persistent Settings Context (per household, SSR-safe) ---------- */

const storageKey = (householdId: string) => `duddify.home-tracker.v1.${householdId}`;

function loadSettings(householdId: string | null | undefined): HomeTrackerSettings {
  if (!householdId || typeof window === "undefined") return DEFAULT_HOME_SETTINGS;
  try {
    const raw = localStorage.getItem(storageKey(householdId));
    if (!raw) return DEFAULT_HOME_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<HomeTrackerSettings>;
    return {
      ...DEFAULT_HOME_SETTINGS,
      ...parsed,
      includeTypes: {
        ...DEFAULT_HOME_SETTINGS.includeTypes,
        ...(parsed.includeTypes ?? {}),
      },
      bucketBudgets: parsed.bucketBudgets ?? {},
      customBuckets: Array.isArray(parsed.customBuckets) ? parsed.customBuckets : [],
      customRules: Array.isArray(parsed.customRules) ? parsed.customRules : [],
      txOverrides: parsed.txOverrides ?? {},
      includedCategoryIds: Array.isArray(parsed.includedCategoryIds)
        ? parsed.includedCategoryIds
        : [],
      excludedCategoryIds: Array.isArray(parsed.excludedCategoryIds)
        ? parsed.excludedCategoryIds
        : [],
    };
  } catch {
    return DEFAULT_HOME_SETTINGS;
  }
}

interface HomeTrackerContextValue {
  settings: HomeTrackerSettings;
  ready: boolean;
  updateSettings: (
    updater:
      | Partial<HomeTrackerSettings>
      | ((prev: HomeTrackerSettings) => HomeTrackerSettings)
  ) => void;
  resetSettings: () => void;
  exportSettingsJson: () => string;
  importSettingsJson: (raw: string) => boolean;
}

const HomeTrackerContext = React.createContext<HomeTrackerContextValue | null>(null);

export function HomeTrackerProvider({ children }: { children: React.ReactNode }) {
  const { data: hh } = useHousehold();
  const hhId = hh?.id ?? null;

  const [settings, setSettings] = React.useState<HomeTrackerSettings>(DEFAULT_HOME_SETTINGS);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    setSettings(loadSettings(hhId));
    setReady(true);
  }, [hhId]);

  // Cross-tab sync within same browser
  React.useEffect(() => {
    if (!hhId) return;
    const key = storageKey(hhId);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        setSettings(loadSettings(hhId));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [hhId]);

  const updateSettings = React.useCallback<HomeTrackerContextValue["updateSettings"]>(
    (updater) => {
      setSettings((prev) => {
        const next =
          typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
        if (hhId && typeof window !== "undefined") {
          try {
            localStorage.setItem(storageKey(hhId), JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    },
    [hhId]
  );

  const resetSettings = React.useCallback(() => {
    setSettings(DEFAULT_HOME_SETTINGS);
    if (hhId && typeof window !== "undefined") {
      try {
        localStorage.removeItem(storageKey(hhId));
      } catch {}
    }
  }, [hhId]);

  const exportSettingsJson = React.useCallback(() => {
    return JSON.stringify(settings, null, 2);
  }, [settings]);

  const importSettingsJson = React.useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as Partial<HomeTrackerSettings>;
        if (!parsed || typeof parsed !== "object") return false;
        updateSettings((prev) => ({
          ...prev,
          ...parsed,
          includeTypes: {
            ...prev.includeTypes,
            ...(parsed.includeTypes ?? {}),
          },
        }));
        return true;
      } catch {
        return false;
      }
    },
    [updateSettings]
  );

  const value = React.useMemo<HomeTrackerContextValue>(
    () => ({
      settings,
      ready,
      updateSettings,
      resetSettings,
      exportSettingsJson,
      importSettingsJson,
    }),
    [settings, ready, updateSettings, resetSettings, exportSettingsJson, importSettingsJson]
  );

  return (
    <HomeTrackerContext.Provider value={value}>{children}</HomeTrackerContext.Provider>
  );
}

export function useHomeTrackerSettings(): HomeTrackerContextValue {
  const ctx = React.useContext(HomeTrackerContext);
  if (!ctx) {
    return {
      settings: DEFAULT_HOME_SETTINGS,
      ready: true,
      updateSettings: () => {},
      resetSettings: () => {},
      exportSettingsJson: () => "{}",
      importSettingsJson: () => false,
    };
  }
  return ctx;
}
