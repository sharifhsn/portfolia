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
button{background:#9be564;color:#101418;font-weight:600;cursor:pointer}
p{font-size:.92rem;color:#ccd2d6}
</style></head><body><main>
<h1>${name} feedback</h1>
<form><label>What went wrong?<textarea required maxlength="2000" rows="6"></textarea></label>
<p>Feedback creates a public GitHub issue. Leave out personal information and secrets.</p>
<button disabled>Send feedback</button></form><p role="status"></p></main>
<script>
const form=document.querySelector('form'),submit=form.querySelector('button'),statusLine=document.querySelector('[role=status]');
submit.disabled=false;
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const comment=form.querySelector('textarea').value.trim();
  if(!comment || submit.disabled)return;
  submit.disabled=true;
  statusLine.textContent='Sending…';
  try{
    const res=await fetch('/issues',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({site:'${site}',url:'https://${site}.sharifhsn.dev/',comment})});
    if(!res.ok)throw Error();
    const result=await res.json();
    form.hidden=true;
    statusLine.textContent=result.queued?'Feedback queued.':'Feedback sent.';
  }catch{
    submit.disabled=false;
    statusLine.textContent='Could not send feedback. Try again later.';
  }
});
</script></body></html>`;
}
