// Shared helpers: top navigation and small utilities. Each page sets <body data-root="../">.
export const ROOT = document.body.dataset.root || "";
const inPreview = location.pathname.includes("/preview/");
const rel = location.pathname.slice(new URL(ROOT, location.href).pathname.length).replace(/index\.html$/, "");
const S = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TABS = [
  ["", "Home", S('<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>')],
  ["assets/", "Assets", S('<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>')],
  ["animations/", "Animations", S('<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.500-3.500z" fill="currentColor"/>')],
  ["progress/", "Progress", S('<path d="M5 20V10M12 20V4M19 20v-7"/>')],
];
const MORE = [["experiments/", "Experiments"], ["docs/", "Bible & Plan"], ["game/", "Play game"]].filter(([p]) => !(inPreview && p === "game/"));
const isOn = (p) => (p ? rel.startsWith(p) : rel === "");
const brand = '<a class="brand" href="' + ROOT + '"><svg class="logo" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 15 3 3" stroke="#6bb04f" stroke-width="2.2" stroke-linecap="round"/><path d="M3 15 15 15" stroke="#e0483f" stroke-width="2.2" stroke-linecap="round"/><path d="M3 15 10.5 9" stroke="#3d82e0" stroke-width="2.2" stroke-linecap="round"/></svg>super-engine' + (inPreview ? " (preview)" : "") + "</a>";
// Wide screens: links across the top. Phones: a tab bar at the bottom, in thumb reach.
const nav = document.createElement("nav");
nav.className = "top";
nav.innerHTML = brand + [...TABS, ...MORE].map(([p, t]) => `<a class="lnk ${isOn(p) ? "on" : ""}" href="${ROOT}${p}">${t}</a>`).join("") + (MORE.some(([p]) => p === "game/") ? `<a class="btn btn-primary play" href="${ROOT}game/">Play</a>` : "");
document.body.prepend(nav);
const tabs = document.createElement("nav");
tabs.className = "tabs";
tabs.setAttribute("aria-label", "Main");
const moreOn = MORE.some(([p]) => isOn(p));
tabs.innerHTML = TABS.map(([p, t, ic]) => `<a href="${ROOT}${p}" class="${isOn(p) ? "on" : ""}" ${isOn(p) ? 'aria-current="page"' : ""}>${ic}<span>${t}</span></a>`).join("")
  + `<button type="button" class="${moreOn ? "on" : ""}" aria-haspopup="true" aria-expanded="false">${S('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>')}<span>More</span></button>`
  + `<div class="sheet" hidden>${MORE.map(([p, t]) => `<a href="${ROOT}${p}" class="${isOn(p) ? "on" : ""}">${t}</a>`).join("")}</div>`;
document.body.appendChild(tabs);
{
  const btn = tabs.querySelector("button"), sheet = tabs.querySelector(".sheet");
  const set = (v) => { sheet.hidden = !v; btn.setAttribute("aria-expanded", v); };
  btn.onclick = (e) => { e.stopPropagation(); set(sheet.hidden); };
  document.addEventListener("click", () => set(false));
  addEventListener("hashchange", () => set(false));
}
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
