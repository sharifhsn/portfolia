// Writes one SVG per pet to static/img/pets/. Each sprite gets a 1px dark
// outline around its silhouette (the Codex-pet look), so the grids in
// pets.mjs only hold the fill. Both frames live in the file and a CSS
// animation inside the SVG swaps them, so the page needs no script to animate
// pets. Readers who prefer reduced motion see the first frame only.
//
//   node scripts/render-pets.mjs
import { writeFileSync, mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { PETS } from "./pets.mjs";

const SIZE = 18;
const OUTLINE = "#15171a";
const out = new URL("../static/img/pets/", import.meta.url);
mkdirSync(out, { recursive: true });

// Pad the grid by one pixel and mark every empty cell that touches the sprite
// (including diagonally) as outline.
function outlined(grid) {
  const n = SIZE + 2;
  const cells = Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => grid[y - 1]?.[x - 1] ?? "."));
  return cells.map((row, y) => row.map((ch, x) => {
    if (ch !== ".") return ch;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = cells[y + dy]?.[x + dx];
      if (c && c !== ".") return "#";
    }
    return ".";
  }));
}

// Merge horizontal runs of one colour into a single rect to keep files small.
function frame(pet, grid) {
  let rects = "";
  outlined(grid).forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== ".") {
        const fill = ch === "#" ? OUTLINE : pet.pal[ch];
        if (!fill) throw new Error(`no colour for ${ch}`);
        rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${fill}"/>`;
      }
      x = end;
    }
  });
  return rects;
}

for (const file of readdirSync(out)) {
  if (file.endsWith(".svg") && !(file.slice(0, -4) in PETS)) unlinkSync(new URL(file, out));
}
Object.entries(PETS).forEach(([name, pet], i) => {
  for (const grid of pet.frames) {
    if (grid.length !== SIZE || grid.some((row) => row.length !== SIZE)) {
      throw new Error(`${name} is not ${SIZE}×${SIZE}: ${grid.map((r) => r.length).join(",")}`);
    }
  }
  const n = SIZE + 2;
  const delay = (-0.17 * i).toFixed(2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${n}" height="${n}" shape-rendering="crispEdges">
<style>.b{visibility:hidden}@media (prefers-reduced-motion:no-preference){.a{animation:s .9s steps(1) infinite ${delay}s}.b{animation:s .9s steps(1) infinite ${(delay - 0.45).toFixed(2)}s}}@keyframes s{0%{visibility:visible}50%{visibility:hidden}}</style>
<g class="a">${frame(pet, pet.frames[0])}</g><g class="b">${frame(pet, pet.frames[1])}</g>
</svg>
`;
  writeFileSync(new URL(`${name}.svg`, out), svg);
});
console.log(`wrote ${Object.keys(PETS).length} pets`);
