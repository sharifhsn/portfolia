// Public samples contain only fixture data. The inspector is the same one used by the site pet.
const ridge = `<svg aria-hidden="true" class="vista" viewBox="0 0 1000 620" preserveAspectRatio="xMidYMax slice">
  <rect width="1000" height="620" fill="#a7dbfd"/>
  <circle cx="444" cy="282" r="82" fill="#fff38a"/>
  <g fill="#e6f8ff">
    <path d="M0 241l110-3 22-10 31 1 36-8 71 13 90 5-155 5zM248 302l75-9 18-8 42 5 32 9 40 4zM476 175l80-10 31-18 53 15 85 5z"/>
  </g>
  <path fill="#608fcf" d="M0 297l84-12 42 24 62-3 42 28 38-10 53 18 32-14 21 5 82-59 17 5 34-34 23 4 80-96 105 128 137 33 148-19v325H0z"/>
  <path fill="#eef9ff" d="M349 337l107-63 17 5 34-34 23 4 80-96 66 84-49-34-14 5-8-33-32 69-6-10-49 59 12-28-27-6-24 32-22-7z"/>
  <path fill="#3768b7" d="M610 154l-7 86-18 24-5 43-46 53-51 18-68 45 419-30zM0 241l78 46 68 9 45 41 28 2 49 34 81 24 23 21L0 489z"/>
  <path fill="#184b98" d="M0 293l105 48 41 4 96 49 173 34 210 11 375-85v266H0z"/>
  <path fill="#8dd9ec" d="M0 433l425-9 575 17v179H0z"/>
  <path fill="#d7f7ff" d="M88 445l301-9-24 7 136 2-249 5zm85 33 112-9 188 8-126-2-63 8zm92 39 183-12 51 6-102 7z"/>
  <path fill="#0c3878" d="M1000 244L823 333l-129 19-187 99-105 12 188 10 410-13z"/>
  <path fill="#105874" d="M0 376l185 60 62 17 88 13-169 7L0 510z"/>
  <path fill="#083356" d="M0 439q149 57 215 57t262 83l156-44 367-59v144H0z"/>
  <defs><path id="fir" d="M0 0l-5 32 2-2-7 20 5-3-11 26 8-4-14 32 9-5-12 25 21-4v20h8v-20l20 3-9-23 7 4-14-32 7 4-11-28 7 6-9-23 3 4z"/></defs>
  <g fill="#083356">
    ${[[-4,266,2],[67,356,1.45],[110,388,1],[139,353,1.32],[184,399,.88],[222,451,.51],[270,427,.8],[309,469,.54],[332,457,.73],[394,514,.43],[451,527,.5],[530,493,.73],[579,459,1],[618,408,1.3],[646,419,1.4],[700,389,1.6],[942,245,2.5],[995,147,3.2]].map(([x,y,s])=>'<use href="#fir" transform="translate('+x+' '+y+') scale('+s+')"/>').join('')}
  </g>
  <path fill="#052844" d="M0 494l108 33 200 20 93 62 137-8 162-72 300-17v108H0z"/>
  <path fill="#ffdf79" d="M451 620q-90-57-199-62t-68-31q-15 14 38 18 165 4 313 75z"/>
</svg>`

const contacts = [
  ['Mara Chen','Tandem','Designer','Mon'],['Kit Shah','Northline','Founder','Tue'],
  ['Ines Costa','Juniper','Engineer','Wed'],['Jo Ellis','Forma','Editor','Thu'],
  ['Ray Park','Signal','Producer','Fri'],['Luis Silva','Mesa','Designer','Sat'],
  ['Noor Khan','Grain','Partner','Sun'],['Ava Reed','Index','Director','Mon']
]

const scenes = {
  trail: `<div class="guide">${ridge}<div class="cover">
    <h1 id="target">North Pass</h1><p>8.4 mi &nbsp; / &nbsp; 2,140 ft ascent</p>
    </div></div>`,
  contacts: `<div class="sheet"><h1>People</h1>
    <table><thead><tr><th>Name</th><th id="target">Company</th><th>Role</th><th>Last contact</th></tr></thead>
    <tbody>${contacts.map(([name,company,role,last],i)=>`<tr><td><span style="background:${['#bfe4d1','#e2d8ff','#ffcbbd','#cee4ff'][i%4]}">${name.split(' ').map(n=>n[0]).join('')}</span>${name}</td><td>${company}</td><td>${role}</td><td>${last}</td></tr>`).join('')}</tbody></table></div>`,
  docs: `<article><h1>Quickstart</h1><h2>Install</h2><pre>npm i -D vite</pre>
    <h2>Start the server</h2><pre id="target">npx vite start</pre>
    <h2>Build</h2><pre>npx vite build</pre></article>`
}

export function examplePage(path) {
  const key = /^\/demo\/(trail|contacts|docs)$/.exec(path)?.[1]
  if (!key) return null
  return `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>${{trail:'Trail guide',contacts:'Contacts',docs:'Docs'}[key]} · Feedback</title>
<style>
*{box-sizing:border-box}body{margin:0;font:16px system-ui;color:#18202a}button,a{font:inherit;color:inherit;cursor:pointer}
nav{background:#fff;display:flex;gap:20px;align-items:center;height:52px;padding:0 22px;border-bottom:1px solid #0002;font-size:14px;color:#161819}
nav a{text-decoration:none;font-weight:600;margin-right:auto}
nav button{border:0;background:none;padding:8px 0}nav button:hover,nav a:hover{text-decoration:underline}
main{min-height:calc(100svh - 52px);position:relative;overflow:hidden}
.guide{color:#052844;background:#a7dbfd;min-height:inherit;position:relative}
.vista{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.cover{position:relative;padding:clamp(30px,7vh,95px) 0 0 6vw}
.cover h1{font:700 clamp(42px,7.4vw,140px)/1.05 Arial,sans-serif;letter-spacing:-.07em;width:fit-content;margin:0}
.cover p{font-size:clamp(15px,2.2vw,24px);margin:.65em 0;font-weight:500}
.sheet{padding:4vw 5vw}
h1{font-size:38px;letter-spacing:-.045em;margin:0 0 28px}
table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:left}
td,th{border-bottom:1px solid #dce1e6;padding:14px;font-size:17px}
th{background:#f4f6f9;color:#46505e;font-weight:550}td span{display:inline-grid;place-items:center;width:34px;height:34px;font-size:13px;margin-right:12px;border-radius:50%}
.docs{background:#131720;color:#fafafa}
article{padding:5vh 6vw}article h2{font-size:18px;font-weight:500;margin:28px 0 12px}
pre{font:18px/1.4 monospace;color:#a0eabe;background:#232b39;border-radius:6px;padding:16px 20px;margin:0;width:min(380px,86vw);white-space:pre-wrap}
nav button:disabled{cursor:default;text-decoration:none;color:#566272}[data-edit]{overflow-wrap:anywhere}.picking [data-edit]{cursor:crosshair}.picking [data-edit]:is(:focus-visible,:hover){outline:2px solid #087bff;outline-offset:2px}
dialog{width:min(368px,94%);color:#fff;border:1px solid #ffffff25;padding:22px;background:#2b2b2c;border-radius:19px;box-shadow:0 12px 46px #0003}
dialog::backdrop{background:#12141924}
dialog h2{overflow-wrap:anywhere;margin:0;font-size:20px}dialog p{white-space:pre-wrap;overflow-wrap:anywhere}
dialog small{display:block;color:#cdcdd2;margin:18px 0}
dialog button{background:#444448;border:0;border-radius:30px;padding:9px 17px}
dialog button:last-child{float:right;background:white;color:#232329}
del,ins{display:block;white-space:pre-wrap;overflow-wrap:anywhere;padding:7px;font:15px/1.4 monospace}
del{background:#502b30;color:#ffc5c8}ins{background:#184431;color:#a1fbc8;text-decoration:none}
@media(min-width:800px){dialog{margin:auto 5vw auto auto}}
@media(max-width:650px){.sheet{padding:30px 12px}td,th{padding:10px 6px;font-size:14px}tr>:nth-child(n+3){display:none}.cover{padding-top:30px}.cover h1{font-size:min(11vw,60px)}.vista{height:76%;top:auto}nav{gap:14px;padding:0 12px}}
</style>
<body class="${key}">
<nav><a href="/#${key}">← Feedback</a><button id="pick">Reselect</button><button id="reset">Reset</button></nav>
<main>${scenes[key]}</main>
<dialog aria-labelledby="title"><h2 id="title">Review</h2><p id="comment"></p><div id="diff"></div><small>Local preview only</small><button id="back">Edit</button><button id="done">Done</button></dialog>
<script src="https://sharifhsn.dev/static/site-pet/inspector.js"></script>
<script>
const el = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const note = document.createElement('textarea')
const pick = el('pick')
const sample = document.body.className
const target = el('target')
let selected
function choose() {
  inspector.clear()
  note.value = ''
  pick.textContent = 'Select text'
  pick.disabled = true
  document.body.classList.add('picking')
  target.focus({preventScroll:true})
}
function review(changes) {
  el('back').hidden=false
  el('title').textContent = changes.length ? 'Review' : selected.textContent.trim().slice(0, 60)
  el('comment').textContent = note.value || (changes.length ? '' : 'No changes')
  const diff = el('diff')
  diff.replaceChildren()
  for (const {property,before,after} of changes) {
    const name = document.createElement('p')
    name.textContent = property
    const from = document.createElement('del'), to = document.createElement('ins')
    from.textContent = before
    to.textContent = after
    if (property !== 'text') diff.append(name)
    diff.append(from,to)
  }
  dialog.showModal()
}
const notes = window.createFeedbackQueue?.({
  anchor:document.querySelector('nav a'),label:'Review all',
  next(added){if(added || !inspector.active())choose()},
  finish(){if(!inspector.active())return false;inspector.finish('send');return true},
  deliver(rows){return rows},
  received(rows){
    el('title').textContent='Review'
    el('comment').textContent=rows.map((item,i)=>(i+1)+'. '+item.note+'\\n'+item.selector).join('\\n\\n')
    el('diff').replaceChildren()
    for(const [i,row] of rows.entries())for(const c of row.changes){
      const line=document.createElement('p')
      line.textContent=(i+1)+'. '+c.property+' '+c.before+' → '+c.after
      el('diff').append(line)
    }
    el('back').hidden=true
    dialog.showModal()
  }
})
const inspector = createFeedbackInspector({note,review,close:choose,
  queue:notes && ((changes,all)=>{
    const text=note.value.trim()||(changes.length?'Update '+changes.map(c=>c.property).join(', '):'')
    if(!text&&!(all&&notes.count))return 'Write a note first.'
    if(!notes.append(text?{note:text,selector:selected.textContent.trim(),changes}:null,all))return 'Queue full.'
  })
})
function openEditor(node) {
  selected = node
  pick.disabled = false
  document.body.classList.remove('picking')
  pick.textContent = 'Reselect'
  inspector.inspect(node,node.textContent.trim())
}
for (const node of document.querySelectorAll('main :is(h1,h2,p,pre,td,th)')) {
  node.dataset.edit = ''
  node.tabIndex = 0
  node.onclick = () => { if (!inspector.active()) openEditor(node) }
  node.onkeydown = e => { if (e.key==='Enter' || e.key===' ') {e.preventDefault();node.click()} }
}
pick.onclick = choose
el('reset').onclick = () => location.reload()
el('back').onclick = () => {dialog.close();inspector.show()}
dialog.oncancel = e => {e.preventDefault();el(el('back').hidden?'done':'back').click()}
el('done').onclick = () => {dialog.close();choose()}
note.value = {trail:'Use the full trail name.',contacts:'Can I sort by company?',docs:'Remove the extra argument.'}[sample]
openEditor(target)
const root = document.querySelector('feedback-inspector').shadowRoot
root.getElementById('speak').hidden = true
if (sample==='contacts') {
  root.getElementById('adjust').click()
  root.getElementById('description').blur()
} else {
  const value = sample==='docs' ? 'npx vite' : 'North Pass Trail'
  if (target.isContentEditable) {
    target.textContent = value
    target.dispatchEvent(new Event('input'))
  } else {
    // Older cached inspectors still expect their own field.
    const field = root.getElementById('edit-text')
    if (field) {
      field.value = value
      field.dispatchEvent(new Event('input'))
    }
  }
  if (sample==='docs') root.getElementById('reviewEdits').click()
}
</script></body></html>`
}
