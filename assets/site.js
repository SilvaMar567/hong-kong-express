/* Hong Kong Express: language switch, ink hero, the Menu Drum, small details. */
(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const tri = (en, hk, cn) => `<span data-l="en">${en}</span><span data-l="hk" lang="zh-Hant">${hk}</span><span data-l="cn" lang="zh-Hans">${cn}</span>`;

  /* ---------- language ---------- */
  const LANGS = { en: 'en', hk: 'zh-Hant', cn: 'zh-Hans' };
  const syncLangButtons = () => $$('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setLang === root.dataset.lang)));
  const setLang = (l) => {
    if (!LANGS[l]) return;
    root.dataset.lang = l;
    root.lang = LANGS[l];
    try { localStorage.setItem('hkx-lang', l); } catch (e) { /* private mode */ }
    syncLangButtons();
    window.ScrollTrigger?.refresh();
  };
  syncLangButtons();
  $$('[data-set-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.setLang)));

  /* ---------- ready (loader out) ---------- */
  let readyDone = false;
  const ready = () => { if (readyDone) return; readyDone = true; root.classList.add('is-ready'); document.dispatchEvent(new Event('hkx:ready')); };
  const t0 = performance.now();
  (document.fonts?.ready || Promise.resolve()).then(() => setTimeout(ready, Math.max(0, 700 - (performance.now() - t0))));
  setTimeout(ready, 1600);

  /* ---------- open now (Ottawa time, 11:00–21:00 daily) ---------- */
  const ottawa = () => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    const get = (t) => p.find((x) => x.type === t)?.value;
    const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { dow, mins: +get('hour') * 60 + +get('minute') };
  };
  const now = ottawa();
  const open = now.mins >= 660 && now.mins < 1260;
  const openEl = $('[data-open-now]');
  if (openEl) {
    openEl.innerHTML = open
      ? tri('Open now, until 9 pm', '營業中，至 21:00', '营业中，至 21:00')
      : tri('Closed now, opens 11 am', '已打烊，11:00 開門', '已打烊，11:00 开门');
    openEl.classList.toggle('is-open', open);
  }
  $$('.hours__list li').forEach((li) => li.classList.toggle('is-today', +li.dataset.dow === now.dow));

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  const hasGsap = () => window.gsap && window.ScrollTrigger;
  const boot = () => {
    if (hasGsap()) gsap.registerPlugin(ScrollTrigger);
    if (!reduced && window.Lenis) {
      lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
      if (hasGsap()) {
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((t) => lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
      } else {
        const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
      }
    }
    initDrum();
    initInk();
    initGallery();
  };
  const scrollToY = (y, dur = 1.1) => (lenis ? lenis.scrollTo(y, { duration: dur }) : window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }));
  const scrollToEl = (el, offset = 0) => scrollToY(el.getBoundingClientRect().top + window.scrollY + offset);
  // shared with extras.js
  window.hkx = Object.assign(window.hkx || {}, {
    jumpTo: (y) => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); },
    scrollToEl,
  });

  /* anchor links */
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    if (a.dataset.jump || a.dataset.dish) return; // handled by the drum
    const id = a.getAttribute('href').slice(1);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    scrollToEl(el, id === 'top' ? -9999 : 0);
    history.replaceState(null, '', '#' + id);
  }));

  /* ---------- nav + dock ---------- */
  const nav = $('.nav');
  const dock = $('.dock');
  const foot = $('.foot');
  let lastY = 0;
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-solid', y > 40);
    if (dock && foot) dock.classList.toggle('is-hidden', foot.getBoundingClientRect().top < innerHeight - 40);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- reveals ---------- */
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el) => io.observe(el));

  /* ---------- reviews reel: drag to scroll ---------- */
  const reel = $('.reel');
  if (reel) {
    let down = false, sx = 0, sl = 0, moved = false;
    reel.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = reel.scrollLeft; reel.classList.add('is-drag'); });
    addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 3) moved = true; reel.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { down = false; reel.classList.remove('is-drag'); });
    reel.addEventListener('click', (e) => { if (moved) e.preventDefault(); }, true);
    reel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') reel.scrollBy({ left: 320, behavior: 'smooth' });
      if (e.key === 'ArrowLeft') reel.scrollBy({ left: -320, behavior: 'smooth' });
    });
    reel.setAttribute('data-lenis-prevent-horizontal', '');
  }

  /* ---------- gallery: columns drift at different speeds ---------- */
  function initGallery() {
    if (reduced || !window.gsap || !window.ScrollTrigger) return;
    gsap.matchMedia().add('(min-width: 761px)', () => {
      $$('.shot').forEach((s, k) => {
        const speed = [0.6, -0.4, 1, -0.2][k % 4];
        gsap.fromTo(s, { y: 70 * speed }, { y: -70 * speed, ease: 'none', scrollTrigger: { trigger: '.gallery__grid', start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
      });
    });
  }

  /* ---------- the Menu Drum ---------- */
  function initDrum() {
    const drum = $('.drum');
    if (!drum) return;
    const stage = $('.drum__stage', drum);
    const ring = $('.drum__ring', drum);
    const panels = $$('.panel', ring);
    const tabs = $$('.tab', drum);
    const flatBtn = $('.drum__flat', drum);
    const tabBar = $('.tabs', drum);
    const N = panels.length;
    let st = null, R = 0, stepDeg = 360 / N, cur = 0, target = 0, active = -1, on = false;

    const setActive = (i) => {
      if (i === active) return;
      active = i;
      const g = panels[i]?.dataset.group;
      tabs.forEach((t) => {
        const is = t.dataset.group === g;
        t.classList.toggle('is-active', is);
        t.setAttribute('aria-selected', String(is));
        // slide only the tab bar; never scrollIntoView (it would move the page)
        if (is && tabBar.scrollWidth > tabBar.clientWidth) tabBar.scrollTo({ left: t.offsetLeft - (tabBar.clientWidth - t.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
      });
    };

    const measure = () => {
      if (!on) return;
      const w = panels[0].offsetWidth;
      R = (w / 2) / Math.tan(Math.PI / N) + 20;
      panels.forEach((p, i) => { p.style.transform = `rotateY(${i * stepDeg}deg) translateZ(${R}px)`; });
      panels.forEach((p) => { const inner = p.querySelector(".panel__inner"); inner.classList.remove("is-scroll"); inner.removeAttribute("data-lenis-prevent"); if (inner.scrollHeight > inner.clientHeight + 2) { inner.classList.add("is-scroll"); inner.setAttribute("data-lenis-prevent", ""); } });
      render(true);
    };

    const render = (force) => {
      ring.style.transform = `translateZ(${-R}px) rotateY(${-cur * stepDeg}deg)`;
      panels.forEach((p, i) => {
        let d = Math.abs(i - cur);
        d = Math.min(d, N - d);
        const o = d > 2.7 ? 0 : clamp(1 - d * 0.3, 0, 1);
        p.style.opacity = o.toFixed(3);
        p.style.visibility = o === 0 ? 'hidden' : 'visible';
        p.style.setProperty('--shade', Math.min(0.72, d * 0.36).toFixed(3));
        const front = d < 0.5;
        if (front !== p.classList.contains('is-front') || force) {
          p.classList.toggle('is-front', front);
          p.setAttribute('aria-hidden', String(!front));
        }
      });
      setActive(clamp(Math.round(cur), 0, N - 1));
    };

    const tick = () => {
      const diff = target - cur;
      if (Math.abs(diff) < 0.0004) { if (cur !== target) { cur = target; render(); } return; }
      cur += diff * (1 - Math.pow(0.87, gsap.ticker.deltaRatio(60)));
      render();
    };

    const enable = () => {
      if (on || !hasGsap()) return;
      on = true;
      drum.classList.add('is-drum');
      measure();
      st = ScrollTrigger.create({
        trigger: drum,
        start: 'top top',
        end: () => '+=' + Math.round((N - 1) * innerHeight * 0.42),
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: measure,
        onUpdate: (s) => { target = s.progress * (N - 1); },
        onToggle: (s) => dock?.classList.toggle("is-hidden-drum", s.isActive),
        snap: { snapTo: 1 / (N - 1), duration: { min: 0.2, max: 0.6 }, delay: 0.1, ease: 'power2.inOut' },
      });
      target = st.progress * (N - 1);
      cur = target;
      gsap.ticker.add(tick);
      render(true);
      ScrollTrigger.refresh();
    };

    const disable = () => {
      if (!on) return;
      on = false;
      gsap.ticker.remove(tick);
      st?.kill(true);
      st = null;
      drum.classList.remove('is-drum');
      ring.style.transform = '';
      panels.forEach((p) => { p.style.transform = ''; p.style.opacity = ''; p.style.visibility = ''; p.style.removeProperty('--shade'); p.classList.remove('is-front'); p.removeAttribute('aria-hidden'); });
      ScrollTrigger.refresh();
    };

    const goTo = (i) => {
      i = clamp(i, 0, N - 1);
      if (on && st) scrollToY(st.start + (i / (N - 1)) * (st.end - st.start) + 1, 1.2);
      else scrollToEl(panels[i], -140);
    };

    tabs.forEach((t) => t.addEventListener('click', () => goTo(+t.dataset.to)));
    $$('[data-jump]').forEach((a) => a.addEventListener('click', (e) => {
      const tab = tabs.find((t) => t.dataset.group === a.dataset.jump);
      if (!tab) return;
      e.preventDefault();
      goTo(+tab.dataset.to + (+a.dataset.offset || 0));
    }));
    // delegated, so links added later (the order picker) work too
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-dish]');
      if (!a) return;
      const row = $(`.dish[data-no="${a.dataset.dish}"]`);
      const panel = row?.closest('.panel');
      if (!panel) return;
      e.preventDefault();
      goTo(+panel.dataset.i);
      row.classList.remove('is-flash');
      setTimeout(() => row.classList.add('is-flash'), 900);
      setTimeout(() => row.classList.remove('is-flash'), 3400);
    });
    window.hkx = Object.assign(window.hkx || {}, { goTo, panelCount: N });
    stage.addEventListener('keydown', (e) => {
      if (!on) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goTo(active + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goTo(active - 1); }
    });
    flatBtn?.addEventListener('click', () => {
      const flat = flatBtn.getAttribute('aria-pressed') !== 'true';
      flatBtn.setAttribute('aria-pressed', String(flat));
      const top = drum.getBoundingClientRect().top + window.scrollY;
      if (flat) disable(); else enable();
      window.scrollTo(0, top);
      lenis?.scrollTo(top, { immediate: true });
    });
    addEventListener('resize', () => { if (on) measure(); });

    if (reduced || !hasGsap()) { setActive(0); if (flatBtn) flatBtn.hidden = true; return; }
    enable();
  }

  /* ---------- hero ink: the cover's orange marbling, drawn live ---------- */
  function initInk() {
    const cv = $('.hero__ink');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, visible = true, t = 0;
    const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    const LINES = 26;
    const seeds = Array.from({ length: LINES }, (_, i) => ({
      ph: Math.random() * Math.PI * 2,
      k: 1.6 + Math.random() * 1.6,
      a: 0.6 + Math.random() * 0.8,
      w: i % 5 === 0 ? 7 : i % 3 === 0 ? 3.5 : 1.4,
      fill: i % 4 === 1,
    }));
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const yAt = (i, x, time) => {
      const s = seeds[i];
      const u = x / W;
      const base = H * (0.98 - 0.32 * Math.pow(u, 1.3)) + i * (H * 0.012) - H * 0.05;
      let y = base
        + Math.sin(u * s.k * 3.2 + time * 0.35 + s.ph) * 18 * s.a
        + Math.sin(u * 9.0 - time * 0.22 + i * 0.4) * 7
        + Math.sin(u * 2.1 + time * 0.12 + i * 0.13) * 26;
      const dx = x - ptr.x, dy = y - ptr.y;
      const f = Math.exp(-(dx * dx + dy * dy) / (2 * 140 * 140));
      y += f * 46 * (dy >= 0 ? 1 : -1);
      return y;
    };
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const STEP = Math.max(8, W / 140);
      for (let i = 0; i < LINES; i++) {
        const s = seeds[i];
        const alpha = 0.18 + 0.5 * (1 - i / LINES);
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += STEP) { const y = yAt(i, x, t); x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        if (s.fill && i + 1 < LINES) {
          for (let x = W + 20; x >= -20; x -= STEP) ctx.lineTo(x, yAt(i + 1, x, t) - 2);
          ctx.closePath();
          ctx.fillStyle = `rgba(232,116,42,${alpha * 0.55})`;
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(232,116,42,${alpha})`;
          ctx.lineWidth = s.w;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }
      // fade the left/top so the logo and copy sit on black
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(13,12,11,1)');
      g.addColorStop(0.5, 'rgba(13,12,11,.65)');
      g.addColorStop(1, 'rgba(13,12,11,0)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    };
    const loop = () => {
      if (visible) {
        t += 1 / 60;
        ptr.x += (ptr.tx - ptr.x) * 0.08;
        ptr.y += (ptr.ty - ptr.y) * 0.08;
        draw();
      }
      if (!reduced) requestAnimationFrame(loop);
    };
    size();
    addEventListener('resize', size);
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; if (ptr.x < -999) { ptr.x = ptr.tx; ptr.y = ptr.ty; } });
    hero.addEventListener('pointerleave', () => { ptr.tx = -9999; ptr.ty = -9999; });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(cv);
    if (reduced) { draw(); return; }
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
