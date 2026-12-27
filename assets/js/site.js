/* Paccy Developer: behaviour for index.html and single.html. No libraries. */
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const canHover = matchMedia("(hover: hover)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

/* ---------- Text effects ---------- */
// Wrap every word; headings rise out of a mask, statements fill in while you scroll.
function words(el, make) {
  const parts = el.textContent.trim().split(/ +/);
  el.replaceChildren(...parts.flatMap((w, i) => i ? [" ", make(w)] : [make(w)]));
}
function rise(el) {
  el.classList.add("in");
  if (calm.matches) return;
  const text = el.textContent;
  words(el, w => { const o = document.createElement("span"), n = document.createElement("span"); o.className = "ln"; n.textContent = w; o.append(n); return o; });
  const inner = $$(".ln>span", el);
  let line = -1, y = null, last;
  inner.forEach(n => { const t = n.parentNode.offsetTop; if (t !== y) { y = t; line++; } n._l = line; });
  inner.forEach((n, i) => { last = n.animate([{ transform: "translateY(115%) rotate(3.2deg)" }, { transform: "none" }], { duration: 800, delay: n._l * 55 + Math.min(i, 9) * 14, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" }); });
  if (last) last.finished.then(() => { if (el.textContent === text) el.textContent = text; }, () => {});
}
function fill(el) { if (!calm.matches) words(el, w => { const s = document.createElement("span"); s.className = "w"; s.textContent = w; return s; }); }

/* ---------- Languages ---------- */
const english = {}, attrs = ["aria-label", "alt", "content"];
$$("[data-t]").forEach(e => { english[e.dataset.t] ??= e.textContent; });
attrs.forEach(a => $$(`[data-t-${a}]`).forEach(e => { english[e.getAttribute("data-t-" + a)] ??= e.getAttribute(a); }));
Object.assign(english, { "scan.face": "Pacifique", "scan.suit": "Junior computer engineering student", "scan.hands": "Builder", "form.busy": "Sending. This can take a few seconds.", "form.slow": "Still sending. Please keep this page open, or", "form.done": "Thank you, your message has arrived. I will reply soon.", "form.fail": "The message could not be sent. Your text is still here:", "form.mail": "send it by email instead" });
let lang = "en";
const t = k => (lang !== "en" && window.I18N?.[lang]?.[k]) || english[k] || "";
const onLang = [];
function setLang(l) {
  lang = l; root.lang = l;
  $$("[data-t]").forEach(e => { e.textContent = t(e.dataset.t); if (e.hasAttribute("data-fill")) fill(e); });
  attrs.forEach(a => $$(`[data-t-${a}]`).forEach(e => e.setAttribute(a, t(e.getAttribute("data-t-" + a)))));
  $$("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === l));
  onLang.forEach(f => f()); frame();
}
const LANGS = ["en", "fr", "tr"];
const asked = new URLSearchParams(location.search).get("lang");
const first = [asked, store.get("lang"), (navigator.language || "").slice(0, 2), "en"].find(l => LANGS.includes(l));

function transition(cls, change) {
  if (!document.startViewTransition || calm.matches) { change(); return null; }
  root.classList.add(cls);
  const v = document.startViewTransition(change);
  v.ready.catch(() => {}); v.finished.catch(() => {}).then(() => root.classList.remove(cls));
  return v;
}
$$("[data-lang]").forEach(b => b.addEventListener("click", () => {
  if (b.dataset.lang === lang) return;
  store.set("lang", b.dataset.lang);
  transition("vt-lang", () => setLang(b.dataset.lang));
}));

/* ---------- Languages: a 3D globe, the flags roll out beside it ----------
   assets/img/world.webp is a flat map: red = land, green = which country (90 UK, 170 France, 250 Türkiye). */
const langs = $(".langs"), globeBtn = $(".globe"), flags = $$("[data-lang]");
const PLACE = { en: { lon: -3, lat: 54, id: 90 }, fr: { lon: 2.5, lat: 46.6, id: 170 }, tr: { lon: 35, lat: 39, id: 250 } };
const TILT = 42 * Math.PI / 180, MW = 1024, MH = 512;
let world = null;
/* one ball: every pixel remembers its latitude and how far it sits from the middle, so a turn is only a lookup */
function ball(cv, size) {
  const n = Math.round(size * Math.min(devicePixelRatio || 1, 2)), g = cv.getContext("2d"), r = n / 2 - 1, px = [];
  cv.width = cv.height = n;
  const img = g.createImageData(n, n), st = Math.sin(TILT), ct = Math.cos(TILT);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5 - n / 2) / r, y = (n / 2 - j - .5) / r, d = Math.hypot(x, y);
    if (d > 1 + 1 / r) continue;
    const k = d > .999 ? .999 / d : 1, X = x * k, Y = y * k, z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y));
    const lat = Math.asin(z * st + Y * ct), off = Math.atan2(X, z * ct - Y * st);
    const lit = Math.max(0, X * -.5 + Y * .6 + z * .62), h = Math.max(0, X * -.36 + Y * .43 + z * .83);
    px.push((j * n + i) * 4, Math.min(MH - 1, ((.5 - lat / Math.PI) * MH) | 0) * MW, off / (2 * Math.PI) * MW, .5 + .62 * lit, Math.pow(h, 26) * 70, Math.min(1, Math.max(0, (1 - d) * r + .5)) * 255);
  }
  return (lon, id) => {
    if (!world) return;
    const dark = root.dataset.theme === "dark", sea = dark ? [58, 61, 52] : [226, 229, 214], land = dark ? [150, 154, 122] : [139, 144, 104], hot = dark ? [255, 255, 255] : [38, 41, 24], D = img.data, c = (lon / 360 + .5) * MW;
    for (let a = 0; a < px.length; a += 6) {
      const p = px[a], q = (px[a + 1] + ((Math.floor(px[a + 2] + c) % MW + MW) % MW)) * 4, l = world[q] / 255, on = Math.abs(world[q + 1] - id) < 20 ? 1 : 0, s = px[a + 3], w = px[a + 4];
      for (let e = 0; e < 3; e++) { const v = on ? hot[e] : sea[e] + (land[e] - sea[e]) * l; D[p + e] = v * s + w; }
      D[p + 3] = px[a + 5];
    }
    g.putImageData(img, 0, 0);
  };
}
const draw = ball($("canvas", globeBtn), 96);
const spin = { lon: 0, from: 0, to: 0, len: 1, id: 90 };
let raf = 0, t0 = 0, shut = 0;
function turn(now) {
  const k = Math.min(1, (now - t0) / spin.len);
  spin.lon = spin.from + (spin.to - spin.from) * (1 - Math.pow(1 - k, 4));
  draw(spin.lon, spin.id);
  raf = k < 1 ? requestAnimationFrame(turn) : 0;
}
/* turn the short way round to a language's country, or a long way with "extra" degrees */
function goTo(l, extra = 0, len = 700) {
  const p = PLACE[l], gap = ((p.lon - spin.lon) % 360 + 540) % 360 - 180;
  spin.id = p.id; spin.from = spin.lon; spin.to = spin.lon + gap + extra;
  spin.len = calm.matches ? 1 : len; t0 = performance.now(); if (!raf) raf = requestAnimationFrame(turn);
}
function langMenu(on) {
  if (on === langs.classList.contains("open")) return;
  clearTimeout(shut);
  langs.classList.toggle("open", on); globeBtn.setAttribute("aria-expanded", on);
  if (!on) { goTo(lang); return; }
  if (calm.matches) return;
  goTo(lang, 360, 1300);
  /* the flags roll out from behind the globe, one after the other */
  const from = globeBtn.getBoundingClientRect(), mid = from.left + from.width / 2;
  [...flags].reverse().forEach((b, i) => {
    const r = b.getBoundingClientRect(), dx = mid - r.left - r.width / 2;
    b.animate([{ transform: `translate(${dx}px,0) scale(.2)`, opacity: 0 }, { transform: `translate(${dx * .5}px,-9px) scale(.75)`, opacity: 1, offset: .45 }, { transform: "none", opacity: 1 }], { duration: 620, delay: i * 70, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" });
  });
}
globeBtn.addEventListener("click", () => langMenu(!langs.classList.contains("open")));
flags.forEach(b => {
  b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && langs.classList.contains("open")) goTo(b.dataset.lang); });
  b.addEventListener("focus", () => { if (b.matches(":focus-visible")) goTo(b.dataset.lang); });
  b.addEventListener("click", () => { clearTimeout(shut); goTo(b.dataset.lang, 0, 600); shut = setTimeout(() => { langMenu(false); globeBtn.focus({ preventScroll: true }); }, calm.matches ? 0 : 700); });
});
addEventListener("pointerdown", e => { if (!langs.contains(e.target)) langMenu(false); });
langs.addEventListener("focusout", e => { if (e.relatedTarget && !langs.contains(e.relatedTarget)) langMenu(false); });
langs.addEventListener("keydown", e => {
  if (e.key === "Escape" && langs.classList.contains("open")) { e.stopPropagation(); langMenu(false); globeBtn.focus(); return; }
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return;
  e.preventDefault(); langMenu(true);
  const i = flags.indexOf(document.activeElement);
  flags[i < 0 ? flags.findIndex(b => b.dataset.lang === lang) : (i + step + 3) % 3].focus();
});
addEventListener("scroll", () => { if (langs.classList.contains("open") && !langs.contains(document.activeElement)) langMenu(false); }, { passive: true });
const map = new Image();
map.onload = () => {
  const c = document.createElement("canvas"); c.width = MW; c.height = MH;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(map, 0, 0);
  try { world = g.getImageData(0, 0, MW, MH).data; } catch { return; }
  spin.lon = PLACE[lang].lon; spin.id = PLACE[lang].id; draw(spin.lon, spin.id);
};
map.src = "assets/img/world.webp";
new MutationObserver(() => { if (!raf) draw(spin.lon, spin.id); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
onLang.push(() => {
  const b = flags.find(f => f.dataset.lang === lang);
  $("img", globeBtn).src = $("img", b).getAttribute("src"); $(".now", globeBtn).textContent = b.textContent.trim(); goTo(lang);
});

/* ---------- Dark mode ---------- */
const themeBtn = $(".theme"), themeMeta = $("meta[name=theme-color]");
function setTheme(m) { root.dataset.theme = m; themeMeta.content = m === "dark" ? "#121212" : "#ffffff"; themeBtn.setAttribute("aria-pressed", m === "dark"); }
setTheme(root.dataset.theme);
themeBtn.addEventListener("click", () => {
  const m = root.dataset.theme === "dark" ? "light" : "dark";
  store.set("theme", m);
  const b = themeBtn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const v = transition("vt-theme", () => setTheme(m));
  v?.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 700, easing: "cubic-bezier(.65,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => { if (!store.get("theme")) setTheme(e.matches ? "dark" : "light"); });

/* ---------- Menu ---------- */
const burger = $(".burger"), top = $(".top");
function menu(open) { root.classList.toggle("menu-open", open); burger.setAttribute("aria-expanded", open); $$("main, .foot").forEach(e => { e.inert = open; }); }
burger.addEventListener("click", () => menu(!root.classList.contains("menu-open")));
$("#nav").addEventListener("click", e => { if (e.target.closest("a")) menu(false); });
addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("menu-open")) { menu(false); burger.focus(); } });
matchMedia("(min-width: 1021px)").addEventListener("change", e => { if (e.matches) menu(false); });

/* ---------- Reveal on scroll ---------- */
function count(el) {
  const end = +el.dataset.count; if (calm.matches) return;
  const t0 = performance.now(), d = 900;
  (function step(n) { const p = clamp((n - t0) / d); el.textContent = Math.round(end * (1 - (1 - p) ** 4)); if (p < 1) requestAnimationFrame(step); })(t0);
}
function dial(li) {
  if (calm.matches) return;
  const v = +li.dataset.dial, d = 1000, delay = (parseFloat(li.style.getPropertyValue("--d")) || 0) * 1000 + 60;
  const o = { duration: d, delay, easing: "cubic-bezier(.22,1,.3,1)", fill: "backwards" };
  li._a?.forEach(a => a.cancel());
  const a = $(".lv", li).animate({ strokeDasharray: ["0 200", `${v} 200`] }, o);
  li._a = [a, $(".tip", li).animate({ transform: ["rotate(0deg)", `rotate(${v * 3.6}deg)`] }, o)];
}
const seen = new IntersectionObserver(es => es.forEach(e => {
  // Anything already above the screen is shown as well, so jumping down never leaves gaps.
  if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
  seen.unobserve(e.target);
  if (e.target.hasAttribute("data-lines")) rise(e.target); else e.target._in.classList.add("in");
  $$("[data-count]", e.target).forEach(count);
  if (e.target.dataset.dial) dial(e.target);
}), { rootMargin: "0px 0px -9% 0px" });

// Point at a project under a skill and its part of the ring lights up.
$$(".u button").forEach(b => { const li = b.closest("li"), h = $$(".hi", li)[$$(".u button", li).indexOf(b)], f = on => () => h.classList.toggle("on", on); [["pointerenter", 1], ["focus", 1], ["pointerleave", 0], ["blur", 0]].forEach(([e, on]) => b.addEventListener(e, f(!!on))); });
$$(".plus").forEach(b => b.addEventListener("click", () => { b.parentNode.classList.add("open"); const n = $(".more button", b.parentNode); b.remove(); n.focus({ preventScroll: true }); }));

/* ---------- Scroll-linked motion: one frame per scroll event, transforms only ---------- */
const spins = $$("[data-spin]"), drifts = $$("[data-drift]"), fills = $$("[data-fill]");
const links = $$(".nav a").filter(a => a.getAttribute("href")[0] === "#"), targets = links.map(a => $(a.getAttribute("href")));
let queued = false, lastY = scrollY, ringScroll = null;
function frame() {
  queued = false;
  const y = scrollY, vh = innerHeight;
  if (Math.abs(y - lastY) > 6) { top.classList.toggle("away", y > lastY && y > 160 && !root.classList.contains("menu-open")); lastY = y; }
  let cur = -1;
  const tops = targets.map(s => s ? s.getBoundingClientRect().top : 1e9);
  tops.forEach((v, i) => { if (v < vh * .45) cur = i; });
  if (y + vh >= root.scrollHeight - 4) cur = links.length - 1;
  links.forEach((a, i) => i === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  if (calm.matches) return;
  const boxes = [spins, drifts, fills].map(l => l.map(e => (e.hasAttribute("data-spin") ? e.parentNode : e.hasAttribute("data-drift") ? e.parentNode : e).getBoundingClientRect()));
  spins.forEach((e, i) => { const b = boxes[0][i]; if (b.bottom > -200 && b.top < vh + 200) e.style.rotate = `${(y - e.closest("section").offsetTop) * .07}deg`; });
  drifts.forEach((e, i) => { const b = boxes[1][i]; if (b.bottom > 0 && b.top < vh) e.style.transform = `translateY(${(-13.5 * clamp((vh - b.top) / (vh + b.height))).toFixed(2)}%)`; });
  fills.forEach((e, i) => {
    const b = boxes[2][i]; if (b.bottom < -50 || b.top > vh) return;
    const w = $$(".w", e), startDone = e.closest(".studio") ? .55 : 0;
    const p = Math.max(startDone, clamp((vh * .9 - b.top) / (vh * .5 + b.height * .6)));
    w.forEach((s, k) => s.style.setProperty("--o", (.22 + .78 * clamp(p * (w.length + 6) - k, 0, 6) / 6).toFixed(2)));
  });
  ringScroll?.(y);
}
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
addEventListener("scroll", ask, { passive: true });
addEventListener("resize", ask);

/* ---------- Hero pictures: each one arrives behind an angled wipe ---------- */
const panel = $("[data-slides]");
if (panel) {
  const slides = $$(".slide", panel), wipe = $(".wipe", panel), hold = $(".hold", panel), dots = $$(".dots button:not(.hold)", panel);
  /* detection frame on the studio portrait (positions are in the photo's own pixels, 896 x 1053) */
  const scan = $(".scan", panel), tag = $("b", scan), spots = { face: [322, 22, 226, 292], suit: [172, 288, 598, 640], hands: [222, 765, 345, 180] };
  let seen1 = [], spot = null;
  const look = k => {
    spot = k; if (!k) { scan.classList.remove("on"); return; }
    const W = panel.clientWidth, H = panel.clientHeight, z = Math.max(W / 896, H / 1053), dx = (W - 896 * z) / 2, [x, y, w, h] = spots[k];
    const top = y * z, tall = Math.min(h * z, H * (W > 760 || innerWidth > 760 ? .97 : .84) - top);
    if (tall < 60) return look("face");
    Object.assign(scan.style, { left: x * z + dx + "px", top: top + "px", width: w * z + "px", height: tall + "px" });
    scan.classList.toggle("under", k === "face"); scan.classList.toggle("inside", k === "suit"); tag.textContent = t("scan." + k); scan.classList.add("on");
  };
  const sweep = () => { seen1.forEach(clearTimeout); seen1 = calm.matches ? [] : [["face", 250], ["suit", 1250], ["hands", 2250], ["face", 3250]].map(([k, d]) => setTimeout(() => look(k), d)); };
  panel.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || at !== 0 || busy) return;
    seen1.forEach(clearTimeout);
    const b = panel.getBoundingClientRect(), y = (e.clientY - b.top) / Math.max(b.width / 896, b.height / 1053), k = y < 315 ? "face" : y > 750 && y < 960 ? "hands" : "suit";
    if (k !== spot) look(k);
  });
  onLang.push(() => { if (spot) look(spot); }); addEventListener("resize", () => spot && look(spot));

  /* the logo draws itself and its ring turns into place */
  const drawLogo = () => {
    const e = "cubic-bezier(.4,0,.1,1)";
    $$(".draw path", panel).forEach((p, i) => { const a = p.animate([{ strokeDasharray: "0 2" }, { strokeDasharray: "1.01 2" }], { duration: 560, delay: 130 + i * 45, easing: e, fill: "backwards" }); a.finished.catch(() => {}); });
    $(".arcs", panel).animate([{ transform: "rotate(-300deg)" }, { transform: "none" }], { duration: 850, delay: 130, easing: "cubic-bezier(.2,.9,.1,1)", fill: "backwards" });
    $(".brand p", panel).animate([{ transform: "translateY(24px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 500, delay: 450, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" });
  };

  const HOLD = 2800; let at = 0, busy = false, paused = calm.matches, timer = 0, visible = true, x0 = null;
  const shape = x => `polygon(${x}% 0%,260% 0%,260% 100%,${x}% 100%,${x + 16}% 50%)`;
  const load = i => { const im = $("img[data-src]", slides[i]); if (im) { im.src = im.dataset.src; im.removeAttribute("data-src"); } return $("img", slides[i])?.decode().catch(() => {}); };
  const queue = () => { clearTimeout(timer); if (!paused && visible && !document.hidden) timer = setTimeout(() => go((at + 1) % slides.length), at === 0 ? 5600 : HOLD); };
  async function go(i) {
    if (busy || i === at) return;
    busy = true; clearTimeout(timer); await load(i);
    const from = slides[at], to = slides[i];
    seen1.forEach(clearTimeout); look(null);
    dots.forEach((d, k) => d.setAttribute("aria-pressed", k === i));
    if (!calm.matches) {
      const o = { duration: 800, easing: "cubic-bezier(.7,0,.15,1)", fill: "both" };
      to.style.zIndex = 3; wipe.style.zIndex = 2; wipe.style.visibility = "visible"; to.classList.add("on"); if (i === 1) drawLogo();
      const w = wipe.animate({ clipPath: [shape(100), shape(-24)] }, o), t = to.animate({ clipPath: [shape(108), shape(-17)] }, o);
      to.firstElementChild.animate({ transform: ["translateX(9%) scale(1.1)", "none"] }, { duration: 850, easing: "cubic-bezier(.3,0,.1,1)" });
      await t.finished.catch(() => {}); t.cancel(); w.cancel();
      to.style.zIndex = ""; wipe.style.visibility = "";
    } else to.classList.add("on");
    from.classList.remove("on"); at = i; busy = false; if (i === 0) sweep(); queue();
  }
  const pause = p => { paused = p; hold.setAttribute("aria-pressed", p); queue(); };
  dots.forEach((d, i) => d.addEventListener("click", () => { pause(true); go(i); }));
  hold.addEventListener("click", () => pause(!paused));
  panel.addEventListener("pointerdown", e => { x0 = e.clientX; });
  panel.addEventListener("pointerup", e => { const d = x0 === null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(d) > 40) go((at + (d < 0 ? 1 : slides.length - 1)) % slides.length); });
  panel.addEventListener("dragstart", e => e.preventDefault());
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; queue(); }).observe(panel);
  document.addEventListener("visibilitychange", queue);
  pause(paused); setTimeout(sweep, 500);
}

/* ---------- A frame that locks onto lists, like an object detector ---------- */
$$("[data-locks]").forEach(box => {
  const lock = document.createElement(box.tagName === "UL" ? "li" : "div");
  lock.className = "lock"; lock.setAttribute("aria-hidden", "true"); lock.style.padding = lock.style.margin = 0; lock.style.display = "block";
  const items = $$(box.dataset.locks, box); box.append(lock);
  let on = null;
  const to = (el, again) => {
    on = el; if (el && !again) setTimeout(() => on === el && to(el, true), 1150); // once more after the row has settled
     if (!el) { lock.classList.remove("on"); return; }
    const a = box.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (!lock.classList.contains("on")) lock.style.transition = "opacity .25s";
    lock.style.width = b.width + "px"; lock.style.height = b.height + "px"; lock.style.transform = `translate(${b.left - a.left}px,${b.top - a.top}px)`;
    if (lock.style.transition) { lock.offsetWidth; lock.style.transition = ""; }
    lock.classList.add("on");
  };
  if (canHover) {
    box.addEventListener("pointerover", e => { const i = e.target.closest(box.dataset.locks); if (i && i !== lock && items.includes(i) && i !== on) to(i); });
    box.addEventListener("pointerleave", () => to(null));
  } else {
    // Touch screens: the frame follows whichever item is in the middle of the screen.
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) to(e.target); else if (e.target === on) to(null); }), { rootMargin: "-46% 0px -46% 0px" });
    if (box.tagName === "UL") items.forEach(i => io.observe(i));
  }
  addEventListener("resize", () => { on = null; lock.classList.remove("on"); lock.style.cssText += ";transition:none;width:0;height:0;transform:none"; }); onLang.push(() => to(null));
});

/* ---------- Certificate ring ---------- */
const ring = $("[data-ring]");
if (ring) {
  const list = $("ul", ring), cards = $$("li", list), n = cards.length, step = 22.5, all = n * step; // 16 places make a full turn; further cards wait behind
  const title = $("[data-cert-title]"), from = $("[data-cert-from]"), dlg = $(".cert-dlg");
  let ang = 0, goal = 0, vel = 0, down = null, moved = 0, raf = 0, radius = 0, lens = 1500, cur = -1, base = null, near = false, warm = false, prevT = 0;
  const read = c => { const s = $("img", c).alt, k = s.search(/\. (?=\D)/), m = /^\d\. /.test(s) ? s.indexOf(". ", 4) : k; return [s.slice(0, m), s.slice(m + 2)]; };
  const label = () => { const [a, b] = read(cards[cur]); title.textContent = a; from.textContent = b; };
  function place() {
    radius = cards[0].offsetWidth / 2 / Math.tan(Math.PI / 16) * 1.07;
    lens = clamp(innerWidth * 1.1, 900, 1700);
    draw();
  }
  function draw() {
    // Each card places itself in space, so the ring looks the same in every browser.
    cards.forEach((c, k) => {
      const a = ((ang + k * step + all / 2) % all + all) % all - all / 2, cos = Math.cos(a * Math.PI / 180), front = Math.abs(a) < 90 && cos * (lens + radius) > radius;
      if (warm && !c._w && Math.abs(a) < 130) { c._w = true; $("img", c).loading = "eager"; }
      c.classList.toggle("back", !front);
      if (front || c._f !== false) c.style.transform = `perspective(${lens}px) translateZ(${-radius}px) rotateY(${a}deg) translateZ(${radius}px)`;
      c.style.zIndex = Math.round(cos * 100) + 100; c._f = front;
    });
    const i = ((Math.round(-ang / step) % n) + n) % n;
    if (i !== cur) { cur = i; label(); }
  }
  function tick(now) {
    const dt = Math.min(.05, (now - prevT) / 1000 || .016); prevT = now;
    if (!down) {
      if (Math.abs(vel) > 4) { goal += vel * dt; vel *= Math.exp(-3.2 * dt); if (Math.abs(vel) <= 4) { vel = 0; goal = Math.round(goal / step) * step; } }
    }
    ang += (goal - ang) * (1 - Math.exp(-(down ? 22 : 7) * dt));
    draw();
    raf = down || vel || Math.abs(goal - ang) > .02 ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (calm.matches && !down) { vel = 0; goal = Math.round(goal / step) * step; ang = goal; draw(); return; } if (!raf) { prevT = performance.now(); raf = requestAnimationFrame(tick); } };
  const turn = d => { base = null; near = false; vel = 0; goal = (Math.round(goal / step) - d) * step; run(); };
  const face = i => { let g = -i * step; g += Math.round((goal - g) / all) * all; goal = g; vel = 0; run(); };
  const perPx = () => 180 / Math.PI / radius;

  ring.addEventListener("pointerdown", e => { if (e.button) return; down = { x: e.clientX, g: goal, id: e.pointerId, log: [[e.timeStamp, e.clientX]] }; moved = 0; vel = 0; near = false; });
  addEventListener("pointermove", e => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x; moved = Math.max(moved, Math.abs(dx));
    if (moved < 6) return;
    if (!ring.classList.contains("drag")) { ring.classList.add("drag"); try { ring.setPointerCapture(e.pointerId); } catch {} }
    goal = down.g + dx * perPx(); down.log.push([e.timeStamp, e.clientX]); if (down.log.length > 6) down.log.shift(); run();
  });
  const up = e => {
    if (!down || e.pointerId !== down.id) return;
    const [t0, x0] = down.log[0], dt = Math.max(16, e.timeStamp - t0);
    vel = moved < 6 || e.type === "pointercancel" ? 0 : clamp((e.clientX - x0) / dt * 1000 * perPx(), -420, 420);
    down = null; ring.classList.remove("drag");
    if (moved >= 6) { if (Math.abs(vel) <= 4) { vel = 0; goal = Math.round(goal / step) * step; } run(); }
  };
  addEventListener("pointerup", up); addEventListener("pointercancel", up);
  ring.addEventListener("dragstart", e => e.preventDefault());
  // Trackpads: a sideways swipe turns the ring; vertical scrolling always moves the page.
  let settle; ring.addEventListener("wheel", e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); near = false; vel = 0; goal -= e.deltaX * perPx(); run(); clearTimeout(settle); settle = setTimeout(() => { goal = Math.round(goal / step) * step; run(); }, 160); }, { passive: false });
  $$("[data-turn]").forEach(b => b.addEventListener("click", () => turn(+b.dataset.turn)));
  ring.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const i = (cards.indexOf(document.activeElement.closest("li")) + d + n) % n; $("button", cards[i]).focus({ preventScroll: true }); } });
  list.addEventListener("focusin", e => { ring.scrollLeft = 0; if (e.target.matches(":focus-visible")) { near = false; face(cards.indexOf(e.target.closest("li"))); } });

  // The ring turns a little with the page until you take hold of it.
  new IntersectionObserver(([e]) => { if (e.isIntersecting && cur >= 0 && base === null) { base = { y: scrollY, g: goal }; near = true; warm = true; draw(); } }, { rootMargin: "200px" }).observe(ring);
  ringScroll = y => { if (near && base) { goal = base.g - (y - base.y) * .045; run(); clearTimeout(settle); settle = setTimeout(() => { if (near) { const g = Math.round(goal / step) * step; base = { y: scrollY, g }; goal = g; run(); } }, 260); } };

  /* the other certificates, in a grid under the ring */
  const more = $$(".all-certs li"), allBtn = $("#certificates .all-btn"), grid = $(".all-certs");
  const caps = () => more.forEach(c => { const [a, b] = read(c), s = $("strong", c), f = $("span", c); s.textContent = a; f.textContent = b; });
  more.forEach(c => { const s = document.createElement("strong"), f = document.createElement("span"); [s, f].forEach(x => x.setAttribute("aria-hidden", "true")); $("button", c).append(s, f); $("button", c).addEventListener("click", e => show(c, e.currentTarget)); });
  caps(); onLang.push(caps);
  allBtn.addEventListener("click", () => {
    const on = grid.classList.toggle("open"); allBtn.setAttribute("aria-expanded", on);
    if (on && !calm.matches) more.forEach((c, i) => c.animate([{ transform: "translateY(34px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 550, delay: Math.min(i, 11) * 35, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" }));
  });

  /* full-size view: the card flies open from where it stands */
  const big = $("[data-dlg-img]"); let opener = null;
  const box = () => { const f = big.getBoundingClientRect(), w = big.naturalWidth || 10, h = big.naturalHeight || 7, k = Math.min(f.width / w, f.height / h); return { x: f.left + f.width / 2, y: f.top + f.height / 2, w: w * k }; };
  const fly = r => { const b = box(); return { transform: `translate(${r.left + r.width / 2 - b.x}px,${r.top + r.height / 2 - b.y}px) scale(${r.width / b.w})` }; };
  async function show(c, by) {
    const btn = $("button", c), [a, b] = read(c), i = cards.indexOf(c), r = by.getBoundingClientRect();
    opener = by; near = false; if (i >= 0) face(i);
    big.src = btn.dataset.full; big.alt = a; $("#dlg-title").textContent = a; $("[data-dlg-from]").textContent = b;
    big.style.visibility = "hidden";
    try { await Promise.race([big.decode(), new Promise(r => setTimeout(r, 2500))]); } catch {}
    dlg.showModal(); big.style.visibility = "";
    if (!calm.matches) big.animate([fly(r), { transform: "none" }], { duration: 700, easing: "cubic-bezier(.19,1,.22,1)" });
  }
  list.addEventListener("click", e => { const btn = e.target.closest("button"); if (!btn || moved >= 6) { moved = 0; return; } show(btn.closest("li"), btn); });
  $$("[data-show-cert]").forEach(p => p.addEventListener("click", () => show([...cards, ...more].find(c => $("button", c).dataset.full.endsWith(`/${p.dataset.showCert}.webp`)), p)));
  const shut = async () => { if (!dlg.open || dlg._c) return; dlg._c = true; if (!calm.matches) await big.animate([{ transform: "none", opacity: 1 }, { ...fly(opener.getBoundingClientRect()), opacity: .2 }], { duration: 380, easing: "cubic-bezier(.6,0,.4,1)" }).finished.catch(() => {}); dlg.close(); dlg._c = false; opener.focus({ preventScroll: true }); };
  $("[data-close]").addEventListener("click", shut);
  dlg.addEventListener("cancel", e => { e.preventDefault(); shut(); });
  dlg.addEventListener("click", e => { if (e.target === big || e.target === dlg) shut(); });

  onLang.push(() => { if (cur >= 0) label(); });
  addEventListener("resize", place); place();
}

/* ---------- Projects: tilt under the pointer, open into a full view ---------- */
const pd = $(".proj-dlg");
if (pd) {
  const all = $$("li[data-project]"), sheet = $(".sheet", pd), veil = $(".wipe2", pd), img = $("[data-pd-img]"), fig = img.parentNode, ease = "cubic-bezier(.7,0,.15,1)";
  const cut = x => `polygon(${x}% 0%,260% 0%,260% 100%,${x}% 100%,${x + 16}% 50%)`;
  let at = 0, moving = false, leave = false, opener = null;
  const put = i => {
    at = i; const li = all[i], pic = $(".pic img", li), tag = $(".tag", li), out = $("[data-pd-tag]");
    pd.classList.toggle("nopic", !pic); if (pic) img.src = pic.src;
    $("#pd-title").textContent = $("h3", li).textContent.trim();
    out.textContent = tag ? tag.textContent : ""; out.hidden = !tag;
    const copy = $(".info", li).cloneNode(true); $$("img", copy).forEach(x => { x.loading = "eager"; });
    $("[data-pd-info]").replaceChildren(copy); sheet.scrollTop = 0;
  };
  // the text arrives piece by piece
  const climb = (wait, dx = 0) => { if (!calm.matches) [...$$(".txt>.tag,.txt>h2", pd), ...$(".txt .info", pd).children].forEach((e, i) => e.animate([{ transform: dx ? `translateX(${dx}px)` : "translateY(36px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 500, delay: wait + i * 40, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" })); };
  async function open(li, by) {
    if (moving || pd.open) return; moving = true; opener = by;
    const card = $(".pic", li)?.getBoundingClientRect();
    put(all.indexOf(li)); pd.showModal(); $("#pd-title").focus({ preventScroll: true });
    if (!calm.matches) {
      const o = { duration: 700, easing: ease, fill: "both" }, r = fig.getBoundingClientRect();
      const a = veil.animate({ clipPath: [cut(100), cut(-24)] }, { ...o, duration: 560 }), b = sheet.animate({ clipPath: [cut(108), cut(-17)] }, o);
      if (card && r.width && card.bottom > 0 && card.top < innerHeight) { // the picture travels from its card, above the wipe
        const g = fig.cloneNode(true), gi = $("img", g); gi.removeAttribute("data-pd-img");
        g.style.cssText = `position:fixed;z-index:5;margin:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:6px;overflow:hidden;transform-origin:0 0;aspect-ratio:auto`;
        gi.style.cssText = "width:100%;height:100%;object-fit:cover;object-position:0 0;display:block";
        pd.append(g); fig.style.visibility = "hidden";
        g.animate([{ transform: `translate(${card.left - r.left}px,${card.top - r.top}px) scale(${card.width / r.width})` }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(.6,0,.1,1)", fill: "both" }).finished.catch(() => {}).then(() => { fig.style.visibility = ""; g.remove(); });
      }
      climb(280);
      await b.finished.catch(() => {}); a.cancel(); b.cancel();
    }
    moving = false; if (leave) shut();
  }
  async function shut() {
    leave = moving; if (moving || !pd.open) return; moving = true; // asked to close while still opening: close right after
    if (!calm.matches) {
      const o = { duration: 420, easing: ease, fill: "both" }, b = sheet.animate({ clipPath: [cut(-17), cut(108)] }, o), a = veil.animate({ clipPath: [cut(-24), cut(100)] }, { ...o, delay: 60 });
      await a.finished.catch(() => {}); pd.close(); a.cancel(); b.cancel();
    } else pd.close();
    if (opener.hasAttribute("data-open") && all[at].offsetWidth) { // you may have stepped to another project: go to that one
      const li = all[at], r = li.getBoundingClientRect(); opener = $("[data-open]", li);
      if (r.bottom < 90 || r.top > innerHeight - 60) li.scrollIntoView({ block: "center", behavior: "instant" });
    }
    opener.focus({ preventScroll: true }); moving = leave = false;
  }
  const go = d => {
    if (moving) return; put((at + d + all.length) % all.length); climb(0, d * 46);
    if (!calm.matches) fig.animate({ clipPath: [d > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)", "inset(0)"] }, { duration: 550, easing: ease });
  };
  all.forEach(li => { const b = $("[data-open]", li); b.addEventListener("click", () => open(li, b)); });
  $$("[data-show-project]").forEach(b => b.addEventListener("click", () => open(all.find(l => l.dataset.project === b.dataset.showProject), b)));
  $("[data-pd-close]").addEventListener("click", shut); $$("[data-pd]").forEach(b => b.addEventListener("click", () => go(+b.dataset.pd)));
  pd.addEventListener("cancel", e => { e.preventDefault(); shut(); });
  pd.addEventListener("keydown", e => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); });
  // six projects first, the rest on request
  const few = $("[data-few]"), sec = $("#projects");
  few.addEventListener("click", () => {
    const less = sec.classList.toggle("few"); few.setAttribute("aria-expanded", !less);
    if (less) few.scrollIntoView({ block: "center", behavior: "instant" });
    else if (!calm.matches) $$(".proj:nth-child(n+7),.more-h,.work>li", sec).forEach((x, i) => x.animate([{ transform: "translateY(34px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 550, delay: Math.min(i, 8) * 45, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" }));
  });
}


/* ---------- Skills: a few first, the rest on request ---------- */
const brief = $("[data-brief]");
if (brief) brief.addEventListener("click", () => {
  const sec = $("#skills"), shown = $$(".skills li", sec).filter(x => x.offsetParent).length, less = sec.classList.toggle("brief");
  brief.setAttribute("aria-expanded", !less);
  if (less) brief.scrollIntoView({ block: "center", behavior: "instant" });
  else if (!calm.matches) [...$$(".skills li", sec).slice(shown), ...$$(".tools-h,.tools>div", sec)].forEach((x, i) => x.animate([{ transform: "translateY(34px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 550, delay: Math.min(i, 8) * 45, easing: "cubic-bezier(.19,1,.22,1)", fill: "backwards" }));
});

/* ---------- 3D mouse: drawn live in a small canvas, its wheel rolls with the page ---------- */
const m3 = $(".mouse3d"), cv = m3 && $("canvas", m3);
// prepared once the page has settled, or at the first scroll, so it never slows the opening
let mouseOn = !m3 || calm.matches;
const startMouse = () => {
  if (mouseOn) return; mouseOn = true;
  const gl = cv.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" }); if (!gl) return;
  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // u = wheel turn, sideways lean, unused, canvas size; v = forward tilt, heading
  const FS = `precision highp float;uniform vec4 u;uniform vec2 v;
mat2 R(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float shell(vec3 p){vec3 r=vec3(.61+.02*p.z,.52,.98);float a=length(p/r),b=length(p/(r*r));return smax(a*(a-1.)/b*.85,-(p.y+.1),.12);}
vec3 wh(vec3 p){return p-vec3(0.,.4,-.5);}
float wheel(vec3 p){vec3 q=wh(p);float a=atan(q.y,q.z)+u.x;vec2 d=vec2(length(q.yz)-.17-.014*sin(a*12.),abs(q.x)-.045);return min(max(d.x,d.y),0.)+length(max(d,0.))-.018;}
float slot(vec3 p){vec3 q=wh(p);q.z=max(abs(q.z)-.13,0.);return length(q.xz)-.1;}
float seams(vec3 p){return max(min(max(abs(p.x)-.013,p.z+.06),abs(p.z+.06-.05*cos(p.x*3.))-.013),.06-p.y);}
vec2 map(vec3 p){float b=max(max(shell(p),-max(slot(p),.28-p.y)),-seams(p));float w=wheel(p);return w<b?vec2(w,1.):vec2(b,0.);}
void main(){vec2 s=(gl_FragCoord.xy/u.w*2.-1.)*1.12;vec3 o=vec3(s,3.),d=vec3(0.,0.,-1.);
mat2 A=R(v.x),B=R(v.y),C=R(u.y);
o.xy=C*o.xy;d.xy=C*d.xy;o.yz=A*o.yz;d.yz=A*d.yz;o.xz=B*o.xz;d.xz=B*d.xz;
float t=1.5;vec2 h;bool hit=false;for(int i=0;i<60;i++){h=map(o+d*t);if(h.x<.003){hit=true;break;}t+=h.x*.85;if(t>4.8)break;}
if(!hit){gl_FragColor=vec4(0.);return;}
vec3 p=o+d*t;vec2 e=vec2(.004,0.);vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));
vec3 L=normalize(vec3(-.45,.8,-.35)),V=-d;float f=max(dot(n,L),0.),g=pow(max(dot(n,normalize(L+V)),0.),42.),k=max(dot(n,V),0.);
vec3 c=h.y>.5?vec3(.415,.43,.27):vec3(.95,.95,.92);
if(h.y<.5){if(p.y<.04)c=vec3(.69,.705,.576);if(seams(p)<.012||max(slot(p),.28-p.y)<.012)c*=.35;}
c=c*(.42+.68*f)+g*.35-pow(1.-k,2.5)*.22;float a=smoothstep(0.,.16,k);gl_FragColor=vec4(clamp(c,0.,1.)*a,a);}`;
  const pr = gl.createProgram();
  [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([k, src]) => { const x = gl.createShader(k); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); });
  gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr);
  if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = gl.getUniformLocation(pr, "u"), W = gl.getUniformLocation(pr, "v"), wide = matchMedia("(min-width: 1301px)");
    m3.hidden = false;
    let pos = null, vel = 0, raf = 0, last = 0, idle = 0, prev = scrollY, slow = 0, tick = 0;
    const step = now => {
      const dt = clamp((now - last) / 1000, .004, .04), y = scrollY, size = m3.offsetWidth; last = now;
      const goal = 78 + (innerHeight - 92 - size) * clamp(y / Math.max(1, root.scrollHeight - innerHeight)), speed = clamp((y - prev) / dt / 2600, -1, 1); prev = y;
      if (pos === null) pos = goal;
      vel += (speed - vel) * (1 - Math.exp(-9 * dt)); pos += (goal - pos) * (1 - Math.exp(-8 * dt));
      m3.style.transform = `translateY(${pos.toFixed(1)}px)`;
      gl.uniform4f(U, y * .011, Math.sin(y * .0021) * .2, 0, cv.width); gl.uniform2f(W, 1.02 - vel * .5, Math.sin(y * .0016) * .5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // on slow graphics, draw it at a lower resolution instead of slowing the scroll
      slow = now - tick > 24 ? slow + 1 : Math.max(0, slow - 1); tick = now;
      if (slow > 8 && cv.width > 64) { slow = 0; cv.width = cv.height = cv.width === 192 ? 112 : 64; gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      raf = Math.abs(vel) > .004 || Math.abs(goal - pos) > .3 ? requestAnimationFrame(step) : 0;
    };
    const wake = () => {
      m3.classList.toggle("on", scrollY > 90); clearTimeout(idle);
      if (!wide.matches) idle = setTimeout(() => m3.classList.remove("on"), 900); // small screens: only while you scroll
      if (!raf) { tick = last = performance.now() - 16; raf = requestAnimationFrame(step); }
    };
    addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake);
    m3.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
    cv.addEventListener("webglcontextlost", () => { m3.hidden = true; });
    wake();
  }
};
addEventListener("scroll", startMouse, { once: true, passive: true });
addEventListener("load", () => setTimeout(startMouse, 2500));

/* ---------- Small dots wake up behind the page where the cursor or finger passes, then settle again ---------- */
if (!calm.matches) {
  const cv2 = document.createElement("canvas"), c2 = cv2.getContext("2d"), heat = new Map();
  cv2.className = "trace"; cv2.setAttribute("aria-hidden", "true"); document.body.prepend(cv2);
  // a computer gets the full effect, a tablet the same with a ripple, a phone a smaller and quicker one
  const MOUSE = { G: 24, R: 132, top: .8, cool: 2.4, wave: 0 }, TABLET = { G: 24, R: 132, top: .8, cool: 2.8, wave: 190 }, PHONE = { G: 20, R: 84, top: .7, cool: 4, wave: 128 };
  let s = MOUSE, to = null, at = null, raf2 = 0, lastT = 0, power = 0, stamp = 0, hit = 0, W2 = 0, H2 = 0, ox = 0, oy = 0;
  const fit = (w, h) => { if (w === W2 && h === H2) return; W2 = w; H2 = h; const k = Math.min(2, devicePixelRatio || 1); cv2.width = w * k; cv2.height = h * k; cv2.style.width = w + "px"; cv2.style.height = h + "px"; c2.setTransform(k, 0, 0, k, 0, 0); };
  const paint = now => {
    const dt = Math.min(.05, (now - lastT) / 1000 || .016), live = now - stamp < 140, wave = s.wave && now - hit < 620 ? (now - hit) / 620 : 1; lastT = now;
    at.x += (to.x - at.x) * (1 - Math.exp(-13 * dt)); at.y += (to.y - at.y) * (1 - Math.exp(-13 * dt));
    power += ((live ? 1 : 0) - power) * (1 - Math.exp(-(live ? 10 : 2.6) * dt));
    const touch = s !== MOUSE, px = at.x + (touch ? 0 : scrollX), py = at.y + (touch ? 0 : scrollY), sx = touch ? ox : scrollX, sy = touch ? oy : scrollY;
    const G = s.G, R = s.R, reach = wave < 1 ? Math.max(R, s.wave) : R, front = 18 + (s.wave - 18) * (1 - (1 - wave) ** 2);
    // warm the dots around the pointer, and those the ripple is passing
    for (let i = Math.ceil((px - reach) / G); i * G <= px + reach; i++) for (let j = Math.ceil((py - reach) / G); j * G <= py + reach; j++) {
      const r = Math.hypot(i * G - px, j * G - py); if (r >= reach) continue;
      let e = r < R ? (1 - (r / R) ** 2) ** 2 * power : 0;
      if (wave < 1) e = Math.max(e, Math.exp(-(((r - front) / 17) ** 2)) * (1 - wave) * .95);
      const k = i + "," + j, h = heat.get(k);
      if (h) h.g = e; else if (e > .01) heat.set(k, { x: i * G, y: j * G, e: 0, g: e });
    }
    c2.clearRect(0, 0, W2, H2); c2.fillStyle = root.dataset.theme === "dark" ? "#b1b493" : "#8f9369";
    heat.forEach((h, k) => {
      h.e += (h.g - h.e) * (1 - Math.exp(-(h.g > h.e ? 14 : s.cool) * dt)); h.g = 0;
      if (h.e < .012 && !live && wave >= 1) { heat.delete(k); return; }
      // the dots lean away, as if the page were pressed
      const dx = h.x - px, dy = h.y - py, d = Math.hypot(dx, dy) || 1, push = d < R ? 7 * power * Math.sin(Math.PI * d / R) : 0;
      c2.globalAlpha = Math.min(s.top, h.e * .95); c2.beginPath(); c2.arc(h.x - sx + dx / d * push, h.y - sy + dy / d * push, .9 + h.e * 1.7, 0, 7); c2.fill();
    });
    if (heat.size || live || wave < 1) raf2 = requestAnimationFrame(paint); else { raf2 = 0; at = null; cv2.classList.remove("on"); }
  };
  const wake2 = () => { stamp = performance.now(); if (!raf2) { cv2.classList.add("on"); lastT = stamp; raf2 = requestAnimationFrame(paint); } };
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || !canHover) return;
    if (s !== MOUSE) { s = MOUSE; heat.clear(); at = null; cv2.style.cssText = ""; W2 = 0; }
    fit(innerWidth, innerHeight); to = { x: e.clientX, y: e.clientY }; at = at || { ...to }; wake2();
  }, { passive: true });
  // Touch: the canvas is laid on the page itself, so it moves with the scroll and never trembles.
  addEventListener("touchstart", e => {
    const f = e.touches[0]; if (e.touches.length > 1 || (e.target instanceof Element && e.target.closest("dialog,input,textarea"))) return;
    if (s === MOUSE) heat.clear();
    s = Math.min(innerWidth, innerHeight) >= 600 ? TABLET : PHONE;
    const side = s.wave * 2 + 160, w = Math.min(innerWidth, side), h = Math.min(root.scrollHeight, side);
    ox = clamp(f.pageX - w / 2, 0, innerWidth - w); oy = clamp(f.pageY - h / 2, 0, root.scrollHeight - h);
    fit(w, h); cv2.style.position = "absolute"; cv2.style.inset = "auto"; cv2.style.left = ox + "px"; cv2.style.top = oy + "px";
    to = { x: f.pageX, y: f.pageY }; at = { ...to }; power = 0; hit = performance.now(); wake2();
  }, { passive: true });
  addEventListener("touchmove", e => { if (s === MOUSE || !at || e.touches.length > 1) return; const f = e.touches[0]; to = { x: f.pageX, y: f.pageY }; wake2(); }, { passive: true });
}

/* ---------- Contact form: sends the message to my inbox through web3forms.com ---------- */
$("form")?.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, note = $(".note", f), d = Object.fromEntries(new FormData(f)), to = "sabumukizapaci89@gmail.com";
  if (f.getAttribute("aria-busy") === "true" || d._honey) return;
  const say = (k, cls = "") => { note.dataset.t = "form." + k; note.className = "note " + cls; note.textContent = t("form." + k); };
  // The visitor always has a second way out: a link that opens the same text in their email app.
  const byMail = () => {
    const a = document.createElement("a"); a.textContent = t("form.mail"); a.dataset.t = "form.mail";
    a.href = `mailto:${to}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(`${d.message}\n\n${d.name}\n${d.email}`)}`;
    note.append(" ", a);
  };
  f.setAttribute("aria-busy", "true"); say("busy");
  // On a slow connection, explain the wait instead of giving up early.
  const slow = setTimeout(() => { say("slow"); byMail(); }, 8000);
  let sent = false;
  try {
    const stop = new AbortController(), wait = setTimeout(() => stop.abort(), 60000);
    const r = await fetch(f.action, { method: "POST", keepalive: true, signal: stop.signal, headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ access_key: d.access_key, from_name: d.from_name, name: d.name, email: d.email, replyto: d.email, subject: "Portfolio: " + d.subject, message: d.message }) });
    clearTimeout(wait);
    sent = r.ok && String((await r.json()).success) === "true";
  } catch {}
  clearTimeout(slow); f.removeAttribute("aria-busy");
  if (sent) { f.reset(); say("done", "ok"); return; }
  // Nothing is lost if the service is down: the text stays in the form.
  say("fail", "bad"); byMail();
});

$$("[data-year]").forEach(e => { e.textContent = new Date().getFullYear(); });
setLang(first);
$$("[data-in],[data-lines]").forEach(e => { const w = e.tagName === "FIGURE" ? e.parentNode : e; w._in = e; seen.observe(w); }); // a hidden picture is clipped to nothing, so watch the box around it
frame();
})();
