/**
 * Demo catalogue: six divisions, two parameter-driven products each.
 * Prices are integer paise and tax-inclusive (GST).
 */
import type {
  FitRule,
  OptionGroup,
  PlaceholderTemplate,
  PrintAreaTemplate,
  PrintSpec,
  ProductParams,
  ProductPricing,
  TemplateLayout,
} from "@/lib/catalog/types";

export interface SeedTemplate {
  name: string;
  layout: TemplateLayout;
}

export interface SeedProduct {
  slug: string;
  name: string;
  summary: string;
  description: string;
  params: ProductParams;
  pricing: ProductPricing;
  printSpec: PrintSpec;
  supportsCsv?: boolean;
  featured?: boolean;
  tiers?: { minQty: number; discountPct: number }[];
  templates: SeedTemplate[];
}

export interface SeedDivision {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  accent: string;
  products: SeedProduct[];
}

// ─── helpers ────────────────────────────────────────────────────────────────

const fit = (minPt: number, maxPt: number, maxLines = 1): FitRule => ({
  mode: "shrink",
  minPt,
  maxPt,
  minTracking: -40,
  maxLines,
});

const area = (inset = 0.05, shape: "rect" | "ellipse" = "rect"): PrintAreaTemplate => ({
  id: "main",
  label: "Print area",
  x: inset,
  y: inset,
  w: 1 - inset * 2,
  h: 1 - inset * 2,
  shape,
});

function ph(
  key: string,
  label: string,
  box: [x: number, y: number, w: number, h: number],
  defaultText: string,
  style: Partial<Pick<PlaceholderTemplate, "fontFamily" | "fontWeight" | "color" | "align" | "csvColumn">> & {
    fit: FitRule;
  },
): PlaceholderTemplate {
  return {
    key,
    label,
    areaId: "main",
    x: box[0],
    y: box[1],
    w: box[2],
    h: box[3],
    defaultText,
    fontFamily: style.fontFamily ?? "Inter",
    fontWeight: style.fontWeight ?? 700,
    color: style.color ?? "#0E0F12",
    align: style.align ?? "center",
    fit: style.fit,
    csvColumn: style.csvColumn,
  };
}

const material = (
  choices: OptionGroup["choices"],
  defaultChoice = choices[0].id,
): OptionGroup => ({ id: "material", label: "Material", choices, defaultChoice });

const group = (
  id: string,
  label: string,
  choices: OptionGroup["choices"],
  defaultChoice = choices[0].id,
): OptionGroup => ({ id, label, choices, defaultChoice });

function defaults(
  groups: OptionGroup[],
  widthMm: number,
  heightMm: number,
  quantity: number,
): ProductParams["defaultConfig"] {
  return {
    widthMm,
    heightMm,
    orientation: widthMm === heightMm ? "square" : widthMm > heightMm ? "landscape" : "portrait",
    quantity,
    options: Object.fromEntries(groups.map((g) => [g.id, g.defaultChoice])),
  };
}

const ALL_ORIENTATIONS: ProductParams["orientations"] = ["portrait", "landscape", "square"];

// ─── 1. Labels & Stickers ───────────────────────────────────────────────────

const stickerGroups = [
  material([
    { id: "vinyl-gloss", label: "White vinyl · gloss", description: "Waterproof, outdoor-rated 3 yrs" },
    { id: "vinyl-matte", label: "White vinyl · matte", description: "Soft, glare-free finish" },
    { id: "clear", label: "Clear vinyl", multiplier: 1.15, description: "Transparent background" },
    { id: "holographic", label: "Holographic", multiplier: 1.6, description: "Rainbow shift effect" },
    { id: "kraft", label: "Kraft paper", multiplier: 0.85, description: "Natural, indoor use" },
  ]),
  group("shape", "Cut shape", [
    { id: "rect", label: "Rectangle" },
    { id: "rounded", label: "Rounded corners" },
    { id: "circle", label: "Circle / oval" },
    { id: "diecut", label: "Die-cut to artwork", multiplier: 1.2 },
  ], "rounded"),
];

const rollGroups = [
  material([
    { id: "paper-gloss", label: "Gloss paper", description: "Economical, dry products" },
    { id: "bopp-white", label: "White BOPP", multiplier: 1.25, description: "Oil & water resistant" },
    { id: "bopp-clear", label: "Clear BOPP", multiplier: 1.35, description: "No-label look" },
  ]),
  group("finish", "Finish", [
    { id: "none", label: "No lamination" },
    { id: "matte-lam", label: "Matte lamination", multiplier: 1.1 },
    { id: "gloss-lam", label: "Gloss lamination", multiplier: 1.1 },
  ]),
];

const labels: SeedDivision = {
  slug: "labels-stickers",
  name: "Labels & Stickers",
  tagline: "Die-cut, kiss-cut, on rolls or sheets.",
  description:
    "Brand stickers, product labels and packaging seals in vinyl, paper and specialty stocks — any size, any shape.",
  accent: "#FF4A1C",
  products: [
    {
      slug: "custom-vinyl-stickers",
      name: "Custom Vinyl Stickers",
      summary: "Waterproof die-cut stickers in any size from 25 mm.",
      description:
        "Thick, durable vinyl stickers cut to your exact size and shape. Perfect for laptops, bottles, packaging and giveaways.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 25,
          maxWidthMm: 300,
          minHeightMm: 25,
          maxHeightMm: 300,
          presets: [
            { label: "50 × 50 mm", widthMm: 50, heightMm: 50 },
            { label: "75 × 75 mm", widthMm: 75, heightMm: 75 },
            { label: "100 × 50 mm", widthMm: 100, heightMm: 50 },
            { label: "100 × 100 mm", widthMm: 100, heightMm: 100 },
          ],
        },
        orientations: ALL_ORIENTATIONS,
        optionGroups: stickerGroups,
        quantity: { min: 25, max: 10000, step: 25, presets: [50, 100, 250, 500, 1000] },
        defaultConfig: defaults(stickerGroups, 75, 75, 100),
      },
      pricing: { baseUnit: 600, ratePerCm2: 30, setupFee: 15000, minUnitPrice: 800 },
      printSpec: { bleedMm: 2, safeMm: 3, dpi: 300 },
      featured: true,
      templates: [
        {
          name: "Logo + tagline",
          layout: {
            background: "#FFFFFF",
            printAreas: [area(0.06)],
            placeholders: [
              ph("brand", "Brand name", [0.1, 0.3, 0.8, 0.25], "CUTMARK", { fontFamily: "Space Grotesk", fit: fit(10, 72) }),
              ph("tagline", "Tagline", [0.1, 0.6, 0.8, 0.12], "made with care", { fontWeight: 500, fit: fit(6, 28) }),
            ],
          },
        },
        {
          name: "Round badge",
          layout: {
            background: "#FF4A1C",
            printAreas: [area(0.05, "ellipse")],
            placeholders: [
              ph("headline", "Headline", [0.18, 0.36, 0.64, 0.22], "HELLO", { color: "#FFFFFF", fontFamily: "Oswald", fit: fit(10, 80) }),
              ph("sub", "Subline", [0.22, 0.6, 0.56, 0.1], "my name is", { color: "#FFFFFF", fontWeight: 500, fit: fit(6, 24) }),
            ],
          },
        },
      ],
    },
    {
      slug: "roll-labels",
      name: "Product Labels on Rolls",
      summary: "Machine-ready roll labels for bottles, jars and boxes.",
      description:
        "Labels supplied on rolls for hand or machine application. Choose paper or BOPP and an optional laminate.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 30,
          maxWidthMm: 200,
          minHeightMm: 20,
          maxHeightMm: 150,
          presets: [
            { label: "90 × 50 mm", widthMm: 90, heightMm: 50 },
            { label: "100 × 70 mm", widthMm: 100, heightMm: 70 },
            { label: "60 × 40 mm", widthMm: 60, heightMm: 40 },
          ],
        },
        orientations: ALL_ORIENTATIONS,
        optionGroups: rollGroups,
        quantity: { min: 250, max: 50000, step: 250, presets: [250, 500, 1000, 2500, 5000] },
        defaultConfig: defaults(rollGroups, 90, 50, 500),
      },
      pricing: { baseUnit: 150, ratePerCm2: 12, setupFee: 50000, minUnitPrice: 250 },
      printSpec: { bleedMm: 1.5, safeMm: 2, dpi: 300 },
      templates: [
        {
          name: "Product label",
          layout: {
            background: "#F5F4F0",
            printAreas: [area(0.04)],
            placeholders: [
              ph("product", "Product name", [0.08, 0.18, 0.84, 0.32], "Wild Honey", { fontFamily: "Playfair Display", fit: fit(8, 60) }),
              ph("detail", "Details", [0.08, 0.58, 0.84, 0.14], "RAW · UNFILTERED · 500 g", { fontWeight: 500, fit: fit(5, 18) }),
              ph("maker", "Maker", [0.08, 0.76, 0.84, 0.1], "Hillside Apiaries, Coorg", { fontWeight: 400, fit: fit(5, 14) }),
            ],
          },
        },
      ],
    },
  ],
};

// ─── 2. Race & Event Numbers ────────────────────────────────────────────────

const bibGroups = [
  material([
    { id: "tyvek", label: "Tyvek", description: "Tear-proof, sweat-proof, lightweight" },
    { id: "synthetic", label: "Waterproof synthetic", multiplier: 1.2, description: "For triathlon & rain" },
  ]),
  group("fixing", "Fixing", [
    { id: "none", label: "No holes" },
    { id: "punched", label: "Pre-punched pin holes", addPerUnit: 100 },
  ]),
];

const bibLayout: TemplateLayout = {
  background: "#FFFFFF",
  printAreas: [area(0.04)],
  placeholders: [
    ph("event", "Event name", [0.06, 0.06, 0.88, 0.14], "MONSOON 10K · 2026", {
      fontFamily: "Space Grotesk",
      fit: fit(10, 40),
      csvColumn: "event",
    }),
    ph("number", "Race number", [0.06, 0.24, 0.88, 0.5], "1024", {
      fontFamily: "Oswald",
      fit: fit(48, 260),
      csvColumn: "number",
    }),
    ph("name", "Athlete name", [0.06, 0.78, 0.88, 0.14], "PRIYA", {
      fontWeight: 700,
      color: "#FF4A1C",
      fit: fit(10, 44),
      csvColumn: "name",
    }),
  ],
};

const numberSetGroups = [
  material([
    { id: "vinyl", label: "Outdoor vinyl", description: "Sticks to frames & helmets" },
    { id: "reflective", label: "Reflective vinyl", multiplier: 1.5, description: "Visible at night" },
  ]),
];

const raceNumbers: SeedDivision = {
  slug: "race-numbers",
  name: "Race & Event Numbers",
  tagline: "Bibs and number sets, merged from your entry list.",
  description:
    "Running bibs, cycling numbers and event ID — upload your CSV and every athlete gets their own number and name, perfectly fitted.",
  accent: "#2F6BFF",
  products: [
    {
      slug: "race-bibs",
      name: "Race Bibs",
      summary: "Tyvek race bibs with variable numbers and names from CSV.",
      description:
        "Tear-proof bibs for runs, rides and triathlons. Upload a CSV of entrants and we generate one fitted bib per row.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 120,
          maxWidthMm: 250,
          minHeightMm: 90,
          maxHeightMm: 200,
          presets: [
            { label: "A5 · 210 × 148 mm", widthMm: 210, heightMm: 148 },
            { label: "A6 · 148 × 105 mm", widthMm: 148, heightMm: 105 },
            { label: "Standard · 200 × 150 mm", widthMm: 200, heightMm: 150 },
          ],
        },
        orientations: ["landscape"],
        optionGroups: bibGroups,
        quantity: { min: 10, max: 5000, step: 10, presets: [50, 100, 250, 500, 1000] },
        defaultConfig: defaults(bibGroups, 210, 148, 250),
      },
      pricing: { baseUnit: 1200, ratePerCm2: 3, setupFee: 50000, minUnitPrice: 1500 },
      printSpec: { bleedMm: 3, safeMm: 5, dpi: 300 },
      supportsCsv: true,
      featured: true,
      templates: [{ name: "Classic bib", layout: bibLayout }],
    },
    {
      slug: "bike-helmet-number-set",
      name: "Bike & Helmet Number Set",
      summary: "Frame and helmet number stickers, one set per rider.",
      description:
        "Small vinyl number stickers for seat posts, frames and helmets, generated per rider from your CSV.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 50,
          maxWidthMm: 150,
          minHeightMm: 30,
          maxHeightMm: 100,
          presets: [
            { label: "Frame · 100 × 60 mm", widthMm: 100, heightMm: 60 },
            { label: "Helmet · 70 × 40 mm", widthMm: 70, heightMm: 40 },
          ],
        },
        orientations: ["landscape"],
        optionGroups: numberSetGroups,
        quantity: { min: 10, max: 5000, step: 10, presets: [50, 100, 250, 500] },
        defaultConfig: defaults(numberSetGroups, 100, 60, 100),
      },
      pricing: { baseUnit: 800, ratePerCm2: 8, setupFee: 30000, minUnitPrice: 1000 },
      printSpec: { bleedMm: 2, safeMm: 3, dpi: 300 },
      supportsCsv: true,
      templates: [
        {
          name: "Number only",
          layout: {
            background: "#FFD600",
            printAreas: [area(0.06)],
            placeholders: [
              ph("number", "Rider number", [0.08, 0.12, 0.84, 0.76], "77", {
                fontFamily: "Oswald",
                fit: fit(20, 160),
                csvColumn: "number",
              }),
            ],
          },
        },
      ],
    },
  ],
};

// ─── 3. MTB Boards ──────────────────────────────────────────────────────────

const boardGroups = [
  material([
    { id: "correx", label: "Correx 3 mm", description: "Fluted, light, classic plate" },
    { id: "pp", label: "Polypropylene 1.5 mm", multiplier: 0.9, description: "Flexible, crash-tolerant" },
    { id: "acp", label: "Aluminium composite", multiplier: 2.2, description: "Rigid keepsake plate" },
  ]),
  group("mounting", "Mounting", [
    { id: "ziptie", label: "Zip-tie holes (3)" },
    { id: "slots", label: "Cable-tie slots", addPerUnit: 1000 },
  ]),
];

const boardLayout: TemplateLayout = {
  background: "#0E0F12",
  printAreas: [area(0.05)],
  placeholders: [
    ph("event", "Event", [0.08, 0.07, 0.84, 0.14], "ENDURO SERIES · RD 3", {
      color: "#FFFFFF",
      fontFamily: "Space Grotesk",
      fit: fit(10, 36),
      csvColumn: "event",
    }),
    ph("number", "Plate number", [0.08, 0.24, 0.84, 0.52], "212", {
      color: "#FFFFFF",
      fontFamily: "Oswald",
      fit: fit(60, 300),
      csvColumn: "number",
    }),
    ph("name", "Rider", [0.08, 0.8, 0.84, 0.12], "KABIR S.", {
      color: "#FF4A1C",
      fit: fit(10, 40),
      csvColumn: "name",
    }),
  ],
};

const mtb: SeedDivision = {
  slug: "mtb-boards",
  name: "MTB Boards",
  tagline: "Handlebar plates built for mud and crashes.",
  description:
    "Handlebar and frame number boards for enduro, XC and downhill — rider numbers merged straight from your entry list.",
  accent: "#2BB673",
  products: [
    {
      slug: "mtb-handlebar-board",
      name: "MTB Handlebar Board",
      summary: "Standard handlebar number plates in Correx, PP or ACP.",
      description:
        "Race-ready handlebar boards with zip-tie holes. Choose a standard plate size and material — numbers can be merged from CSV.",
      params: {
        size: {
          mode: "presets",
          minWidthMm: 200,
          maxWidthMm: 250,
          minHeightMm: 160,
          maxHeightMm: 200,
          presets: [
            { label: "Standard · 230 × 190 mm", widthMm: 230, heightMm: 190 },
            { label: "Large · 250 × 200 mm", widthMm: 250, heightMm: 200 },
            { label: "Youth · 200 × 160 mm", widthMm: 200, heightMm: 160 },
          ],
        },
        orientations: ["landscape"],
        optionGroups: boardGroups,
        quantity: { min: 5, max: 2000, step: 1, presets: [25, 50, 100, 250] },
        defaultConfig: defaults(boardGroups, 230, 190, 100),
      },
      pricing: { baseUnit: 6000, ratePerCm2: 10, setupFee: 50000, minUnitPrice: 7000 },
      printSpec: { bleedMm: 3, safeMm: 6, dpi: 300 },
      supportsCsv: true,
      featured: true,
      templates: [{ name: "Night plate", layout: boardLayout }],
    },
    {
      slug: "mtb-frame-plate",
      name: "MTB Frame Plate",
      summary: "Compact frame-mounted plates for XC and gravel.",
      description: "Smaller side plates for frames and seat posts. Same tough materials, rider-matched numbers.",
      params: {
        size: {
          mode: "presets",
          minWidthMm: 120,
          maxWidthMm: 160,
          minHeightMm: 80,
          maxHeightMm: 110,
          presets: [
            { label: "Frame · 140 × 100 mm", widthMm: 140, heightMm: 100 },
            { label: "Compact · 120 × 80 mm", widthMm: 120, heightMm: 80 },
          ],
        },
        orientations: ["landscape"],
        optionGroups: boardGroups,
        quantity: { min: 5, max: 2000, step: 1, presets: [25, 50, 100, 250] },
        defaultConfig: defaults(boardGroups, 140, 100, 50),
      },
      pricing: { baseUnit: 3500, ratePerCm2: 10, setupFee: 30000, minUnitPrice: 4000 },
      printSpec: { bleedMm: 3, safeMm: 5, dpi: 300 },
      supportsCsv: true,
      templates: [{ name: "Frame number", layout: boardLayout }],
    },
  ],
};

// ─── 4. Stamps ──────────────────────────────────────────────────────────────

const inkChoices = [
  { id: "black", label: "Black", swatch: "#111111" },
  { id: "blue", label: "Blue", swatch: "#1E40AF" },
  { id: "red", label: "Red", swatch: "#B91C1C" },
  { id: "green", label: "Green", swatch: "#15803D" },
  { id: "violet", label: "Violet", swatch: "#6D28D9" },
];

const selfInkGroups = [
  group("ink", "Ink colour", inkChoices),
  group("body", "Body", [
    { id: "standard", label: "Standard" },
    { id: "heavy", label: "Heavy-duty metal", multiplier: 1.6 },
  ]),
];

const woodGroups = [
  group("ink", "Pad ink colour", inkChoices),
  group("handle", "Handle", [
    { id: "beech", label: "Beech wood" },
    { id: "rosewood", label: "Rosewood", addPerUnit: 15000 },
  ]),
];

const stamps: SeedDivision = {
  slug: "stamps",
  name: "Stamps",
  tagline: "Self-inking and classic rubber stamps.",
  description:
    "Company seals, signatures, address and approval stamps — crisp laser-engraved rubber in self-inking or wooden mounts.",
  accent: "#6D28D9",
  products: [
    {
      slug: "self-inking-stamp",
      name: "Self-Inking Stamp",
      summary: "Re-inkable office stamps in standard plate sizes.",
      description: "Clean impressions for thousands of uses. Pick a plate size, ink colour and body.",
      params: {
        size: {
          mode: "presets",
          minWidthMm: 38,
          maxWidthMm: 60,
          minHeightMm: 14,
          maxHeightMm: 40,
          presets: [
            { label: "38 × 14 mm", widthMm: 38, heightMm: 14 },
            { label: "47 × 18 mm", widthMm: 47, heightMm: 18 },
            { label: "58 × 22 mm", widthMm: 58, heightMm: 22 },
            { label: "60 × 40 mm", widthMm: 60, heightMm: 40 },
          ],
        },
        orientations: ["landscape"],
        optionGroups: selfInkGroups,
        quantity: { min: 1, max: 200, step: 1, presets: [1, 2, 5, 10, 25] },
        defaultConfig: defaults(selfInkGroups, 47, 18, 1),
      },
      pricing: { baseUnit: 45000, ratePerCm2: 2000, setupFee: 0, minUnitPrice: 45000 },
      printSpec: { bleedMm: 0, safeMm: 1, dpi: 600 },
      tiers: [
        { minQty: 10, discountPct: 5 },
        { minQty: 25, discountPct: 10 },
        { minQty: 50, discountPct: 15 },
      ],
      templates: [
        {
          name: "Company address",
          layout: {
            background: "#FFFFFF",
            printAreas: [area(0.04)],
            placeholders: [
              ph("company", "Company", [0.06, 0.08, 0.88, 0.34], "NORTHWIND TRADERS", { fit: fit(5, 24) }),
              ph("line1", "Address line", [0.06, 0.46, 0.88, 0.22], "14 MG Road, Pune 411001", { fontWeight: 500, fit: fit(4, 14) }),
              ph("line2", "Contact", [0.06, 0.72, 0.88, 0.2], "GSTIN 27ABCDE1234F1Z5", { fontWeight: 500, fit: fit(4, 12) }),
            ],
          },
        },
      ],
    },
    {
      slug: "round-rubber-stamp",
      name: "Round Rubber Stamp",
      summary: "Classic round seals on wooden handles.",
      description: "Traditional round company seals and notary-style stamps, any diameter from 25 to 60 mm.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 25,
          maxWidthMm: 60,
          minHeightMm: 25,
          maxHeightMm: 60,
          presets: [
            { label: "Ø 30 mm", widthMm: 30, heightMm: 30 },
            { label: "Ø 40 mm", widthMm: 40, heightMm: 40 },
            { label: "Ø 50 mm", widthMm: 50, heightMm: 50 },
          ],
          square: true,
        },
        orientations: ["square"],
        optionGroups: woodGroups,
        quantity: { min: 1, max: 200, step: 1, presets: [1, 2, 5, 10] },
        defaultConfig: defaults(woodGroups, 40, 40, 1),
      },
      pricing: { baseUnit: 35000, ratePerCm2: 1500, setupFee: 0, minUnitPrice: 35000 },
      printSpec: { bleedMm: 0, safeMm: 1, dpi: 600 },
      tiers: [
        { minQty: 10, discountPct: 5 },
        { minQty: 25, discountPct: 10 },
      ],
      templates: [
        {
          name: "Round seal",
          layout: {
            background: "#FFFFFF",
            printAreas: [area(0.04, "ellipse")],
            placeholders: [
              ph("company", "Company", [0.15, 0.3, 0.7, 0.2], "NORTHWIND", { fit: fit(5, 20) }),
              ph("center", "Centre text", [0.2, 0.52, 0.6, 0.16], "APPROVED", { color: "#B91C1C", fit: fit(4, 16) }),
            ],
          },
        },
      ],
    },
  ],
};

// ─── 5. Trophies ────────────────────────────────────────────────────────────

const trophyGroups = [
  material([
    { id: "clear", label: "Clear acrylic 10 mm" },
    { id: "frosted", label: "Frosted acrylic", multiplier: 1.1 },
    { id: "gold", label: "Mirror gold acrylic", multiplier: 1.4 },
  ]),
  group("base", "Base", [
    { id: "black", label: "Black piano base" },
    { id: "walnut", label: "Walnut base", addPerUnit: 25000 },
  ]),
];

const plaqueGroups = [
  material([
    { id: "walnut", label: "Walnut wood" },
    { id: "oak", label: "Oak wood", multiplier: 0.9 },
    { id: "slate", label: "Natural slate", multiplier: 1.3 },
  ]),
];

const trophies: SeedDivision = {
  slug: "trophies",
  name: "Trophies",
  tagline: "Acrylic awards and engraved plaques.",
  description:
    "Custom-shaped acrylic trophies, plaques and medals for races, corporate awards and school events — engraved with every winner's name.",
  accent: "#C9A227",
  products: [
    {
      slug: "acrylic-trophy",
      name: "Acrylic Trophy",
      summary: "UV-printed acrylic awards on a weighted base.",
      description: "Thick acrylic awards printed in full colour, mounted on a weighted base. Add each winner's name.",
      params: {
        size: {
          mode: "presets",
          minWidthMm: 100,
          maxWidthMm: 160,
          minHeightMm: 150,
          maxHeightMm: 250,
          presets: [
            { label: "Small · 100 × 150 mm", widthMm: 100, heightMm: 150 },
            { label: "Medium · 130 × 200 mm", widthMm: 130, heightMm: 200 },
            { label: "Large · 160 × 250 mm", widthMm: 160, heightMm: 250 },
          ],
        },
        orientations: ["portrait"],
        optionGroups: trophyGroups,
        quantity: { min: 1, max: 500, step: 1, presets: [1, 3, 10, 25, 50] },
        defaultConfig: defaults(trophyGroups, 130, 200, 3),
      },
      pricing: { baseUnit: 90000, ratePerCm2: 200, setupFee: 25000, minUnitPrice: 90000 },
      printSpec: { bleedMm: 0, safeMm: 6, dpi: 300 },
      supportsCsv: true,
      featured: true,
      tiers: [
        { minQty: 10, discountPct: 5 },
        { minQty: 25, discountPct: 10 },
        { minQty: 50, discountPct: 15 },
      ],
      templates: [
        {
          name: "Winner award",
          layout: {
            background: "#FFFFFF",
            printAreas: [area(0.08)],
            placeholders: [
              ph("place", "Place", [0.12, 0.14, 0.76, 0.22], "1st", { fontFamily: "Playfair Display", color: "#C9A227", fit: fit(18, 120) }),
              ph("title", "Award", [0.12, 0.42, 0.76, 0.12], "CHAMPION", { fontFamily: "Space Grotesk", fit: fit(10, 40) }),
              ph("name", "Winner", [0.12, 0.58, 0.76, 0.12], "Ananya Rao", { fontWeight: 500, fit: fit(8, 32), csvColumn: "name" }),
              ph("event", "Event", [0.12, 0.76, 0.76, 0.1], "City Chess Open 2026", { fontWeight: 400, fit: fit(6, 20), csvColumn: "event" }),
            ],
          },
        },
      ],
    },
    {
      slug: "engraved-plaque",
      name: "Engraved Plaque",
      summary: "Wood and slate plaques for recognition walls.",
      description: "Laser-engraved plaques for employee awards, donors and milestones.",
      params: {
        size: {
          mode: "presets",
          minWidthMm: 148,
          maxWidthMm: 297,
          minHeightMm: 148,
          maxHeightMm: 297,
          presets: [
            { label: "A5 · 148 × 210 mm", widthMm: 148, heightMm: 210 },
            { label: "A4 · 210 × 297 mm", widthMm: 210, heightMm: 297 },
          ],
        },
        orientations: ["portrait", "landscape"],
        optionGroups: plaqueGroups,
        quantity: { min: 1, max: 300, step: 1, presets: [1, 5, 10, 25] },
        defaultConfig: defaults(plaqueGroups, 148, 210, 1),
      },
      pricing: { baseUnit: 70000, ratePerCm2: 150, setupFee: 20000, minUnitPrice: 70000 },
      printSpec: { bleedMm: 0, safeMm: 8, dpi: 300 },
      supportsCsv: true,
      tiers: [
        { minQty: 10, discountPct: 5 },
        { minQty: 25, discountPct: 10 },
      ],
      templates: [
        {
          name: "Recognition",
          layout: {
            background: "#5B3A29",
            printAreas: [area(0.1)],
            placeholders: [
              ph("title", "Title", [0.14, 0.18, 0.72, 0.14], "IN RECOGNITION OF", { color: "#F5E6C8", fontFamily: "Space Grotesk", fit: fit(8, 30) }),
              ph("name", "Name", [0.14, 0.38, 0.72, 0.16], "Rahul Mehta", { color: "#FFFFFF", fontFamily: "Playfair Display", fit: fit(12, 54), csvColumn: "name" }),
              ph("reason", "Reason", [0.14, 0.6, 0.72, 0.2], "Ten years of outstanding service", { color: "#F5E6C8", fontWeight: 400, fit: fit(8, 22, 2) }),
            ],
          },
        },
      ],
    },
  ],
};

// ─── 6. Laser-Cut Work ──────────────────────────────────────────────────────

const signGroups = [
  material([
    { id: "acrylic", label: "Acrylic 3 mm" },
    { id: "plywood", label: "Birch plywood 4 mm", multiplier: 0.8 },
    { id: "mdf", label: "MDF 3 mm", multiplier: 0.7 },
    { id: "acp", label: "Aluminium composite", multiplier: 1.3 },
  ]),
  group("finish", "Finish", [
    { id: "raw", label: "Raw / natural" },
    { id: "printed", label: "UV printed", multiplier: 1.2 },
  ], "printed"),
];

const keychainGroups = [
  material([
    { id: "acrylic", label: "Clear acrylic" },
    { id: "wood", label: "Birch wood", multiplier: 0.9 },
    { id: "mirror", label: "Mirror acrylic", multiplier: 1.3 },
  ]),
];

const laser: SeedDivision = {
  slug: "laser-cut",
  name: "Laser-Cut Work",
  tagline: "Signage, shapes and keepsakes cut to the micron.",
  description:
    "Laser-cut signage, nameplates, keychains and display pieces in acrylic, wood and composite — cut to any outline.",
  accent: "#0EA5A4",
  products: [
    {
      slug: "laser-cut-sign",
      name: "Laser-Cut Sign",
      summary: "Office, café and wayfinding signs in any size.",
      description: "Precision-cut signs with optional UV-printed artwork. Any size up to 1200 × 900 mm.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 100,
          maxWidthMm: 1200,
          minHeightMm: 100,
          maxHeightMm: 900,
          presets: [
            { label: "300 × 200 mm", widthMm: 300, heightMm: 200 },
            { label: "600 × 400 mm", widthMm: 600, heightMm: 400 },
            { label: "900 × 300 mm", widthMm: 900, heightMm: 300 },
          ],
        },
        orientations: ALL_ORIENTATIONS,
        optionGroups: signGroups,
        quantity: { min: 1, max: 200, step: 1, presets: [1, 2, 5, 10] },
        defaultConfig: defaults(signGroups, 600, 400, 1),
      },
      pricing: { baseUnit: 20000, ratePerCm2: 60, setupFee: 30000, minUnitPrice: 30000 },
      printSpec: { bleedMm: 0, safeMm: 10, dpi: 150 },
      tiers: [
        { minQty: 10, discountPct: 8 },
        { minQty: 50, discountPct: 15 },
      ],
      templates: [
        {
          name: "Storefront sign",
          layout: {
            background: "#0E0F12",
            printAreas: [area(0.06)],
            placeholders: [
              ph("name", "Name", [0.1, 0.22, 0.8, 0.36], "STUDIO NORTH", { color: "#FFFFFF", fontFamily: "Space Grotesk", fit: fit(18, 400) }),
              ph("sub", "Subline", [0.1, 0.64, 0.8, 0.14], "design · print · make", { color: "#FF4A1C", fontWeight: 500, fit: fit(10, 160) }),
            ],
          },
        },
      ],
    },
    {
      slug: "laser-cut-keychains",
      name: "Laser-Cut Keychains",
      summary: "Custom-shape keychains for merch and events.",
      description: "Acrylic and wood keychains cut to your shape, printed or engraved, with rings attached.",
      params: {
        size: {
          mode: "custom",
          minWidthMm: 30,
          maxWidthMm: 80,
          minHeightMm: 30,
          maxHeightMm: 80,
          presets: [
            { label: "40 × 40 mm", widthMm: 40, heightMm: 40 },
            { label: "60 × 35 mm", widthMm: 60, heightMm: 35 },
          ],
        },
        orientations: ALL_ORIENTATIONS,
        optionGroups: keychainGroups,
        quantity: { min: 25, max: 5000, step: 25, presets: [50, 100, 250, 500] },
        defaultConfig: defaults(keychainGroups, 60, 35, 100),
      },
      pricing: { baseUnit: 2500, ratePerCm2: 100, setupFee: 20000, minUnitPrice: 3000 },
      printSpec: { bleedMm: 1, safeMm: 2, dpi: 300 },
      supportsCsv: true,
      templates: [
        {
          name: "Name tag",
          layout: {
            background: "#FFFFFF",
            printAreas: [area(0.08)],
            placeholders: [
              ph("name", "Name", [0.12, 0.3, 0.76, 0.4], "AARAV", { fontFamily: "Oswald", fit: fit(8, 60), csvColumn: "name" }),
            ],
          },
        },
      ],
    },
  ],
};

export const DIVISIONS: SeedDivision[] = [labels, raceNumbers, mtb, stamps, trophies, laser];

/** Global volume discounts — automatic from 100 units (PRD §05). */
export const GLOBAL_TIERS = [
  { minQty: 100, discountPct: 10 },
  { minQty: 250, discountPct: 15 },
  { minQty: 500, discountPct: 20 },
  { minQty: 1000, discountPct: 25 },
];
