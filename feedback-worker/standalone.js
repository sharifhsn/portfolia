// For pages that cannot embed the shared widget. Never read the source page,
// referrer, URL parameters, browser storage or board contents.
const pages = new Map([
  ["/for/passkey", ["passkey", "Tessera"]],
  ["/for/scratch", ["scratch", "Scratchpad"]],
  ["/for/oai-app", ["oai-app", "A Note to OpenAI"]],
]);

export function standalone(path) {
  if (!pages.has(path)) return null;
  const [site, name] = pages.get(path);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${name} feedback</title>
<style>
body{background:#101418;color:#edf1f4;font:17px/1.5 system-ui;margin:12vh auto;padding:0 6%;max-width:32rem}
h1{font-size:1.7rem;letter-spacing:-.03em}
textarea,button{display:block;font:inherit;border:1px solid #79818a;border-radius:6px;padding:.6em .85em}
textarea{box-sizing:border-box;width:100%;background:#1c2228;color:inherit;margin-top:.5em}
button{display:inline-block;margin-right:.6em;background:#9be564;color:#101418;font-weight:600;cursor:pointer}
#more{background:transparent;color:inherit}p{font-size:.92rem;color:#ccd2d6}
</style></head><body><main>
<h1>${name} feedback</h1>
<form><label>What went wrong?<textarea maxlength="40000" rows="6"></textarea></label><div id="notes"></div>
<p>Feedback creates a public GitHub issue. Leave out personal information and secrets.</p>
<button id="more" type="button" disabled>Queue</button><button id="submit" disabled>Send feedback</button></form><p role="status"></p></main>
<script>
const form=document.querySelector('form'),submit=document.querySelector('#submit'),statusLine=document.querySelector('[role=status]');
const more=document.querySelector('#more');
let id=crypto.randomUUID();
function fields(){return Array.from(form.querySelectorAll('textarea'))}
function queue(){
  const prev=fields().at(-1);
  if(!prev.value.trim()){prev.focus();return}
  prev.rows=2;
  const next=document.createElement('textarea');
  next.maxLength=2000;
  next.rows=3;
  next.setAttribute('aria-label','Note '+(fields().length+1));
  document.querySelector('#notes').append(next);
  next.focus();
  submit.textContent='Send all';
}
more.disabled=submit.disabled=false;
more.onclick=queue;
form.oninput=()=>{id=crypto.randomUUID()};
form.onkeydown=e=>{
  if(e.target.localName!=='textarea'||e.key!=='Enter'||e.isComposing||e.keyCode===229||e.shiftKey||e.altKey)return;
  e.preventDefault();
  if(!e.repeat)(e.metaKey||e.ctrlKey)?form.requestSubmit():queue();
};
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  const url='https://${site}.sharifhsn.dev/';
  const notes=[];
  for(const el of fields()){
    let text=el.value.trim();
    while(text){
      let n=2000;
      if(text.length>n && /[\\uD800-\\uDBFF]/.test(text[n-1]))n--;
      const request=text.slice(0,n).trim();
      if(request)notes.push({request,url});
      text=text.slice(n);
    }
  }
  if(!notes.length)return fields()[0].focus();
  if(notes.length>40){statusLine.textContent='Shorten or remove a note.';return}
  const payload={site:'${site}',url,comment:notes[0].request};
  if(notes.length>1)Object.assign(payload,{v:1,notes,batchId:id});
  more.disabled=submit.disabled=true;
  for(const el of fields())el.readOnly=true;
  statusLine.textContent='Sending…';
  try{
    const res=await fetch('/issues',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify(payload)});
    if(!res.ok)throw Error();
    const result=await res.json();
    form.hidden=true;
    statusLine.textContent=result.queued?'Feedback queued.':'Feedback sent.';
  }catch{
    more.disabled=submit.disabled=false;
    for(const el of fields())el.readOnly=false;
    statusLine.textContent='Could not send feedback. Try again later.';
  }
});
</script></body></html>`;
}
