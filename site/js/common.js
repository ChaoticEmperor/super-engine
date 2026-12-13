// Shared helpers: top navigation and small utilities. Each page sets <body data-root="../">.
export const ROOT = document.body.dataset.root || "";
const LINKS = [["", "Home"], ["assets/", "Assets"], ["animations/", "Animations"], ["experiments/", "Experiments"],
  ["progress/", "Progress"], ["docs/", "Bible & Plan"], ["game/", "Play game"]];
const inPreview = location.pathname.includes("/preview/");
const rel = location.pathname.slice(new URL(ROOT, location.href).pathname.length).replace(/index\.html$/, "");
const nav = document.createElement("nav");
nav.className = "top";
nav.innerHTML = '<a class="brand" href="' + ROOT + '"><svg class="logo" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 15 3 3" stroke="#6bb04f" stroke-width="2.2" stroke-linecap="round"/><path d="M3 15 15 15" stroke="#e0483f" stroke-width="2.2" stroke-linecap="round"/><path d="M3 15 10.5 9" stroke="#3d82e0" stroke-width="2.2" stroke-linecap="round"/></svg>' + 'super-engine' + (inPreview ? " (preview)" : "") + '</a>' + LINKS.filter(([p]) => !(inPreview && p === "game/")).map(([p, t]) => {
  const on = p ? rel.startsWith(p) : rel === "";
  return `<a href="${ROOT}${p}" class="${on ? "on" : ""}">${t}</a>`;
}).join("");
document.body.prepend(nav);
export async function getJSON(path) {
  const r = await fetch(ROOT + path, { cache: "no-cache" });
  if (!r.ok) throw new Error(path + ": " + r.status);
  return r.json();
}
// Loading state: a spinner and a message, with an optional live percentage (set by setProgress).
export const loadingHTML = (text) => `<div class="loader" role="status" aria-live="polite"><div class="spin" aria-hidden="true"></div><span>${text}<b class="pct"></b></span></div>`;
export const setProgress = (root, f) => { const el = root.querySelector(".pct"); if (el) el.textContent = f > 0 && f < 1 ? " " + Math.round(f * 100) + "%" : ""; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const fmtSize = (b) => (b > 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB");

// Build stamp, bottom-right: tells you which build you are looking at. Tap it for commit and time.
(async () => {
  try {
    const b = await getJSON("data/build.json");
    const el = document.createElement("div");
    el.id = "buildstamp";
    // b.built is "YYYY-MM-DD HH:MM UTC"; show it in the viewer's own time zone.
    const t = new Date(b.built.replace(" UTC", "Z").replace(" ", "T"));
    const local = isNaN(t) ? b.built : t.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
    el.textContent = b.label;
    el.title = `${b.label} - commit ${b.sha} - built ${local}`;
    let open = false;
    el.onclick = () => { open = !open; el.textContent = open ? `${b.label} \u00b7 ${b.sha} \u00b7 ${local}` : b.label; };
    document.body.appendChild(el);
  } catch {}
})();
