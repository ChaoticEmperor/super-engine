// Shared helpers: top navigation and small utilities. Each page sets <body data-root="../">.
export const ROOT = document.body.dataset.root || "";
const LINKS = [["", "Home"], ["assets/", "Assets"], ["animations/", "Animations"], ["experiments/", "Experiments"],
  ["progress/", "Progress"], ["docs/", "Bible & Plan"], ["game/", "Play game"]];
const nav = document.createElement("nav");
nav.className = "top";
nav.innerHTML = '<a class="brand" href="' + ROOT + '">super-engine</a>' + LINKS.map(([p, t]) => {
  const here = location.pathname.replace(/index\.html$/, "");
  const on = p ? here.includes("/" + p) : /\/super-engine\/$|^\/$/.test(here) || here.endsWith("/build/site/");
  return `<a href="${ROOT}${p}" class="${on ? "on" : ""}">${t}</a>`;
}).join("");
document.body.prepend(nav);
export async function getJSON(path) {
  const r = await fetch(ROOT + path);
  if (!r.ok) throw new Error(path + ": " + r.status);
  return r.json();
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const fmtSize = (b) => (b > 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB");
