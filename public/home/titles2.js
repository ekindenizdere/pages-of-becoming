// Two section titles built from the same glyph outlines as Eli's others (cap height = 200 units):
//   [data-compress] "Aphorisms": the word arrives loose, its letters spread wide, and snaps tight,
//                   the way an aphorism squeezes a thought into one line. Hovering loosens it around the pointer.
//   [data-flap]     "Stories": a split-flap departure board. Each letter runs through other letters
//                   (top half folds down, bottom half folds open) until it lands; hovering flips a letter again.
// Solid ink only, no outlines, so neither reads like "Articles" or the old pen title.
/* global GLYPHS, LAB */
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const INK = "#0b0b0c", PAPER = "#fafaf7";
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    if (parent) parent.appendChild(e);
    return e;
  };
  const motion = () => (window.LAB ? LAB.motion : !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sizeByCap = (stage, VW, S) => {
    const set = () => { const cap = Math.min(46, stage.parentElement.clientWidth * 0.1); stage.style.width = `${(VW * cap) / S}px`; stage.style.maxWidth = "100%"; };
    set(); new ResizeObserver(set).observe(stage.parentElement);
  };
  const plain = (stage, W, text) => {
    if (![...text].some((c) => c.trim() && W.reg.charToGlyph(c).index === 0)) return false;
    const capH = (W.reg.tables.os2.sCapHeight || W.reg.ascender * 0.7) / W.reg.unitsPerEm;
    const set = () => { stage.style.fontSize = `${Math.min(46, stage.parentElement.clientWidth * 0.1) / capH}px`; };
    Object.assign(stage.style, { fontFamily: "var(--font-display)", fontWeight: "var(--display-weight)", lineHeight: "1.1", color: "var(--ink)" });
    stage.textContent = text; set(); new ResizeObserver(set).observe(stage.parentElement); return true;
  };
  const onView = (stage, fn) => new IntersectionObserver((e, io) => { if (e[0].isIntersecting) { io.disconnect(); setTimeout(fn, 250); } }, { threshold: 0.6 }).observe(stage);

  // ─────────────── "Aphorisms": compression ───────────────
  const compressTitle = async (stage, text) => {
    const W = await GLYPHS.word(GLYPHS.DISPLAY, text), S = W.S, L = W.glyphs, n = L.length, pad = 30;
    if (plain(stage, W, text)) return;
    const VW = W.width + pad * 2;
    sizeByCap(stage, VW, S);
    const svg = el("svg", { viewBox: `${-pad} 0 ${VW} ${W.height}`, "aria-hidden": "true", width: "100%", overflow: "visible" }, stage);
    const items = L.map((g) => ({ g, node: el("path", { d: g.d, fill: INK }, svg), off: 0, v: 0 }));
    // the loose state fits the free width to the right of the word, so nothing ever overflows the page
    const looseGap = () => {
      const room = stage.parentElement.clientWidth / (stage.clientWidth / VW) - VW;
      return clamp(room / (n - 1), 0, S * 0.55);
    };
    const draw = () => items.forEach((it) => it.node.setAttribute("transform", `translate(${it.off.toFixed(2)} 0)`));
    if (!motion()) return;
    let spread = 1, target = 1, hover = null;
    const gap0 = looseGap();
    items.forEach((it, i) => { it.off = i * gap0; });
    draw();
    // a spring per letter: it overshoots a hair when it snaps, then rests
    const tick = () => {
      const gap = looseGap();
      let moving = false;
      items.forEach((it, i) => {
        let goal = i * gap * spread;
        if (hover !== null) {
          const mid = (it.g.x + it.g.adv / 2);
          const d = mid - hover;
          goal += Math.sign(d) * S * 0.28 * Math.exp(-(d * d) / (2 * (S * 0.9) ** 2));
        }
        it.v = (it.v + (goal - it.off) * 0.16) * 0.72;
        it.off += it.v;
        if (Math.abs(it.v) > 0.05 || Math.abs(goal - it.off) > 0.05) moving = true;
      });
      draw();
      if (moving || spread !== target) requestAnimationFrame(tick); else running = false;
      spread += (target - spread) * 0.07; if (Math.abs(target - spread) < 0.001) spread = target;
    };
    let running = false;
    const run = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
    onView(stage, () => { target = 0; run(); });
    stage.addEventListener("pointermove", (e) => {
      const m = svg.getScreenCTM(); if (!m) return;
      hover = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()).x; run();
    });
    stage.addEventListener("pointerleave", () => { hover = null; run(); });
  };

  // ─────────────── "Stories": departure board ───────────────
  const flapTitle = async (stage, text) => {
    const W = await GLYPHS.word(GLYPHS.DISPLAY, text), S = W.S, L = W.glyphs, pad = 30;
    if (plain(stage, W, text)) return;
    const VW = W.width + pad * 2, VH = W.height;
    sizeByCap(stage, VW, S);
    const svg = el("svg", { viewBox: `${-pad} 0 ${VW} ${VH}`, "aria-hidden": "true", width: "100%" }, stage);
    const defs = el("defs", {}, svg);
    const MID = W.baseline - S / 2;           // the split runs through the middle of the capitals
    const POOL = "ABCDEFGHIJKLMNOPRSTUVWYZ";  // what flips past (all capitals, like a real board)
    const uid = Math.random().toString(36).slice(2, 7);
    const cells = L.map((g, i) => {
      const x0 = g.x - 4, w = g.adv + 8;
      const top = el("clipPath", { id: `ft${uid}${i}` }, defs); el("rect", { x: x0, y: -VH, width: w, height: MID + VH }, top);
      const bot = el("clipPath", { id: `fb${uid}${i}` }, defs); el("rect", { x: x0, y: MID, width: w, height: VH * 2 }, bot);
      const grp = el("g", {}, svg);
      // four half-letters: the next one waiting behind, the current one folding over it
      const mk = (clip) => el("path", { d: "", fill: INK, "clip-path": `url(#${clip})` }, grp);
      const nextTop = mk(`ft${uid}${i}`), curBot = mk(`fb${uid}${i}`), curTop = mk(`ft${uid}${i}`), nextBot = mk(`fb${uid}${i}`);
      const hit = el("rect", { x: g.x, y: 0, width: g.adv, height: VH, fill: "transparent" }, grp);
      return { g, nextTop, curBot, curTop, nextBot, hit, cx: g.x + g.adv / 2, busy: false };
    });
    const seam = el("line", { x1: -pad, x2: W.width + pad, y1: MID, y2: MID, stroke: PAPER, "stroke-width": 3, opacity: 0 }, svg);
    // a letter centred on its cell, at the title's size
    const shape = (cell, ch) => {
      if (ch === cell.g.ch) return cell.g.d;
      const q = GLYPHS.layout(W.reg, ch, 0, W.baseline, W.size)[0];
      return GLYPHS.layout(W.reg, ch, cell.cx - q.adv / 2, W.baseline, W.size)[0].d;
    };
    const fold = (node, k) => node.setAttribute("transform", `translate(0 ${MID}) scale(1 ${k.toFixed(3)}) translate(0 ${-MID})`);
    const show = (cell, d) => { [cell.curTop, cell.curBot].forEach((p) => { p.setAttribute("d", d); fold(p, 1); }); [cell.nextTop, cell.nextBot].forEach((p) => p.setAttribute("d", "")); };

    // one flip, cur → next, in `ms`
    const flip = (cell, d, ms) => new Promise((done) => {
      cell.nextTop.setAttribute("d", d); cell.nextBot.setAttribute("d", d); fold(cell.nextBot, 0);
      const t0 = performance.now();
      const f = (now) => {
        const k = clamp((now - t0) / ms);
        if (k < 0.5) { fold(cell.curTop, 1 - k * 2); } else { fold(cell.curTop, 0); fold(cell.nextBot, (k - 0.5) * 2); }
        if (k < 1) return requestAnimationFrame(f);
        show(cell, d); done();
      };
      requestAnimationFrame(f);
    });
    const spin = async (cell, flips, ms) => {
      cell.busy = true;
      for (let j = 0; j < flips; j++) await flip(cell, shape(cell, POOL[Math.floor(Math.random() * POOL.length)]), ms);
      await flip(cell, cell.g.d, ms * 1.4);
      cell.busy = false;
    };

    cells.forEach((c) => show(c, c.g.d));
    if (!motion()) return;
    cells.forEach((c) => show(c, ""));
    onView(stage, async () => {
      seam.setAttribute("opacity", 1);
      // letters further right flip longer, so the word settles left to right like a board updating
      await Promise.all(cells.map((c, i) => spin(c, 4 + i * 2, 70)));
      const t0 = performance.now();
      const fade = (now) => { const k = clamp((now - t0) / 600); seam.setAttribute("opacity", 1 - k); if (k < 1) requestAnimationFrame(fade); };
      requestAnimationFrame(fade);
    });
    cells.forEach((c) => c.hit.addEventListener("pointerenter", async () => {
      if (c.busy || !motion()) return;
      seam.setAttribute("opacity", 0.9);
      await spin(c, 3, 60);
      if (!cells.some((x) => x.busy)) seam.setAttribute("opacity", 0);
    }));
  };

  (async () => {
    await document.fonts.ready;
    document.querySelectorAll("[data-compress]").forEach((n) => compressTitle(n, n.dataset.compress));
    document.querySelectorAll("[data-flap]").forEach((n) => flapTitle(n, n.dataset.flap));
  })();
})();
