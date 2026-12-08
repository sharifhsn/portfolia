// Writes one SVG per pet to static/img/pets/. Both frames live in the file and
// a CSS animation inside the SVG swaps them, so the page needs no script to
// animate pets. Readers who prefer reduced motion see the first frame only.
//
//   node scripts/render-pets.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { PETS } from "./pets.mjs";

const out = new URL("../static/img/pets/", import.meta.url);
mkdirSync(out, { recursive: true });

// Merge horizontal runs of one colour into a single rect to keep files small.
function frame(pet, grid) {
  let rects = "";
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== ".") {
        const fill = pet.pal[ch];
        if (!fill) throw new Error(`no colour for ${ch}`);
        rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${fill}"/>`;
      }
      x = end;
    }
  });
  return rects;
}

Object.entries(PETS).forEach(([name, pet], i) => {
  for (const grid of pet.frames) {
    if (grid.length !== 16 || grid.some((row) => row.length !== 16)) throw new Error(`${name} is not 16×16`);
  }
  // Stagger each pet so the cast does not move in lockstep.
  const delay = (-0.17 * i).toFixed(2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges">
<style>.b{visibility:hidden}@media (prefers-reduced-motion:no-preference){.a{animation:s 1.8s steps(1) infinite ${delay}s}.b{animation:s 1.8s steps(1) infinite ${(delay - 0.9).toFixed(2)}s}}@keyframes s{0%{visibility:visible}50%{visibility:hidden}}</style>
<g class="a">${frame(pet, pet.frames[0])}</g><g class="b">${frame(pet, pet.frames[1])}</g>
</svg>
`;
  writeFileSync(new URL(`${name}.svg`, out), svg);
});
console.log(`wrote ${Object.keys(PETS).length} pets`);
