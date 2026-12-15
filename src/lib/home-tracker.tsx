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
  legacyAliases?: string[];
}

export interface HomeBucketOverride {
  label?: string;
  shortLabel?: string;
  color?: string;
  icon?: string;
  description?: string;
  hidden?: boolean;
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

export interface PlannedScopeItem {
  id: string;
  title: string;
  estimatedAmount: number;
  room?: string;
  vendor?: string;
  done?: boolean;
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
  bucketOverrides: Record<string, HomeBucketOverride>;
  customBuckets: CustomHomeBucket[];
  customRules: CustomKeywordRule[];
  txOverrides: Record<string, string>;
  plannedItems: Record<string, PlannedScopeItem[]>;
  preferredView: "visual" | "excel";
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
  parentContributionMode: "paid_by_parents",
  projectBudget: null,
  bucketBudgets: {},
  bucketOverrides: {},
  customBuckets: [],
  customRules: [],
  txOverrides: {},
  plannedItems: {},
  preferredView: "visual",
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
    label: "Initial Down Payment (Prev Owner / Seller)",
    shortLabel: "Initial Down Payment",
    phase: "purchase",
    color: "#0ea5e9",
    icon: "key-round",
    description: "Initial down payment / token / advance to previous owner, seller, or builder",
    strongPhrases: [
      "prev owner",
      "previous owner",
      "paid to owner",
      "owner payment",
      "initial downpayment",
      "initial down payment",
      "initial payment",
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
      "couple contribution",
      "our contribution",
      "my contribution",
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
    wordTokens: ["token", "booking", "seller", "builder", "tranche", "broker", "brokerage"],
    stems: ["downpay", "allotment"],
  },
  {
    id: "loan",
    label: "Loan & EMI Paid",
    shortLabel: "Loan & EMI",
    phase: "purchase",
    color: "#6366f1",
    icon: "landmark",
    description: "Loan downpayment, monthly EMIs, prepayments, principal, interest & bank fees",
    strongPhrases: [
      "home loan",
      "house loan",
      "housing loan",
      "loan downpayment",
      "loan down payment",
      "loan down-payment",
      "loan advance",
      "loan token",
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
    id: "valuation",
    label: "Property Valuation & Verification",
    shortLabel: "Valuation",
    phase: "purchase",
    color: "#0284c7",
    icon: "star",
    description: "Bank property valuation, technical verification & valuer charges",
    strongPhrases: [
      "property valuation",
      "bank valuation",
      "house valuation",
      "flat valuation",
      "valuation fee",
      "valuation fees",
      "valuation charge",
      "valuation report",
      "technical valuation",
      "technical verification",
      "site valuation",
    ],
    wordTokens: ["valuation", "valuer", "valuers"],
    stems: ["valuat"],
  },
  {
    id: "registration",
    label: "Registration & Stamp Duty",
    shortLabel: "Registration",
    phase: "purchase",
    color: "#8b5cf6",
    icon: "shield",
    description: "Property registration, stamp duty, sub-registrar, sale deed, khata, EC & mutation",
    strongPhrases: [
      "property registration",
      "house registration",
      "flat registration",
      "deed registration",
      "sale deed",
      "sub registrar",
      "registrar office",
      "stamp duty",
      "e-stamp",
      "estamp",
      "stamp paper",
      "khata transfer",
      "e-khata",
      "ekhata",
      "encumbrance",
      "property tax",
      "society transfer",
      "transfer fee",
    ],
    wordTokens: [
      "registration",
      "registrar",
      "stamp",
      "khata",
      "ec",
      "mutation",
      "franking",
      "challan",
      "kaveri",
      "noc",
      "rera",
      "deed",
    ],
    stems: ["registr", "stampduty", "encumbran"],
  },
  {
    id: "legal",
    label: "Legal & Advocate Fees",
    shortLabel: "Legal Fees",
    phase: "purchase",
    color: "#a855f7",
    icon: "scale",
    description: "Lawyer / advocate fees, legal opinion, title verification, notary & agreement drafting",
    strongPhrases: [
      "legal fee",
      "legal fees",
      "legal charge",
      "legal charges",
      "legal opinion",
      "legal verification",
      "legal scrutiny",
      "title verification",
      "title search",
      "advocate fee",
      "advocate fees",
      "lawyer fee",
      "lawyer fees",
      "deed drafting",
      "agreement drafting",
      "sale agreement",
      "agreement to sell",
      "notary charges",
      "document writer",
      "document verification",
    ],
    wordTokens: [
      "legal",
      "lawyer",
      "lawyers",
      "advocate",
      "advocates",
      "notary",
      "solicitor",
      "affidavit",
      "drafting",
      "scrutiny",
    ],
    stems: ["advocat", "legalfee"],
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
    label: "Tiles, Flooring & Civil",
    shortLabel: "Tiles & Civil",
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
      "tile downpayment",
      "tile down payment",
      "tiles downpayment",
      "tiles down payment",
      "tile advance",
      "tiles advance",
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
    color: "#d946ef",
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
      "Only explicit parent/family contributions (Appayya, Maava, Ajji, or 'from parents')",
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
      "from parents",
      "by parents",
      "parents contribution",
      "parent contribution",
      "parents' contribution",
      "contribution from parents",
      "contributed by parents",
      "parents support",
      "parents paid",
      "gift from parents",
      "from in-laws",
      "from inlaws",
      "in-laws contribution",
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
    ],
    stems: [],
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

const CUSTOM_PALETTE = [
  "#0ea5e9",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#eab308",
  "#10b981",
  "#6366f1",
];

export function getAllHomeBuckets(
  settings: HomeTrackerSettings,
  allTxs?: Transaction[],
  options?: { includeHidden?: boolean }
): HomeBucketDef[] {
  const overrides = settings.bucketOverrides ?? {};

  const applyOverride = (b: HomeBucketDef): HomeBucketDef => {
    const ov = overrides[b.id];
    if (!ov) return b;
    const aliases = new Set<string>(b.legacyAliases ?? []);
    aliases.add(b.label.toLowerCase());
    aliases.add(b.shortLabel.toLowerCase());
    const nextLabel = ov.label?.trim() || b.label;
    const nextShort = ov.shortLabel?.trim() || ov.label?.trim() || b.shortLabel;
    return {
      ...b,
      label: nextLabel,
      shortLabel: nextShort,
      color: ov.color || b.color,
      icon: ov.icon || b.icon,
      description: ov.description?.trim() || b.description,
      legacyAliases: [...aliases],
    };
  };

  const customDefs: HomeBucketDef[] = settings.customBuckets.map((cb) => ({
    id: cb.id,
    label: cb.label,
    shortLabel: cb.shortLabel?.trim() || cb.label,
    phase: cb.phase,
    color: cb.color,
    icon: cb.icon || "home",
    description: `Custom sub-category · keywords: ${cb.keywords.join(", ") || cb.label}`,
    strongPhrases: cb.keywords.filter((k) => k.includes(" ")).map((k) => k.toLowerCase()),
    wordTokens: cb.keywords
      .filter((k) => !k.includes(" ") && k.trim().length <= 4)
      .map((k) => k.trim().toLowerCase()),
    stems: cb.keywords
      .filter((k) => !k.includes(" ") && k.trim().length > 4)
      .map((k) => k.trim().toLowerCase()),
    isCustom: true,
  }));

  const withoutOther = BUILTIN_HOME_BUCKETS.filter((b) => b.id !== "other").map(
    applyOverride
  );
  const overriddenCustom = customDefs.map(applyOverride);
  const other = applyOverride(BUILTIN_HOME_BUCKETS.find((b) => b.id === "other")!);

  // Also auto-discover any `[Custom Subcategory]` bracket tags saved in Supabase notes
  // so custom sub-categories created on one partner's phone automatically appear on both phones!
  if (allTxs && allTxs.length > 0) {
    const knownNames = new Set<string>([
      "home",
      ...Object.keys(LEGACY_BUCKET_TAG_ALIASES),
    ]);
    for (const b of [...withoutOther, ...overriddenCustom, other]) {
      knownNames.add(b.id.toLowerCase());
      knownNames.add(b.label.toLowerCase());
      knownNames.add(b.shortLabel.toLowerCase());
      for (const al of b.legacyAliases ?? []) knownNames.add(al.toLowerCase());
    }

    let colorIdx = overriddenCustom.length;
    for (const tx of allTxs) {
      if (!tx.note || tx.type === "income") continue;
      const matches = tx.note.match(/\[([^\]]+)\]/g);
      if (!matches) continue;
      for (const raw of matches) {
        const inner = raw.slice(1, -1).trim();
        const lower = inner.toLowerCase();
        if (!inner || inner.length > 32 || knownNames.has(lower)) continue;
        knownNames.add(lower);
        const slug =
          "custom-" +
          lower
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 24);
        overriddenCustom.push(
          applyOverride({
            id: slug,
            label: inner,
            shortLabel: inner,
            phase: "renovation",
            color: CUSTOM_PALETTE[colorIdx++ % CUSTOM_PALETTE.length],
            icon: "sparkles",
            description: `Custom Home sub-category`,
            strongPhrases: inner.includes(" ") ? [lower] : [],
            wordTokens: !inner.includes(" ") && lower.length <= 4 ? [lower] : [],
            stems: !inner.includes(" ") && lower.length > 4 ? [lower] : [],
            isCustom: true,
          })
        );
      }
    }
  }

  const combined = [...withoutOther, ...overriddenCustom, other];
  if (options?.includeHidden) return combined;
  return combined.filter(
    (b) => b.id === "other" || b.id === "parents" || !overrides[b.id]?.hidden
  );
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
  /** Non-null when note mentions Maava / Appayya / Ajji / explicit parent contribution */
  familyContributor: string | null;
  /** True when this is an EXPENSE in Home that used money contributed by Maava / Appayya / Ajji */
  usedParentFund: string | null;
  /** True if included via cross-category parent/note scan rather than primary Home category */
  fromCrossScan: boolean;
}

const ROOM_OWNERSHIP_NOISE_RE =
  /\b(parents?|appayya|apayya|appaya|maava|mava|ajji|aji|atthe|atte|amma|appa|mom|dad|in-?laws?)'?s?\s+(room|bedroom|bath|bathroom|washroom|toilet|wardrobe|cupboard|cot|bed|curtains?|ac|fan|lights?|paint|painting|tiles?)\b/gi;
const COUPLE_SELF_CONTRIB_RE =
  /\b(couple|self|own|our|my|husband|wife|partner)\s+(contribution|funding|share|money)\b/i;

export function detectFamilyContributor(note: string | null | undefined): string | null {
  if (!note) return null;
  if (COUPLE_SELF_CONTRIB_RE.test(note)) return null;
  const cleaned = note.replace(ROOM_OWNERSHIP_NOISE_RE, " ");
  if (/\b(appayya|apayya|appaya|apaya|appaiah|apaiah|appaiya|appayyas|appayyana)\b/i.test(cleaned)) {
    return "Appayya";
  }
  if (/\b(maava|mava|mawa|mavaa|maavas|mavas|maavana)\b/i.test(cleaned)) {
    return "Maava";
  }
  if (/\b(ajji|aji|aaji|ajjis|ajjina)\b/i.test(cleaned)) {
    return "Ajji";
  }
  if (/\b(from\s+atthe|by\s+atthe|atthe\s+contribution)\b/i.test(cleaned)) {
    return "Atthe";
  }
  if (
    /\b(from\s+parents|by\s+parents|parents'?\s+contribution|parent\s+contribution|contribution\s+from\s+parents|contributed\s+by\s+parents|parents\s+paid|gift\s+from\s+parents|from\s+in-?laws|in-?laws\s+contribution)\b/i.test(
      cleaned
    )
  ) {
    return "Parents";
  }
  return null;
}

/**
 * Extracts an explicit bracket tag like `[Carpentry]` or `[Plumbing]` from a note.
 * This allows a user to tag a transaction in Supabase `note` so both partners'
 * phones classify it identically in real time without altering the schema!
 */
const LEGACY_BUCKET_TAG_ALIASES: Record<string, string> = {
  "down payment": "downpayment",
  "down payment & purchase": "downpayment",
  "initial down payment": "downpayment",
  "civil & tiles": "civil",
  "tiles & civil": "civil",
  "tiles": "civil",
  "civil, tiles & flooring": "civil",
  "legal & fees": "legal",
  "legal & reg.": "legal",
  "valuation": "valuation",
  "property valuation": "valuation",
  "paint & ceiling": "painting",
  "grill & glass": "fabrication",
  "grill & windows": "fabrication",
  "electrician": "electrical",
  "general home": "other",
};

export function parseNoteBracketTag(
  note: string | null | undefined,
  buckets: HomeBucketDef[]
): HomeBucketDef | null {
  if (!note) return null;
  const matches = note.match(/\[([^\]]+)\]/g);
  if (!matches) return null;
  for (const raw of matches) {
    const clean = raw.slice(1, -1).trim().toLowerCase();
    const aliasId = LEGACY_BUCKET_TAG_ALIASES[clean];
    const found = buckets.find(
      (b) =>
        b.id.toLowerCase() === clean ||
        b.id === aliasId ||
        b.label.toLowerCase() === clean ||
        b.shortLabel.toLowerCase() === clean ||
        Boolean(b.legacyAliases?.some((al) => al.toLowerCase() === clean))
    );
    if (found) return found;
  }
  return null;
}

/** Strips any known `[ShortLabel]` tag from a note for clean display/editing. */
export function stripNoteBracketTag(
  currentNote: string | null | undefined,
  allBuckets: HomeBucketDef[]
): string {
  if (!currentNote) return "";
  const knownTags = new Set<string>(Object.keys(LEGACY_BUCKET_TAG_ALIASES));
  for (const b of allBuckets) {
    knownTags.add(b.id.toLowerCase());
    knownTags.add(b.label.toLowerCase());
    knownTags.add(b.shortLabel.toLowerCase());
    for (const al of b.legacyAliases ?? []) knownTags.add(al.toLowerCase());
  }
  return currentNote
    .replace(/\s*·?\s*\[([^\]]+)\]\s*/g, (full, inner) =>
      knownTags.has(String(inner).trim().toLowerCase()) ? " " : full
    )
    .replace(/\s+/g, " ")
    .trim();
}

/** Formats a note with an explicit `[ShortLabel]` tag, replacing any prior bucket tag cleanly. */
export function applyNoteBracketTag(
  currentNote: string | null | undefined,
  bucket: HomeBucketDef,
  allBuckets: HomeBucketDef[]
): string {
  const stripped = stripNoteBracketTag(currentNote, allBuckets);
  const tag = `[${bucket.shortLabel}]`;
  return stripped ? `${stripped} · ${tag}` : tag;
}

function scoreBucketAgainstText(
  b: HomeBucketDef,
  targetText: string
): { score: number; matchedKw: string | null } {
  let score = 0;
  let matchedKw: string | null = null;

  for (const phrase of b.strongPhrases) {
    if (!phrase) continue;
    if (targetText.includes(phrase)) {
      const pts = 14 + Math.min(8, phrase.length / 3);
      score += pts;
      if (!matchedKw) matchedKw = phrase;
    }
  }

  for (const tok of b.wordTokens) {
    if (!tok) continue;
    const re = new RegExp(`\\b${escapeRegex(tok)}\\b`, "i");
    if (re.test(targetText)) {
      score += 8;
      if (!matchedKw) matchedKw = tok;
    }
  }

  for (const stem of b.stems) {
    if (!stem) continue;
    if (targetText.includes(stem)) {
      score += 6;
      if (!matchedKw) matchedKw = stem;
    }
  }

  if (b.isCustom && score > 0) score += 3;
  return { score, matchedKw };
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

  // 3. INCOME entries (e.g. Salary category) mentioning Maava / Appayya / Ajji / "from parents"
  //    = Parents contributed money!
  //    EXPENSE entries mentioning Maava / Appayya / Ajji = money USED on a Home expense
  //    (so expenses must be classified into WHAT they were spent on, NEVER into `parents`!).
  const contributor = detectFamilyContributor(tx.note);
  if (tx.type === "income" && contributor) {
    const parentsBucket = byId.get("parents");
    if (parentsBucket) {
      return {
        bucket: parentsBucket,
        reason: `Contributed by ${contributor} (${category?.name ?? "Income"})`,
      };
    }
  }

  // 4. User-defined custom keyword rules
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

  // 5. TWO-PASS SCORING FOR EXPENSES:
  //    Pass 1: Score specific categories FIRST (Loan, Registration, Legal, Water, Plumbing,
  //            Carpentry, Electrical, Civil/Tiles, Painting, Grill, Design, Appliances, Shifting, Custom).
  //            We intentionally hold `downpayment` for Pass 2 because words like "downpayment",
  //            "advance", and "token" are payment stages — so "loan downpayment" MUST go to Loan,
  //            and "tile downpayment" MUST go to Civil & Tiles!
  let bestBucket: HomeBucketDef | null = null;
  let bestScore = 0;
  let bestKeyword: string | null = null;

  for (const b of buckets) {
    if (b.id === "other" || b.id === "parents" || b.id === "downpayment") continue;
    const { score, matchedKw } = scoreBucketAgainstText(b, lowerNote);
    if (score > bestScore) {
      bestScore = score;
      bestBucket = b;
      bestKeyword = matchedKw;
    }
  }

  if (bestBucket && bestScore > 0) {
    return { bucket: bestBucket, reason: bestKeyword ? `Matched "${bestKeyword}"` : null };
  }

  //    Pass 2: Check House Down Payment & Purchase (only when no specific trade/loan matched!)
  const downpaymentBucket = byId.get("downpayment");
  if (downpaymentBucket) {
    const { score, matchedKw } = scoreBucketAgainstText(downpaymentBucket, lowerNote);
    if (score > 0) {
      return {
        bucket: downpaymentBucket,
        reason: matchedKw ? `Matched "${matchedKw}"` : "House purchase / down payment",
      };
    }
    if (COUPLE_SELF_CONTRIB_RE.test(lowerNote)) {
      return { bucket: downpaymentBucket, reason: "Couple contribution" };
    }
  }

  // 6. Category-level hint ONLY for explicit EMI/Loan categories
  const catName = (category?.name ?? "").toLowerCase();
  if (catName.includes("emi") || catName.includes("loan")) {
    return { bucket: byId.get("loan") ?? fallback, reason: `Category: ${category?.name}` };
  }

  return { bucket: fallback, reason: null };
}

/* ---------- Cross-Category Smart Detection ---------- */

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
  const buckets = getAllHomeBuckets(settings, allTxs);
  const resolved = overrideRange ?? resolveHomeDateRange(settings);

  const out: ClassifiedHomeTx[] = [];

  for (const tx of allTxs) {
    if (resolved.from && tx.occurred_on < resolved.from) continue;
    if (resolved.to && tx.occurred_on > resolved.to) continue;

    const inPrimaryCat = activeCatIds.has(tx.category_id);
    const hasManualOverride = Boolean(settings.txOverrides[tx.id]);
    const familyContributor = detectFamilyContributor(tx.note);

    // Salary / Income entry with Maava / Appayya / Ajji / "from parents" in note
    // = Parents contributed money! Always include when autoDetectParentInflows is on.
    const isParentIncomeContribution =
      settings.autoDetectParentInflows &&
      tx.type === "income" &&
      Boolean(familyContributor);

    if (!isParentIncomeContribution && !settings.includeTypes[tx.type]) continue;

    let fromCrossScan = false;

    if (!inPrimaryCat && !hasManualOverride) {
      if (isParentIncomeContribution) {
        fromCrossScan = true;
      } else {
        const note = tx.note ?? "";
        if (!note) continue;
        const isCrossNoteMatch =
          settings.crossScanAllCategories &&
          (STRONG_CROSS_RE.test(note) || /\b\[home\]/i.test(note));
        if (!isCrossNoteMatch) continue;
        fromCrossScan = true;
      }
    } else if (inPrimaryCat && tx.type === "income" && !familyContributor && !hasManualOverride) {
      // Ignore unrelated non-parent income rows unless explicitly overridden
      continue;
    }

    const cat = catById.get(tx.category_id);
    const { bucket, reason } = classifySingleHomeTx(tx, cat, buckets, settings);
    const room = detectRoom(tx.note);
    // When an EXPENSE in Home mentions Maava / Appayya / Ajji, it means that parent's
    // contributed money was USED to pay this Home expense!
    const usedParentFund =
      tx.type !== "income" && bucket.id !== "parents" ? familyContributor : null;

    out.push({
      tx,
      category: cat,
      bucket,
      matchedReason: reason,
      room,
      familyContributor,
      usedParentFund,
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
  /** Initial down payment / prev owner bucket total */
  downpaymentTotal: number;
  /** Loan & EMI bucket total */
  loanTotal: number;
  /** Property Valuation bucket total */
  valuationTotal: number;
  /** Registration & Stamp Duty bucket total (separated from Legal!) */
  registrationTotal: number;
  /** Legal & Advocate Fees bucket total (separated from Registration!) */
  legalTotal: number;
  /** Parents & Family Contributions total (from Salary / Income entries with Maava, Appayya, Ajji) */
  parentsContributionTotal: number;
  /** Amount of parents' contribution used across Home expense entries mentioning Maava, Appayya, Ajji */
  parentsUsedInExpensesTotal: number;
  /** Exact items where parents contributed money (Salary / Income entries) */
  parentContributionItems: ClassifiedHomeTx[];
  /** Exact Home expense items where parents' contributed money was used */
  parentUsedExpenseItems: ClassifiedHomeTx[];
  /** Net paid out-of-pocket by the couple (Sanidhya + Adi's own Home expenses) */
  coupleNetOutOfPocket: number;
  /** Exact Home expense items paid from the couple's own funds (Sanidhya + Adi) */
  coupleOwnExpenseItems: ClassifiedHomeTx[];
  /** Gross sum of every tracked entry */
  grossDocumentedTotal: number;
  firstDate: string | null;
  latestDate: string | null;
  bucketSummaries: BucketSummary[];
  /** Month keys in chronological order ("YYYY-MM") + short labels + per-bucket-per-month matrix */
  monthlyMatrix: {
    months: { key: string; label: string; total: number }[];
    rows: {
      bucket: HomeBucketDef;
      byMonth: Record<string, number>;
      total: number;
      count: number;
      pct: number;
    }[];
  };
  roomSummaries: { room: RoomDef; total: number; count: number }[];
  memberBreakdown: {
    id: string;
    name: string;
    /** Own-pocket couple contribution total (excludes expenses funded by parents) */
    total: number;
    /** Gross total of Home expenses logged as paid_by this member */
    grossPaidTotal: number;
    count: number;
    pct: number;
    items: ClassifiedHomeTx[];
  }[];
  familyContributors: {
    key: string;
    label: string;
    searchToken: string;
    /** Contributed via Salary / Income */
    total: number;
    count: number;
    /** Used across Home expenses */
    usedTotal: number;
    usedCount: number;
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
  let parentInflowTotal = 0;
  let parentsUsedInExpensesTotal = 0;
  let coupleOwnExpenseTotal = 0;

  let firstDate: string | null = null;
  let latestDate: string | null = null;

  const byBucket = new Map<string, ClassifiedHomeTx[]>();
  for (const b of buckets) byBucket.set(b.id, []);

  const parentContributionItems: ClassifiedHomeTx[] = [];
  const parentUsedExpenseItems: ClassifiedHomeTx[] = [];
  const coupleOwnExpenseItems: ClassifiedHomeTx[] = [];

  for (const item of items) {
    const amt = Number(item.tx.amount);

    if (!firstDate || item.tx.occurred_on < firstDate) firstDate = item.tx.occurred_on;
    if (!latestDate || item.tx.occurred_on > latestDate) latestDate = item.tx.occurred_on;

    const list = byBucket.get(item.bucket.id) ?? [];
    list.push(item);
    byBucket.set(item.bucket.id, list);

    const isParentContributionRow =
      item.bucket.id === "parents" || item.bucket.phase === "contribution";

    if (isParentContributionRow) {
      // Salary / Income entry with Maava / Appayya / Ajji = money CONTRIBUTED by parents
      parentInflowTotal += amt;
      parentContributionItems.push(item);
    } else if (item.tx.type !== "income") {
      // Home Expense / Investment / Transfer = money SPENT on the house
      if (item.bucket.phase === "purchase") {
        purchasePhaseTotal += amt;
      } else {
        renovationPhaseTotal += amt;
      }

      if (item.usedParentFund) {
        // Expense note mentions Maava / Appayya / Ajji = USED parents' contributed money
        parentsUsedInExpensesTotal += amt;
        parentUsedExpenseItems.push(item);
      } else {
        // Paid from Couple's (Sanidhya & Adi's) own money!
        coupleOwnExpenseTotal += amt;
        coupleOwnExpenseItems.push(item);
      }
    }
  }

  parentContributionItems.sort((a, b) => b.tx.occurred_on.localeCompare(a.tx.occurred_on));
  parentUsedExpenseItems.sort((a, b) => b.tx.occurred_on.localeCompare(a.tx.occurred_on));
  coupleOwnExpenseItems.sort((a, b) => b.tx.occurred_on.localeCompare(a.tx.occurred_on));

  // Total spent on the house = all Home expenses (purchase + renovation), NEVER inflated by Salary inflows!
  const totalProjectSpend = purchasePhaseTotal + renovationPhaseTotal;
  const grossDocumentedTotal = totalProjectSpend;

  // Parents' Contribution = sum of Salary/Income entries with Maava/Appayya/Ajji
  // (fallback to parentsUsedInExpensesTotal ONLY if zero Salary/Income entries exist)
  const parentsContributionTotal =
    parentContributionItems.length > 0 ? parentInflowTotal : parentsUsedInExpensesTotal;

  // Couple's Net Contribution (Sanidhya + Adi):
  // - When Home expenses mark which rows used parents' money (`usedParentFund`),
  //   `coupleOwnExpenseTotal` IS the exact rupee-for-rupee sum of Sanidhya + Adi's own contributions!
  // - If NO Home expense was marked with `maava`/`appayya`/`ajji` (`parentUsedExpenseItems.length === 0`),
  //   subtract `parentsContributionTotal` only when totalProjectSpend exceeds it.
  let coupleNetOutOfPocket = coupleOwnExpenseTotal;
  if (
    parentUsedExpenseItems.length === 0 &&
    parentsContributionTotal > 0 &&
    totalProjectSpend > parentsContributionTotal &&
    settings.parentContributionMode !== "regular"
  ) {
    coupleNetOutOfPocket = totalProjectSpend - parentsContributionTotal;
  }

  const denominator = Math.max(1, totalProjectSpend || parentsContributionTotal);

  const bucketSummaries: BucketSummary[] = buckets
    .map((bucket) => {
      const bItems =
        bucket.id === "parents"
          ? parentContributionItems.length > 0
            ? parentContributionItems
            : parentUsedExpenseItems
          : (byBucket.get(bucket.id) ?? []).sort((a, b) =>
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
  const valuationTotal = sumOfBucket("valuation");
  const registrationTotal = sumOfBucket("registration");
  const legalTotal = sumOfBucket("legal");

  // Category × Month cross-tab matrix (Home Expense categories only so totals equal Total Project Spend!)
  const expenseOnlyItems = items.filter(
    (x) => x.tx.type !== "income" && x.bucket.id !== "parents"
  );
  const allMonthKeysSet = new Set<string>();
  for (const item of expenseOnlyItems) {
    allMonthKeysSet.add(monthKey(new Date(item.tx.occurred_on)));
  }
  const orderedMonthKeys = [...allMonthKeysSet].sort((a, b) => a.localeCompare(b));
  const monthTotalsByKey: Record<string, number> = {};
  for (const mk of orderedMonthKeys) monthTotalsByKey[mk] = 0;

  const matrixRows = bucketSummaries
    .filter((bs) => bs.bucket.id !== "parents" && (bs.count > 0 || bs.budget))
    .map((bs) => {
      const byMonth: Record<string, number> = {};
      for (const mk of orderedMonthKeys) byMonth[mk] = 0;
      for (const item of bs.items) {
        const mk = monthKey(new Date(item.tx.occurred_on));
        const amt = Number(item.tx.amount);
        byMonth[mk] = (byMonth[mk] ?? 0) + amt;
        monthTotalsByKey[mk] = (monthTotalsByKey[mk] ?? 0) + amt;
      }
      return {
        bucket: bs.bucket,
        byMonth,
        total: bs.total,
        count: bs.count,
        pct: bs.pctOfProject,
      };
    });

  const monthlyMatrix = {
    months: orderedMonthKeys.map((mk) => ({
      key: mk,
      label: formatShortMonthKey(mk),
      total: monthTotalsByKey[mk] ?? 0,
    })),
    rows: matrixRows,
  };

  // Room breakdown
  const roomMap = new Map<string, { room: RoomDef; total: number; count: number }>();
  for (const item of expenseOnlyItems) {
    if (!item.room) continue;
    const cur = roomMap.get(item.room.id) ?? { room: item.room, total: 0, count: 0 };
    cur.total += Number(item.tx.amount);
    cur.count += 1;
    roomMap.set(item.room.id, cur);
  }
  const roomSummaries = [...roomMap.values()].sort((a, b) => b.total - a.total);

  // Member breakdown (Sanidhya & Adi's exact contributions + transaction lists!)
  const memberMap = new Map<
    string,
    {
      id: string;
      name: string;
      total: number;
      grossPaidTotal: number;
      count: number;
      items: ClassifiedHomeTx[];
    }
  >();
  for (const m of members) {
    memberMap.set(m.id, {
      id: m.id,
      name: m.display_name ?? m.email?.split("@")[0] ?? "Member",
      total: 0,
      grossPaidTotal: 0,
      count: 0,
      items: [],
    });
  }
  let memberOwnSum = 0;
  for (const item of expenseOnlyItems) {
    const key = item.tx.paid_by ?? item.tx.user_id;
    let row = memberMap.get(key);
    if (!row) {
      row = {
        id: key,
        name: "Household Member",
        total: 0,
        grossPaidTotal: 0,
        count: 0,
        items: [],
      };
      memberMap.set(key, row);
    }
    const amt = Number(item.tx.amount);
    row.grossPaidTotal += amt;

    // Only count towards Sanidhya/Adi's own contribution when it did NOT use parent funds
    if (!item.usedParentFund) {
      row.total += amt;
      row.count += 1;
      row.items.push(item);
      memberOwnSum += amt;
    }
  }
  const memberBreakdown = [...memberMap.values()]
    .map((m) => ({
      ...m,
      items: m.items.sort((a, b) => b.tx.occurred_on.localeCompare(a.tx.occurred_on)),
      pct: memberOwnSum > 0 ? Math.round((m.total / memberOwnSum) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Monthly stacked series + cumulative curve (Home Expenses only)
  const spendItems = expenseOnlyItems;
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

  const contribMap = new Map<
    string,
    {
      key: string;
      label: string;
      searchToken: string;
      total: number;
      count: number;
      usedTotal: number;
      usedCount: number;
    }
  >();

  const ensureContributor = (label: string) => {
    const key = label.toLowerCase();
    let cur = contribMap.get(key);
    if (!cur) {
      cur = {
        key,
        label,
        searchToken: key,
        total: 0,
        count: 0,
        usedTotal: 0,
        usedCount: 0,
      };
      contribMap.set(key, cur);
    }
    return cur;
  };

  for (const item of parentContributionItems) {
    const who = item.familyContributor ?? "Parents";
    const row = ensureContributor(who);
    row.total += Number(item.tx.amount);
    row.count += 1;
  }

  for (const item of parentUsedExpenseItems) {
    const who = item.usedParentFund ?? "Parents";
    const row = ensureContributor(who);
    row.usedTotal += Number(item.tx.amount);
    row.usedCount += 1;
    // Fallback only when zero Salary/Income contributions exist at all
    if (parentContributionItems.length === 0) {
      row.total += Number(item.tx.amount);
      row.count += 1;
    }
  }

  const familyContributors = [...contribMap.values()].sort(
    (a, b) => (b.total || b.usedTotal) - (a.total || a.usedTotal)
  );

  return {
    items,
    totalProjectSpend,
    purchasePhaseTotal,
    renovationPhaseTotal,
    downpaymentTotal,
    loanTotal,
    valuationTotal,
    registrationTotal,
    legalTotal,
    parentsContributionTotal,
    parentsUsedInExpensesTotal,
    parentContributionItems,
    parentUsedExpenseItems,
    coupleNetOutOfPocket,
    coupleOwnExpenseItems,
    grossDocumentedTotal,
    firstDate,
    latestDate,
    bucketSummaries,
    monthlyMatrix,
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

const storageKey = (householdId: string) => `duddify.home-tracker.v2.${householdId}`;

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
      bucketOverrides: parsed.bucketOverrides ?? {},
      customBuckets: Array.isArray(parsed.customBuckets) ? parsed.customBuckets : [],
      customRules: Array.isArray(parsed.customRules) ? parsed.customRules : [],
      txOverrides: parsed.txOverrides ?? {},
      plannedItems: parsed.plannedItems ?? {},
      preferredView: parsed.preferredView ?? "visual",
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
