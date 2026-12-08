// Home page world map: show the hovered or focused site's details in the sign
// below the map. Everything it shows is already in the list of sites, so the
// page reads the same without this script.
const sign = document.querySelector(".world-sign");
const plots = [...document.querySelectorAll(".world-board a[data-site]")];
const entries = [...document.querySelectorAll(".subsite-list .subsite")];

if (sign && plots.length === entries.length) {
  const parts = {
    name: sign.querySelector("strong"),
    doing: sign.querySelector(".world-sign-doing"),
    summary: sign.querySelector(".world-sign-summary"),
    host: sign.querySelector(".world-sign-host"),
  };
  const show = (index) => {
    const entry = entries[index];
    parts.name.textContent = entry.querySelector("h3").textContent;
    parts.doing.textContent = entry.querySelector(".subsite-doing").textContent;
    parts.summary.textContent = entry.querySelector("p").textContent;
    parts.host.textContent = entry.querySelector(".subsite-host").textContent;
    plots.forEach((plot, i) => plot.classList.toggle("is-current", i === index));
  };
  plots.forEach((plot, index) => {
    plot.addEventListener("pointerenter", () => show(index));
    plot.addEventListener("focus", () => show(index));
  });
  show(0);
}
