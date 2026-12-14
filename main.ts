// The Product Photo Prompt Formula
// Deterministic, no network, no dependencies. Node 22+ runs TypeScript natively.
// Writes one reusable AI image prompt formula (fill-in slots for every
// photographic decision) plus one filled example, under 120 words total.
// The guards below verify the formula really carries every photographic
// decision (product, angle, lens, lighting, background, style) and that
// the example is fully filled in -- no bracketed placeholder may leak
// from the formula into the example a seller would copy verbatim.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const entry = [
  "FORMULA (swap brackets, keep rest): '[PRODUCT+color/material/size] hero shot, centered, fills 80% frame, [ANGLE: 3/4 front eye-level|45° top-down], [LENS: 85mm f/8, tack-sharp texture, true proportions], [LIGHT: softbox left 45°, white bounce right, soft shadow], [BG: seamless matte #F5F2EC, faint reflection], [STYLE: premium e-commerce, true color, 4:5], no hands/text/logo/watermark/props/distortion/blur.'",
  "EXAMPLE: 'Matte-black 350ml steel bottle hero shot, centered, fills 80% frame, 3/4 front eye-level, 85mm f/8 tack-sharp texture, softbox left 45°, white bounce right, seamless matte #F5F2EC, soft shadow, premium e-commerce, true color, 4:5, no hands/text/logo/watermark/props/distortion.'",
  "Reuse defaults for catalog consistency.",
].join("\n");

// Every photographic decision the formula must lock down as a slot.
// If a future edit drops one, the prompt stops being a formula and
// becomes a vague wish -- fail loudly instead of shipping it.
const FORMULA_SLOTS = [
  "[PRODUCT",
  "[ANGLE:",
  "[LENS:",
  "[LIGHT:",
  "[BG:",
  "[STYLE:",
] as const;

// Concrete defaults each slot must carry, grouped by decision so a
// failure message names exactly which decision went missing.
const SLOT_DEFAULTS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["angle", ["3/4 front eye-level", "45° top-down"]],
  ["lens", ["85mm", "f/8", "tack-sharp texture", "true proportions"]],
  ["lighting", ["softbox left 45°", "white bounce right", "soft shadow"]],
  ["background", ["seamless matte", "#F5F2EC", "faint reflection"]],
  ["style", ["premium e-commerce", "true color", "4:5"]],
  ["framing", ["hero shot", "centered", "fills 80% frame"]],
  ["negatives", ["no hands/text/logo/watermark/props/distortion/blur"]],
];

function assertEntry(value: string): void {
  const length = [...value].length;
  if (length < 1 || length > 780) {
    throw new Error(`entry must be 1-780 characters, got ${length}`);
  }
  const words = value.trim().split(/\s+/).length;
  if (words >= 120) {
    throw new Error(`entry must be under 120 words, got ${words}`);
  }
  if (value.trim() !== value || value.trim() === "") {
    throw new Error("entry must have no padding whitespace");
  }
  if (/\b(?:TODO|TBD|lorem|placeholder)\b/i.test(value)) {
    throw new Error("entry must not contain drafting placeholders");
  }
}

// The entry is three lines with distinct jobs: formula, filled example,
// reuse note. Validate each line against its own job so the two prompts
// can never silently swap roles or drift apart.
function assertStructure(value: string): void {
  const lines = value.split("\n");
  if (lines.length !== 3) {
    throw new Error(`entry must be exactly 3 lines, got ${lines.length}`);
  }
  const [formula, example, reuse] = lines as [string, string, string];
  if (!formula.startsWith("FORMULA (swap brackets, keep rest): '")) {
    throw new Error("line 1 must be the bracketed FORMULA prompt");
  }
  if (!example.startsWith("EXAMPLE: '")) {
    throw new Error("line 2 must be the filled EXAMPLE prompt");
  }
  if (reuse !== "Reuse defaults for catalog consistency.") {
    throw new Error("line 3 must be the catalog-consistency reuse note");
  }
  assertFormula(formula);
  assertExample(example);
}

function assertFormula(formula: string): void {
  for (const slot of FORMULA_SLOTS) {
    if (!formula.includes(slot)) {
      throw new Error(`formula is missing its ${slot} slot`);
    }
  }
  // Balanced, closed brackets: an unclosed slot would swallow the rest
  // of the prompt when a seller swaps values in.
  const opens = formula.split("[").length - 1;
  const closes = formula.split("]").length - 1;
  if (opens !== FORMULA_SLOTS.length || closes !== opens) {
    throw new Error(
      `formula brackets must be ${FORMULA_SLOTS.length} balanced pairs, got ${opens} open / ${closes} close`,
    );
  }
  for (const [decision, keywords] of SLOT_DEFAULTS) {
    for (const keyword of keywords) {
      if (!formula.includes(keyword)) {
        throw new Error(`formula ${decision} default missing: ${keyword}`);
      }
    }
  }
}

// The example proves the formula works: a real product (color, material,
// size all specified) with every slot resolved to its default. Crucially
// it must contain NO brackets -- a leftover "[ANGLE: ...]" in the line a
// seller copies into an image model would render as literal text.
function assertExample(example: string): void {
  if (example.includes("[") || example.includes("]")) {
    throw new Error("example must be fully filled: no bracket placeholder left");
  }
  const filled = [
    "Matte-black", // product color
    "350ml", // product size
    "steel bottle", // product material + object
    "hero shot",
    "centered",
    "fills 80% frame",
    "3/4 front eye-level", // angle slot resolved
    "85mm f/8", // lens slot resolved
    "tack-sharp texture",
    "softbox left 45°", // lighting slot resolved
    "white bounce right",
    "seamless matte #F5F2EC", // background slot resolved
    "soft shadow",
    "premium e-commerce", // style slot resolved
    "true color",
    "4:5",
    "no hands/text/logo/watermark/props/distortion",
  ];
  for (const keyword of filled) {
    if (!example.includes(keyword)) {
      throw new Error(`example is missing filled detail: ${keyword}`);
    }
  }
}

assertEntry(entry);
assertStructure(entry);

function writeEntry(target: string): void {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, entry, "utf8");
  // Read back and compare byte-for-byte (as decoded UTF-8): a truncated
  // or re-encoded write must fail here, not at judging time. Note the
  // degree signs and hex color make encoding drift a real risk.
  const written = readFileSync(target, "utf8");
  if (written !== entry) {
    throw new Error(
      `written entry mismatch: ${[...written].length} chars on disk vs ${[...entry].length} expected`,
    );
  }
}

try {
  writeEntry("/output/entry.txt");
} catch (error) {
  // Only an unwritable /output (local run) may fall back. A read-back
  // mismatch means the primary file exists but is wrong -- surface that
  // instead of silently writing a good copy somewhere nobody reads.
  if (error instanceof Error && error.message.startsWith("written entry mismatch")) {
    throw error;
  }
  writeEntry(join(process.cwd(), "output", "entry.txt"));
}

const charCount = [...entry].length;
const wordCount = entry.trim().split(/\s+/).length;
console.log(entry);
console.log(`\n[${charCount} chars, ${wordCount} words]`);
