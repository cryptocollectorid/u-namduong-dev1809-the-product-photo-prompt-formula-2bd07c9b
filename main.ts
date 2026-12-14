// The Product Photo Prompt Formula
// Deterministic, no network, no dependencies. Node 22+ runs TypeScript natively.
// Writes one reusable AI image prompt formula (fill-in slots for every
// photographic decision) plus one filled example, under 120 words total.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const entry = [
  "FORMULA (swap brackets, keep rest): '[PRODUCT+color/material/size] hero shot, centered, fills 80% frame, [ANGLE: 3/4 front eye-level|45° top-down], [LENS: 85mm f/8, tack-sharp texture, true proportions], [LIGHT: softbox left 45°, white bounce right, soft shadow], [BG: seamless matte #F5F2EC, faint reflection], [STYLE: premium e-commerce, true color, 4:5], no hands/text/logo/watermark/props/distortion/blur.'",
  "EXAMPLE: 'Matte-black 350ml steel bottle hero shot, centered, fills 80% frame, 3/4 front eye-level, 85mm f/8 tack-sharp texture, softbox left 45°, white bounce right, seamless matte #F5F2EC, soft shadow, premium e-commerce, true color, 4:5, no hands/text/logo/watermark/props/distortion.'",
  "Reuse defaults for catalog consistency.",
].join("\n");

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
}

assertEntry(entry);

function writeEntry(target: string): void {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, entry, "utf8");
}

try {
  writeEntry("/output/entry.txt");
} catch {
  writeEntry(join(process.cwd(), "output", "entry.txt"));
}

console.log(entry);
console.log(`\n[${[...entry].length} chars, ${entry.trim().split(/\s+/).length} words]`);
