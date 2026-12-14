// File browser + viewer for the assets and animations pages.
// Folders are real folders (assets/props/...), each file opens straight into the viewer, and the back button works
// because every screen is a #/path link. Self-contained on purpose (no imports), so cache busting stays simple.
const I = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  folder: I('<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  model: I('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12 4.3 7.7M12 12l7.7-4.3M12 12v9"/>'),
  image: I('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'),
  audio: I('<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4"/>'),
  file: I('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'),
  back: I('<path d="m15 5-7 7 7 7"/>'),
  prev: I('<path d="m15 5-7 7 7 7"/>'),
  next: I('<path d="m9 5 7 7-7 7"/>'),
  chev: I('<path d="m9 6 6 6-6 6"/>'),
  down: I('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  play: I('<path d="M8 5v14l11-7z" fill="currentColor"/>'),
  pause: I('<path d="M8 5v14M16 5v14" stroke-width="3"/>'),
  open: I('<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'),
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtSize = (b) => (b > 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB");
const href = (path) => "#/" + path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function mountBrowser(root, { assets, mode = "assets", loadViewer, base = "../" }) {
  const anim = mode === "animations";
  const title = anim ? "Animations" : "Assets";
  const pool = assets.map((a) => ({ ...a, path: a.path || a.file.replace(/^files\//, ""), clips: a.clips || [] }))
    .filter((a) => !anim || a.clips.length)
    .sort((x, y) => x.path.localeCompare(y.path, undefined, { numeric: true }));
  const kinds = [...new Set(pool.map((a) => a.kind))];
  const allTags = [...new Set(pool.flatMap((a) => a.tags))].sort();
  const st = { q: "", kind: "", tags: new Set(), wire: false, grid: true, bounds: false, quad: false, ortho: false, loop: true, speed: 1 };
  let local = null, viewer = null, cur = null, token = 0, paused = false, idx = 0, scrubbing = false, listScroll = 0;

  root.classList.add("fb");
  root.innerHTML = `
  <section class="fb-list" aria-label="${title}">
    <header class="fb-head">
      <div class="fb-titlebar"><h1>${title}</h1>${anim ? `<label class="btn fb-open">${ICON.open}<span>Open file</span><input type="file" accept=".glb,.gltf" hidden></label>` : ""}</div>
      <input type="search" class="fb-q" placeholder="Search ${title.toLowerCase()}" aria-label="Search ${title.toLowerCase()}" enterkeyhint="search">
      <div class="fb-chips" role="group" aria-label="Filters"></div>
      <nav class="fb-crumbs" aria-label="Folder"></nav>
    </header>
    <div class="fb-rows"></div>
    <div class="fb-count muted"></div>
  </section>
  <section class="fb-file" aria-label="Viewer">
    <div class="fb-bar">
      <a class="fb-ibtn fb-back" aria-label="Back to list">${ICON.back}</a>
      <div class="fb-name"><b></b><small></small></div>
      <a class="fb-ibtn fb-prev" aria-label="Previous file">${ICON.prev}</a>
      <a class="fb-ibtn fb-next" aria-label="Next file">${ICON.next}</a>
      <a class="fb-ibtn fb-dl" aria-label="Download" download>${ICON.down}</a>
    </div>
    <div class="fb-stage"><div class="view"></div><div class="fb-load" hidden><i></i></div>
      <div class="fb-empty"><div>${ICON.folder}</div><p>Pick a file from the list to view it here.</p></div></div>
    <div class="fb-tools">
      <div class="fb-play" hidden>
        <div class="fb-clips" role="group" aria-label="Animation clips"></div>
        <div class="fb-scrub"><button class="fb-pp fb-ibtn-lg" aria-label="Pause"></button><input type="range" min="0" max="1" step="0.001" value="0" aria-label="Animation time"><span class="fb-time"></span></div>
      </div>
      <div class="fb-opts" role="group" aria-label="View options" hidden>
        <label class="toggle"><input type="checkbox" data-o="grid" checked><span>Grid</span></label>
        <label class="toggle"><input type="checkbox" data-o="wire"><span>Wireframe</span></label>
        <label class="toggle"><input type="checkbox" data-o="bounds"><span>Bounds</span></label>
        <label class="toggle"><input type="checkbox" data-o="quad"><span>Quad view</span></label>
        <label class="toggle fb-ortho" hidden><input type="checkbox" data-o="ortho"><span>Ortho</span></label>
        <label class="toggle fb-loop" hidden><input type="checkbox" data-o="loop" checked><span>Loop</span></label>
        <label class="field fb-speed" hidden><span class="sr">Speed</span><select aria-label="Playback speed"><option value="0.1">0.1x</option><option value="0.25">0.25x</option><option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="1.5">1.5x</option><option value="2">2x</option></select></label>
      </div>
      <details class="fb-info"><summary>Details</summary><div class="fb-detail"></div></details>
    </div>
  </section>`;
  const $ = (s) => root.querySelector(s);
  const rowsEl = $(".fb-rows"), crumbs = $(".fb-crumbs"), chips = $(".fb-chips"), qEl = $(".fb-q");
  const viewEl = $(".view"), loadEl = $(".fb-load"), loadI = loadEl.firstElementChild, emptyEl = $(".fb-empty");
  const clipsEl = $(".fb-clips"), playEl = $(".fb-play"), pp = $(".fb-pp"), scrub = $(".fb-scrub input"), timeEl = $(".fb-time");
  const optsEl = $(".fb-opts");

  // ---- the list ----
  const flat = () => st.q || st.kind || st.tags.size;
  function matches(a) {
    const q = st.q.toLowerCase();
    return (!st.kind || a.kind === st.kind) && [...st.tags].every((t) => a.tags.includes(t))
      && (!q || (a.name + " " + a.description + " " + a.tags.join(" ") + " " + a.path).toLowerCase().includes(q));
  }
  function row(h, icon, name, sub, extra = "", on = false) {
    return `<a class="fb-row${on ? " on" : ""}" href="${h}" ${on ? 'aria-current="true"' : ""}><span class="fb-ico">${icon}</span><span class="fb-txt"><b>${esc(name)}</b><small>${sub}</small></span>${extra}</a>`;
  }
  function renderList(dir, file) {
    // chips: kind + tags, scrolling in one line
    const chipHTML = [];
    if (kinds.length > 1) for (const k of kinds) chipHTML.push(`<button class="chip${st.kind === k ? " on" : ""}" data-k="${k}">${k[0].toUpperCase() + k.slice(1)}s</button>`);
    for (const t of allTags) chipHTML.push(`<button class="chip${st.tags.has(t) ? " on" : ""}" data-t="${esc(t)}">${esc(t)}</button>`);
    if (flat()) chipHTML.unshift('<button class="chip clear" data-clear>Clear</button>');
    chips.innerHTML = chipHTML.join(""); chips.hidden = !chipHTML.length;

    // breadcrumbs
    const parts = dir ? dir.split("/") : [];
    crumbs.hidden = !!flat();
    crumbs.innerHTML = [`<a href="#/" ${parts.length ? "" : 'aria-current="page"'}>${title.toLowerCase()}</a>`]
      .concat(parts.map((p, i) => `<span aria-hidden="true">/</span><a href="${href(parts.slice(0, i + 1).join("/") + "/")}" ${i === parts.length - 1 ? 'aria-current="page"' : ""}>${esc(p)}</a>`)).join("");

    let html = "", n = 0;
    if (flat()) {
      const hits = pool.filter(matches); n = hits.length;
      html = hits.map((a) => row(href(a.path), ICON[a.kind] || ICON.file, a.name, `${esc(a.path)}${a.clips.length ? " &middot; " + plural(a.clips.length, "clip") : ""}`, "", a.path === file)).join("");
      if (!hits.length) html = '<div class="empty">Nothing matches. Try fewer filters.</div>';
    } else {
      const prefix = dir ? dir + "/" : "", folders = new Map(), files = [];
      for (const a of pool) {
        if (!a.path.startsWith(prefix)) continue;
        const rest = a.path.slice(prefix.length), i = rest.indexOf("/");
        if (i < 0) files.push(a); else folders.set(rest.slice(0, i), (folders.get(rest.slice(0, i)) || 0) + 1);
      }
      n = files.length;
      html += [...folders].map(([f, c]) => row(href(prefix + f + "/"), ICON.folder, f, plural(c, "item"), `<span class="fb-chev">${ICON.chev}</span>`)).join("");
      html += files.map((a) => row(href(a.path), ICON[a.kind] || ICON.file, a.name,
        `${a.ext.toUpperCase()} &middot; ${fmtSize(a.size)}${a.clips.length ? " &middot; " + plural(a.clips.length, "clip") : ""}`, "", a.path === file)).join("");
      if (!html) html = `<div class="empty">${anim ? "No animated models yet. Add a .glb with animations under assets/." : "This folder is empty."}</div>`;
    }
    rowsEl.innerHTML = html;
    $(".fb-count").textContent = flat() ? plural(n, "result") : `${plural(pool.length, "file")} in ${title.toLowerCase()}`;
  }
  chips.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("clear" in b.dataset) { st.q = ""; qEl.value = ""; st.kind = ""; st.tags.clear(); }
    else if (b.dataset.k) st.kind = st.kind === b.dataset.k ? "" : b.dataset.k;
    else if (b.dataset.t) st.tags.has(b.dataset.t) ? st.tags.delete(b.dataset.t) : st.tags.add(b.dataset.t);
    route();
  };
  qEl.oninput = () => { st.q = qEl.value.trim(); renderList(curDir, cur?.path); };
  qEl.onkeydown = (e) => { if (e.key === "Enter") qEl.blur(); };

  // ---- routing: #/folder/ shows a folder, #/folder/file.glb opens a file ----
  let curDir = "";
  function route() {
    const h = location.hash;
    if (h === "#/local" && local) return showFile(local);
    let p = ""; try { p = decodeURIComponent(h.replace(/^#\/?/, "")); } catch {}
    const a = pool.find((x) => x.path === p);
    if (a) { curDir = a.path.includes("/") ? a.path.slice(0, a.path.lastIndexOf("/")) : ""; return showFile(a); }
    p = p.replace(/\/+$/, "");
    curDir = pool.some((x) => x.path.startsWith(p + "/")) ? p : "";
    showList();
  }
  function setScreen(s) {
    root.dataset.screen = s;
    document.body.classList.toggle("immersive", s === "file");
  }
  function showList() {
    const wasFile = root.dataset.screen === "file";
    setScreen("list"); cur = null; token++; stopLoop();
    renderList(curDir, null);
    if (wasFile) { $(".fb-file").classList.remove("open"); rowsEl.parentElement.scrollTop = listScroll; }
    else rowsEl.parentElement.scrollTop = 0;
    emptyEl.hidden = false;
    $(".fb-bar").classList.add("idle");
    clearMedia(); if (viewer) viewer.renderer.domElement.hidden = true;
    loadEl.hidden = true; playEl.hidden = true; optsEl.hidden = true; $(".fb-info").hidden = true;
    document.title = title + " - super-engine";
  }
  rowsEl.parentElement.addEventListener("scroll", (e) => { if (root.dataset.screen === "list") listScroll = e.target.scrollTop; }, { passive: true });

  // ---- the file view ----
  function clearMedia() { viewEl.querySelectorAll("img,audio,.fb-note").forEach((n) => n.remove()); }
  function setBar(a) {
    const bar = $(".fb-bar"); bar.classList.remove("idle");
    bar.querySelector("b").textContent = a.name;
    bar.querySelector("small").textContent = a.local ? "From your device" : a.path.includes("/") ? a.path.slice(0, a.path.lastIndexOf("/")) : title.toLowerCase();
    const dir = a.local ? "" : a.path.includes("/") ? a.path.slice(0, a.path.lastIndexOf("/")) : "";
    $(".fb-back").href = href(dir ? dir + "/" : "");
    const sibs = a.local ? [] : flat() ? pool.filter(matches) : pool.filter((x) => (x.path.includes("/") ? x.path.slice(0, x.path.lastIndexOf("/")) : "") === dir);
    const i = sibs.findIndex((x) => x.path === a.path);
    for (const [cls, j] of [[".fb-prev", i - 1], [".fb-next", i + 1]]) {
      const el = $(cls), t = sibs[j];
      el.hidden = !t; if (t) el.href = href(t.path);
    }
    const dl = $(".fb-dl"); dl.href = a.local ? a.url : base + a.file; dl.setAttribute("download", a.local ? a.name : a.path.split("/").pop());
  }
  async function showFile(a) {
    const same = cur && cur.path === a.path;
    cur = a; setScreen("file");
    if (!same) { listScroll = rowsEl.parentElement.scrollTop || listScroll; }
    renderList(curDir, a.path); // keeps the row highlighted on wide screens
    setBar(a); emptyEl.hidden = true; $(".fb-info").hidden = false;
    document.title = a.name + " - " + title + " - super-engine";
    if (same) return;
    const tok = ++token; stopLoop(); clearMedia();
    playEl.hidden = true; clipsEl.innerHTML = "";
    const url = a.local ? a.url : base + a.file;
    $(".fb-detail").innerHTML = detailHTML(a);
    if (a.kind === "model") {
      optsEl.hidden = false; setOptVisibility(false);
      loadEl.hidden = false; loadI.style.width = "8%"; loadEl.classList.add("indet");
      try {
        viewer ??= await (loadViewer().then((m) => m.createViewer(viewEl)));
        if (tok !== token) return;
        viewer.renderer.domElement.hidden = false;
        await viewer.load(url, (f) => { if (tok === token) { loadEl.classList.remove("indet"); loadI.style.width = Math.max(8, f * 100) + "%"; } });
        if (tok !== token) return;
      } catch (err) {
        if (tok !== token) return;
        loadEl.hidden = true; note("Could not open this model: " + err.message); return;
      }
      loadEl.hidden = true;
      applyOpts();
      const s = viewer.stats;
      $(".fb-detail").innerHTML = detailHTML(a, s);
      setOptVisibility(!!viewer.clips.length);
      if (viewer.clips.length) { buildClips(); play(0); playEl.hidden = false; startLoop(); }
    } else {
      optsEl.hidden = true; if (viewer) viewer.renderer.domElement.hidden = true;
      if (a.kind === "image") viewEl.insertAdjacentHTML("beforeend", `<img src="${esc(url)}" alt="${esc(a.name)}">`);
      else if (a.kind === "audio") viewEl.insertAdjacentHTML("beforeend", `<audio controls src="${esc(url)}"></audio>`);
      else note("No preview for ." + a.ext + " files. Use download.");
    }
  }
  function note(t) { viewEl.insertAdjacentHTML("beforeend", `<p class="fb-note">${esc(t)}</p>`); }
  function detailHTML(a, s) {
    const rows = [["File", a.local ? a.name : "assets/" + a.path], ["Size", fmtSize(a.size || 0)]];
    if (s) rows.push(["Geometry", `${s.triangles.toLocaleString()} triangles, ${s.vertices.toLocaleString()} vertices`], ["Surface", `${plural(s.materials, "material")}, ${plural(s.textures, "texture")}`], ["Dimensions", s.size.join(" x ") + " m"]);
    return (a.description ? `<p>${esc(a.description)}</p>` : "") + `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`
      + (a.tags && a.tags.length ? `<div>${a.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : "");
  }

  // ---- view options and playback ----
  function setOptVisibility(hasClips) {
    $(".fb-loop").hidden = $(".fb-speed").hidden = !hasClips;
    $(".fb-ortho").hidden = !st.quad;
  }
  function applyOpts() {
    viewer.setWireframe(st.wire); viewer.setGrid(st.grid); viewer.setBounds(st.bounds); viewer.setQuad(st.quad); viewer.setQuadOrtho(st.ortho);
  }
  optsEl.addEventListener("change", (e) => {
    const o = e.target.dataset.o; if (o) st[o] = e.target.checked; else if (e.target.tagName === "SELECT") st.speed = +e.target.value;
    if (!viewer) return;
    applyOpts(); viewer.setSpeed(st.speed);
    if (o === "quad") $(".fb-ortho").hidden = !st.quad;
    if (o === "loop" && viewer.clips.length) play(idx);
  });
  function buildClips() {
    clipsEl.innerHTML = viewer.clips.map((c, i) => `<button class="chip" data-i="${i}">${esc(c.name || "clip " + i)}<small>${c.duration.toFixed(1)}s</small></button>`).join("");
    clipsEl.hidden = viewer.clips.length < 2 && !anim;
  }
  clipsEl.onclick = (e) => { const b = e.target.closest("button"); if (b) play(+b.dataset.i); };
  function play(i) {
    idx = i; viewer.play(i, { loop: st.loop }); viewer.setSpeed(st.speed); setPaused(false);
    [...clipsEl.children].forEach((c, k) => c.classList.toggle("on", k === i));
    scrub.max = viewer.clips[i].duration || 1;
  }
  function setPaused(p) { paused = p; viewer?.setPaused(p); pp.innerHTML = p ? ICON.play : ICON.pause; pp.setAttribute("aria-label", p ? "Play" : "Pause"); }
  pp.onclick = () => viewer && setPaused(!paused);
  scrub.oninput = () => { scrubbing = true; setPaused(true); viewer.setTime(+scrub.value); };
  scrub.onchange = () => { scrubbing = false; };
  let timer = 0;
  function startLoop() { stopLoop(); timer = setInterval(() => { const a = viewer?.action(); if (!a || scrubbing) return; const d = a.getClip().duration || 1, t = a.time % d; scrub.value = t; timeEl.textContent = t.toFixed(2) + " / " + d.toFixed(2) + " s"; }, 60); }
  function stopLoop() { clearInterval(timer); }

  // ---- misc ----
  const opener = $(".fb-open input");
  if (opener) opener.onchange = async () => {
    const f = opener.files[0]; if (!f) return;
    local = { local: true, name: f.name, path: "local/" + f.name, kind: "model", ext: f.name.split(".").pop(), size: f.size, tags: [], description: "", clips: [], url: URL.createObjectURL(f) };
    if (location.hash === "#/local") { cur = null; route(); } else location.hash = "#/local";
  };
  document.addEventListener("keydown", (e) => {
    if (root.dataset.screen !== "file" || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.key === "ArrowRight" && !$(".fb-next").hidden) location.hash = $(".fb-next").getAttribute("href");
    if (e.key === "ArrowLeft" && !$(".fb-prev").hidden) location.hash = $(".fb-prev").getAttribute("href");
  });
  addEventListener("hashchange", route);
  // Get the 3D code ready while the person is still looking at the list, so opening a model starts at once.
  const warm = () => loadViewer().catch(() => {});
  (window.requestIdleCallback || setTimeout)(warm);
  rowsEl.addEventListener("pointerdown", warm, { once: true });
  route();
}
