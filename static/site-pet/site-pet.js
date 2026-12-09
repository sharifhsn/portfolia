// Loads the shared wordmark and feedback pet (pet.js) on sharifhsn.dev and
// its subdomains:
//
//   <script src="https://sharifhsn.dev/static/site-pet/site-pet.js?v=2"
//           data-site="wedeo" data-name="Wedeo" data-pet="owl" defer></script>
//
// Cloudflare keeps scripts at its edge for hours and every subdomain pins
// this file's URL, so this file stays small and stable. It fetches pet.js
// and site-pet.css under a key that changes every 10 minutes, so a change
// to the pet reaches every site within 10 minutes of a deploy.
(() => {
  const me = document.currentScript;
  if (!me || window.__sitePetLoader) return;
  window.__sitePetLoader = true;
  const pet = document.createElement("script");
  Object.assign(pet.dataset, me.dataset);
  pet.src = new URL(`pet.js?t=${Math.floor(Date.now() / 600000)}`, me.src).href;
  document.head.append(pet);
})();
