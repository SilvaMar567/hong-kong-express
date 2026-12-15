/* Hong Kong Express extras: menu filters, order picker, bubble tea colours, map, house-picks strip,
   section curtain and magnetic buttons. Needs site.js (window.hkx); GSAP is optional. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const G = () => window.gsap;
  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  const tri = (en, hk, cn) => `<span data-l="en">${en}</span><span data-l="hk" lang="zh-Hant">${hk}</span><span data-l="cn" lang="zh-Hans">${cn}</span>`;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  /* ---------- 1. menu filters ---------- */
  const filterBtns = $$('.filter');
  const rows = $$('.drum .dish[data-no]');
  const countEl = $('.filters__count');
  const applyFilters = () => {
    const keys = filterBtns.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.f);
    let n = 0;
    rows.forEach((r) => {
      const ok = keys.every((k) => r.hasAttribute('data-' + k));
      r.classList.toggle('is-dim', keys.length > 0 && !ok);
      if (ok) n++;
    });
    $$('.drum .panel').forEach((p) => {
      const has = p.querySelector('.dish[data-no]');
      p.classList.toggle('is-quiet', keys.length > 0 && !!has && !p.querySelector('.dish[data-no]:not(.is-dim)'));
    });
    $('.drum')?.classList.toggle('is-filtered', keys.length > 0);
    if (countEl) countEl.innerHTML = keys.length ? tri(`${n} dishes`, `${n} 道菜`, `${n} 道菜`) : '';
    return keys.length;
  };
  filterBtns.forEach((b) => b.addEventListener('click', () => {
    b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    if (!applyFilters()) return;
    // if the page in front has nothing left, turn to the first page that does
    const front = $('.panel.is-front');
    if (front && front.classList.contains('is-quiet') || front && !front.querySelector('.dish[data-no]')) {
      const next = $$('.drum .panel').find((p) => p.querySelector('.dish[data-no]:not(.is-dim)'));
      if (next) window.hkx?.goTo?.(+next.dataset.i);
    }
  }));

  /* ---------- 2. order picker ---------- */
  const dataEl = $('#dish-data');
  const picker = $('.picker');
  if (dataEl && picker) {
    const data = JSON.parse(dataEl.textContent);
    const state = { size: null, heat: null, diet: null };
    let seed = 0;
    const POOLS = {
      light: ['starters', 'noodle-soup'],
      meal: ['combos', 'rice-noodles', 'noodle-soup'],
      share: ['seafood', 'beef', 'chicken', 'pork', 'tofu-veg', 'rice-noodles'],
    };
    const rand = (n) => { const x = Math.sin((String(n).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + seed * 977) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const dietOk = (d) => state.diet === 'halal' ? d.h : state.diet === 'veg' ? d.v : true;
    const heatOk = (d, strict) => {
      if (state.heat === 'none') return d.s === 0;
      if (!strict) return true;
      return state.heat === 'some' ? d.s === 1 : d.s >= 1;
    };
    const score = (d) => d.r * 3 + (state.heat === 'hot' && d.s === 2 ? 2 : 0) + (state.heat === 'some' && d.s === 1 ? 2 : 0) + rand(d.n) * 2.5;
    const choose = () => {
      const tiers = [
        (d) => POOLS[state.size].includes(d.c) && dietOk(d) && heatOk(d, true),
        (d) => POOLS[state.size].includes(d.c) && dietOk(d) && heatOk(d, false),
        (d) => dietOk(d) && heatOk(d, true),
        (d) => dietOk(d) && heatOk(d, false),
      ];
      const out = [];
      const usedCat = new Set();
      for (const test of tiers) {
        const cand = data.filter((d) => test(d) && !out.includes(d)).sort((a, b) => score(b) - score(a));
        // first pass: one per category, second pass: anything
        for (const d of cand) { if (out.length < 3 && !usedCat.has(d.c)) { out.push(d); usedCat.add(d.c); } }
        for (const d of cand) { if (out.length < 3 && !out.includes(d)) out.push(d); }
        if (out.length >= 3) break;
      }
      return out;
    };
    const chili = '<svg class="ico-chili" viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 2.2c.9.3 1.4 1 1.5 1.9M11.7 4.3c1.6 1.4 1.4 4.3-.6 6.6-2 2.4-5.4 3.6-8.4 3.1 2.6-1 4.2-2.8 5.3-5.1.7-1.4 1.6-3.6 3.7-4.6z"/></svg>';
    const slip = (d, i) => {
      const price = d.p || (d.c === 'combos' ? '14.49' : '');
      const tags = (d.h ? `<i class="tag tag--halal">${tri('Halal', '清真', '清真')}</i>` : '') + (d.s ? `<i class="tag tag--hot">${chili.repeat(d.s)}</i>` : '') + (d.r ? `<span class="slip__pick">${tri('House pick', '店家推介', '店家推介')}</span>` : '');
      return `<li class="slip slip--${i}">
        <span class="slip__no">${esc(d.n)}</span>
        <span class="slip__name"><b>${tri(esc(d.en), esc(d.hk), esc(d.cn))}</b><small><span data-l="en" lang="zh-Hant">${esc(d.hk)}</span><span data-l="hk">${esc(d.en)}</span><span data-l="cn">${esc(d.en)}</span></small></span>
        <span class="slip__meta">${tags}<span class="slip__price">$${esc(price)}</span></span>
        <a class="link slip__find" href="#menu" data-dish="${esc(d.n)}">${tri('Find it on the menu', '在菜單中查看', '在菜单中查看')}</a>
      </li>`;
    };
    const render = () => {
      const done = state.size && state.heat && state.diet;
      $('.picker__wait', picker).hidden = !!done;
      $('.picker__more', picker).hidden = !done;
      const setEl = $('.picker__set', picker);
      const list = $('.slips', picker);
      if (!done) { list.innerHTML = ''; setEl.hidden = true; return; }
      list.innerHTML = choose().map(slip).join('');
      const showSet = state.size === 'share' && state.diet !== 'veg';
      setEl.hidden = !showSet;
      if (showSet) {
        setEl.innerHTML = state.diet === 'halal'
          ? `${tri('Feeding a table? Dinner for 2 (A, B, C), for 4 (B) and for 6 (A) are all halal, from $37.95.', '一桌人？二人餐 A、B、C，四人餐 B 及六人餐 A 全清真，$37.95 起。', '一桌人？二人餐 A、B、C，四人餐 B 及六人餐 A 全清真，$37.95 起。')} <a class="link" href="#menu" data-jump-late="dinners">${tri('See dinner sets', '看家庭套餐', '看家庭套餐')}</a>`
          : `${tri('Feeding a table? Dinner sets for 2, 4 or 6 start at $37.95.', '一桌人？二人、四人、六人套餐 $37.95 起。', '一桌人？二人、四人、六人套餐 $37.95 起。')} <a class="link" href="#menu" data-jump-late="dinners">${tri('See dinner sets', '看家庭套餐', '看家庭套餐')}</a>`;
      }
      if (G() && !reduced) G().from($$('.slip', list), { y: 40, rotation: (i) => [-4, 3, -2][i], opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' });
    };
    $$('.pick-q', picker).forEach((fs) => $$('.pill', fs).forEach((b) => b.addEventListener('click', () => {
      $$('.pill', fs).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      state[fs.dataset.q] = b.dataset.v;
      seed = 0;
      render();
    })));
    $('.picker__again', picker).addEventListener('click', () => { seed++; render(); });
    // dinner-set link inside the picker: same as the tabs
    picker.addEventListener('click', (e) => {
      const a = e.target.closest('[data-jump-late]');
      if (!a) return;
      const tab = $(`.tab[data-group="${a.dataset.jumpLate}"]`);
      if (!tab) return;
      e.preventDefault();
      window.hkx?.goTo ? window.hkx.goTo(+tab.dataset.to) : tab.click();
    });
  }

  /* ---------- 3. bubble tea colours ---------- */
  const tea = $('.tea');
  if (tea) {
    const btns = $$('.flavour', tea);
    const names = $$('.tea__name', tea);
    const cup = $('.tea__cup svg', tea);
    btns.forEach((b, i) => b.addEventListener('click', () => {
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      names.forEach((n) => n.classList.toggle('is-on', +n.dataset.i === i));
      tea.style.setProperty('--tea', b.dataset.tea);
      if (!reduced) { tea.classList.remove('is-pour'); void tea.offsetWidth; tea.classList.add('is-pour'); }
    }));
    if (fine && !reduced && G()) {
      const rot = G().quickTo(cup, 'rotation', { duration: 0.8, ease: 'power3.out' });
      const ty = G().quickTo(cup, 'y', { duration: 0.8, ease: 'power3.out' });
      tea.addEventListener('pointermove', (e) => {
        const r = tea.getBoundingClientRect();
        rot(((e.clientX - r.left) / r.width - 0.5) * 10);
        ty(((e.clientY - r.top) / r.height - 0.5) * 16);
      });
      tea.addEventListener('pointerleave', () => { rot(0); ty(0); });
    }
  }

  /* ---------- 4. map: list and dots light up together ---------- */
  const near = $('.near');
  if (near) {
    const hot = (k, on) => $$(`[data-k="${k}"]`, near).forEach((el) => el.classList.toggle('is-hot', on));
    $$('.near__list li', near).forEach((li) => {
      li.addEventListener('pointerenter', () => hot(li.dataset.k, true));
      li.addEventListener('pointerleave', () => hot(li.dataset.k, false));
    });
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { near.classList.add('is-drawn'); io.disconnect(); } }), { threshold: 0.3 });
    io.observe(near);
  }

  /* ---------- 5a. house picks strip moves with the scroll ---------- */
  const picks = $('.picks');
  if (picks && !reduced && window.gsap && window.ScrollTrigger) {
    const track = $('.picks__track', picks);
    gsap.fromTo(track, { x: 0 }, {
      x: () => -Math.max(0, track.scrollWidth - picks.clientWidth),
      ease: 'none',
      scrollTrigger: { trigger: picks, start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
    });
    picks.classList.add('is-scrub');
  }

  /* ---------- 5b. orange curtain between sections (nav links) ---------- */
  if (!reduced && window.gsap) {
    const cur = document.createElement('div');
    cur.className = 'curtain';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span>港味小廚</span>';
    document.body.appendChild(cur);
    let busy = false;
    document.addEventListener('click', (e) => {
      const a = e.target.closest('.nav__links a[href^="#"], .nav__brand[href^="#"]');
      if (!a || busy || e.metaKey || e.ctrlKey) return;
      const id = a.getAttribute('href').slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      busy = true;
      const x = e.clientX || innerWidth / 2, y = e.clientY || 0;
      gsap.timeline({ onComplete: () => { busy = false; gsap.set(cur, { clearProps: 'all' }); } })
        .set(cur, { display: 'grid', opacity: 1, clipPath: `circle(0% at ${x}px ${y}px)` })
        .to(cur, { clipPath: `circle(150% at ${x}px ${y}px)`, duration: 0.55, ease: 'power3.in' })
        .add(() => {
          const top = id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY;
          window.hkx?.jumpTo ? window.hkx.jumpTo(top) : scrollTo(0, top);
          history.replaceState(null, '', '#' + id);
          window.ScrollTrigger?.update();
        })
        .to(cur, { opacity: 0, duration: 0.5, ease: 'power2.out', delay: 0.08 });
    }, true);
  }

  /* ---------- 5c. magnetic buttons ---------- */
  if (fine && !reduced && window.gsap) {
    $$('.btn').filter((b) => !b.closest('.dock')).forEach((b) => {
      const qx = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' });
      const qy = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.25);
        qy((e.clientY - r.top - r.height / 2) * 0.35);
      });
      b.addEventListener('pointerleave', () => {
        gsap.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)', overwrite: true });
      });
    });
  }
})();
