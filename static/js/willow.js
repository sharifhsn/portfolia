import {prices, edges} from './willow-data.js';

const times = ['Start','T = 0.03','T = 0.10','T = 0.18'];
const colors = ['#fbebbd','#e1ba79','#a9dbad','#79d7c6'];
const round = n => n.toFixed(2);

// Time advances up the tree. Horizontal spread is the observed futures price.
// Bow each maturity slightly in depth so the ranks separate as the view turns.
function project(level, price, angle) {
  const offset = price - prices[0][0];
  const x = offset * 32;
  const z = 20 * level + offset * offset * 1.8;
  const depth = x * Math.sin(angle) + z * Math.cos(angle);
  const scale = 650 / (700 - depth * 0.45);
  return {x: 290 + (x * Math.cos(angle) - z * Math.sin(angle)) * scale,
    y: 355 - (level * 90 - depth * 0.18) * scale, depth};
}

export function scene(degrees, selected) {
  const angle = degrees * Math.PI / 180;
  const points = prices.map((row, i) => row.map(p => project(i,p,angle)));
  const branches = [];
  const buds = [];
  const [level, node] = selected;
  for (const [i, group] of edges.entries()) for (const [a,b] of group) {
    const from = points[i][a], to = points[i+1][b];
    const active = i === level && a === node || i+1 === level && b === node;
    const mid = (from.y + to.y)/2;
    branches.push({active,depth:from.depth+to.depth,svg:
      `<path d="M${round(from.x)} ${round(from.y)} C${round(from.x)} ${round(mid)},${round(to.x)} ${round(mid)},${round(to.x)} ${round(to.y)}" fill="none" stroke="${active ? colors[i+1] : '#89b4a7'}" stroke-width="${active ? 1.8 : .85}" opacity="${active ? .91 : .23}"/>`});
  }
  for (const [i,row] of points.entries()) for (const [j,p] of row.entries()) {
    const on = i === level && j === node;
    buds.push({depth:p.depth,svg:`<g data-level="${i}" data-node="${j}"><circle cx="${round(p.x)}" cy="${round(p.y)}" r="${on ? 7 : 4.1}" fill="${colors[i]}" stroke="#1b352f" stroke-width="1.3"/><circle cx="${round(p.x-1)}" cy="${round(p.y-1)}" r="1.25" fill="#fff7db"/><circle cx="${round(p.x)}" cy="${round(p.y)}" r="7" fill="transparent"><title>${times[i]} · approximately $${prices[i][j].toFixed(1)}</title></circle></g>`});
  }
  const ticks=times.map((t,i)=>`<text x="14" y="${round(project(i,prices[0][0],angle).y)}" fill="#b4c3be" font-size="13">${t}</text>`).join('');
  const ends=[0,prices[3].length-1].map(j=>{
    const tip=points[3][j];
    return `<text x="${round(tip.x)}" y="${round(tip.y-13)}" text-anchor="middle" fill="#d2e8df" font-size="16">$ ${prices[3][j].toFixed(1)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 390" role="img" aria-label="Implied Willow Tree: futures prices across three maturities" font-family="system-ui,sans-serif"><rect width="560" height="390" rx="8" fill="#0e1b1a"/>${ticks}${branches.sort((a,b)=>Number(a.active)-Number(b.active)||a.depth-b.depth).map(b=>b.svg).join('')}${buds.sort((a,b)=>a.depth-b.depth).map(b=>b.svg).join('')}${ends}</svg>`;
}
export function initWillow(el) {
  const stage=el.querySelector('.willow-stage'), angle=el.querySelector('input'), selection=el.querySelector('select');
  for(const [i,row] of prices.entries()) for(const [j,price] of row.entries()) {
    selection.add(new Option(`${times[i]} · ≈ $${price.toFixed(1)}`,`${i},${j}`));
  }
  selection.value='2,3';
  function paint(){ stage.innerHTML=scene(Number(angle.value),selection.value.split(',').map(Number)); }
  angle.addEventListener('input',paint);selection.addEventListener('change',paint);
  stage.addEventListener('click',event=>{
    const bud=event.target.closest('[data-node]');
    if(bud){ selection.value=bud.dataset.level+','+bud.dataset.node;paint(); }
  });
  paint();el.querySelector('.willow-controls').hidden=false;
}
if(typeof document!=='undefined') document.querySelectorAll('.willow-model').forEach(initWillow);
