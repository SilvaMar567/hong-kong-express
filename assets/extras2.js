/* Hong Kong Express extras 2: Cut Fruit rail, Corner Shelf, Front Door fog. GSAP optional. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* ---------- 1. Cut Fruit ---------- */
  const fruit = $('.fruit');
  if (fruit) {
    const rail = $('.fruit__rail', fruit);
    const track = $('.fruit__track', fruit);
    const cards = $$('.fc', fruit);
    let live = false, raf = 0, last = -1;

    const measure = () => {
      const mid = innerWidth / 2, reach = Math.max(260, innerWidth * 0.32);
      let best = 0, bestD = Infinity;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        const o = Math.max(0, 1 - d / reach);
        c.style.setProperty('--open', (o * o * (3 - 2 * o)).toFixed(3));
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best !== last) {
        last = best;
        fruit.style.setProperty('--active', `var(--${fruit.dataset.mode === 'm' ? 'sm' : 'sl'}-${best})`);
      }
    };
    const loop = () => { measure(); raf = live ? requestAnimationFrame(loop) : 0; };
    if (!reduced) {
      new IntersectionObserver(([e]) => {
        live = e.isIntersecting;
        if (live && !raf) raf = requestAnimationFrame(loop);
      }).observe(fruit);
    }

    $$('.fruit__mode', fruit).forEach((b) => b.addEventListener('click', () => {
      fruit.dataset.mode = b.dataset.mode;
      $$('.fruit__mode', fruit).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      last = -1; measure();
    }));

    // wide screens: pin and move the row sideways with scroll
    const pinIt = () => {
      if (!window.gsap || !window.ScrollTrigger || reduced) return;
      gsap.registerPlugin(ScrollTrigger);
      gsap.matchMedia().add('(min-width: 901px)', () => {
        fruit.classList.add('is-pinned');
        rail.setAttribute('tabindex', '-1');
        const dist = () => Math.max(0, track.scrollWidth - innerWidth);
        const tw = gsap.to(track, {
          x: () => -dist(), ease: 'none',
          scrollTrigger: { trigger: fruit, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 },
        });
        return () => { fruit.classList.remove('is-pinned'); rail.setAttribute('tabindex', '0'); tw.scrollTrigger?.kill(); tw.kill(); gsap.set(track, { clearProps: 'transform' }); };
      });
      ScrollTrigger.refresh();
    };
    if (document.readyState === 'complete') pinIt(); else addEventListener('load', pinIt, { once: true });

    // keyboard on the native rail
    rail.addEventListener('keydown', (e) => {
      if (fruit.classList.contains('is-pinned')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        rail.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * cards[0].offsetWidth, behavior: reduced ? 'auto' : 'smooth' });
      }
    });
    rail.setAttribute('data-lenis-prevent-horizontal', '');
    measure();
  }

  /* ---------- 2. Corner Shelf ---------- */
  const shop = $('.shop');
  if (shop) {
    const skus = $$('.sku', shop);
    const tags = $$('.shop__tag', shop);
    const pick = (cat, from) => {
      shop.classList.toggle('has-pick', !!cat);
      skus.forEach((s) => { s.classList.toggle('is-cat', s.dataset.cat === cat); s.classList.toggle('is-on', s === from); s.setAttribute('aria-pressed', String(s === from)); });
      tags.forEach((t) => t.classList.toggle('is-on', t.dataset.cat === cat));
    };
    skus.forEach((s) => {
      s.setAttribute('aria-pressed', 'false');
      s.addEventListener('click', () => pick(s.classList.contains('is-on') ? null : s.dataset.cat, s.classList.contains('is-on') ? null : s));
      if (fine) s.addEventListener('mouseenter', () => { if (!shop.querySelector('.sku.is-on')) tags.forEach((t) => t.classList.toggle('is-on', t.dataset.cat === s.dataset.cat)); });
    });
    tags[0]?.classList.add('is-on');
    const caseEl = $('.shelf__case', shop);
    if (fine && !reduced && caseEl) {
      shop.addEventListener('pointermove', (e) => {
        const r = caseEl.getBoundingClientRect();
        caseEl.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 8 + 'deg');
        caseEl.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 4 + 'deg');
      });
      shop.addEventListener('pointerleave', () => { caseEl.style.setProperty('--ry', '0deg'); caseEl.style.setProperty('--rx', '0deg'); });
    }
  }

  /* ---------- 3. Front Door fog ---------- */
  const door = $('.door');
  const cv = door && $('.door__fog', door);
  if (door && cv && !reduced) {
    const ctx = cv.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let W = 0, H = 0, running = false, cleared = false, demoDone = false, prev = null;
    const fog = css('--fog') || 'rgb(216,210,200)';
    const paint = (a = 1) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a;
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    };
    const grain = () => { // droplets so the fog reads as condensation, not a flat panel
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < W * H / 900; i++) {
        ctx.globalAlpha = 0.05 + Math.random() * 0.12;
        ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, 0.6 + Math.random() * 1.8, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const size = () => {
      const r = cv.getBoundingClientRect();
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(); grain();
    };
    const brush = Math.max(34, Math.min(56, innerWidth / 26));
    const wipe = (x, y) => {
      ctx.globalCompositeOperation = 'destination-out';
      const steps = prev ? Math.ceil(Math.hypot(x - prev[0], y - prev[1]) / (brush / 4)) : 1;
      for (let i = 1; i <= steps; i++) {
        const px = prev ? prev[0] + ((x - prev[0]) * i) / steps : x, py = prev ? prev[1] + ((y - prev[1]) * i) / steps : y;
        const g = ctx.createRadialGradient(px, py, 0, px, py, brush);
        g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(0.6, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, brush, 0, 7); ctx.fill();
      }
      prev = [x, y];
    };
    // the fog slowly comes back, like breath on a cold window
    let t0 = 0;
    const tick = (t) => {
      if (!running) return;
      if (t - t0 > 120) { t0 = t; if (!cleared) paint(0.012); }
      requestAnimationFrame(tick);
    };
    const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons || e.pressure) wipe(...local(e)); });
    cv.addEventListener('pointerdown', (e) => { prev = null; wipe(...local(e)); });
    cv.addEventListener('pointerleave', () => { prev = null; });
    cv.addEventListener('pointerup', () => { prev = null; });

    // a demo stroke on first view, so people see the glass can be wiped
    const demo = () => {
      if (demoDone) return; demoDone = true;
      const pts = []; const n = 46;
      for (let i = 0; i <= n; i++) { const k = i / n; pts.push([W * (0.12 + 0.76 * k), H * (0.62 + Math.sin(k * Math.PI * 3) * 0.1)]); }
      let i = 0; prev = null;
      const step = () => { if (i < pts.length) { wipe(...pts[i++]); setTimeout(step, 16); } else prev = null; };
      step();
    };
    $('.door__clear', door)?.addEventListener('click', () => { cleared = true; door.classList.add('is-clear'); });

    new IntersectionObserver(([e]) => {
      running = e.isIntersecting;
      if (running) { if (!W) size(); requestAnimationFrame(tick); setTimeout(demo, 500); }
    }, { threshold: 0.35 }).observe(cv);
    let rw = innerWidth;
    addEventListener('resize', () => { if (Math.abs(innerWidth - rw) > 40) { rw = innerWidth; if (W) size(); } });
  }
})();
