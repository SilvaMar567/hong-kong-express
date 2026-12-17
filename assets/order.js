/* Hong Kong Express: takeout ordering (front end).
   The menu comes from assets/order-menu.json (built from the printed menu).
   Nothing is sent anywhere yet: LIVE is false, so placing an order shows a preview confirmation.
   To go live, replace sendOrder() with a call to the ordering backend (see the payload it receives). */
(() => {
  const LIVE = false;
  const PREP_MIN = 20; // minutes the kitchen needs, shown as "about 20 minutes"
  const OPEN = 11 * 60, CLOSE = 21 * 60, LAST = 20 * 60 + 45; // daily hours, last pickup slot 8:45 pm
  const HST = 0.13;
  const TIPS = [0, 10, 15, 18];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tri = (en, hk, cn = hk) => `<span data-l="en">${en}</span><span data-l="hk" lang="zh-Hant">${hk}</span><span data-l="cn" lang="zh-Hans">${cn}</span>`;
  const triO = (o) => tri(esc(o.en), esc(o.hk), esc(o.cn));
  const money = (c) => `$${(c / 100).toFixed(2)}`;
  const lang = () => root.dataset.lang || 'en';

  /* ---------- language ---------- */
  const LANGS = { en: 'en', hk: 'zh-Hant', cn: 'zh-Hans' };
  const syncLang = () => {
    $$('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setLang === lang())));
    $$('[data-ph-en]').forEach((el) => { el.placeholder = el.dataset[`ph${lang()[0].toUpperCase()}${lang().slice(1)}`] || el.dataset.phEn; });
  };
  $$('[data-set-lang]').forEach((b) => b.addEventListener('click', () => {
    root.dataset.lang = b.dataset.setLang;
    root.lang = LANGS[b.dataset.setLang];
    try { localStorage.setItem('hkx-lang', b.dataset.setLang); } catch (e) { /* private mode */ }
    syncLang();
    renderSlots(); // time labels change format
  }));
  syncLang();
  if (!LIVE) root.classList.add('is-preview');

  /* ---------- Ottawa clock ---------- */
  const ottawa = (offsetDays = 0) => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(Date.now() + offsetDays * 864e5));
    const g = (t) => p.find((x) => x.type === t)?.value;
    return { mins: +g('hour') * 60 + +g('minute'), date: `${g('year')}-${g('month')}-${g('day')}` };
  };
  const fmtTime = (m) => {
    const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
    const en = `${((h + 11) % 12) + 1}:${mm} ${h < 12 ? 'am' : 'pm'}`;
    return { en, hk: `${h}:${mm}`, cn: `${h}:${mm}` };
  };
  const up15 = (m) => Math.ceil(m / 15) * 15;
  // what the kitchen can do right now
  const schedule = () => {
    const now = ottawa().mins;
    const open = now >= OPEN && now < CLOSE;
    const asap = open && now + PREP_MIN <= CLOSE - 5;
    let day = 'today';
    let first = up15(Math.max(now, OPEN) + PREP_MIN);
    if (first > LAST) { day = 'tomorrow'; first = up15(OPEN + PREP_MIN); }
    const slots = [];
    for (let m = first; m <= LAST; m += 15) slots.push(m);
    return { now, open, asap, day, slots, ready: now + PREP_MIN };
  };

  /* ---------- state ---------- */
  let MENU = null, ITEMS = {};
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('hkx-cart') || '[]'); } catch (e) { cart = []; }
  const save = () => { try { localStorage.setItem('hkx-cart', JSON.stringify(cart)); } catch (e) { /* ignore */ } };
  const filters = { q: '', h: false, v: false, s: false };
  const co = { when: 'asap', slot: null, pay: 'online', tip: 0 };
  let placed = null;

  const unitPrice = (item, sel) => {
    let p = item.price;
    (item.opts || []).forEach((o) => (sel[o.id] || []).forEach((i) => { if (o.choices[i]?.price) p = o.choices[i].price; }));
    return p;
  };
  const lineKey = (id, sel) => `${id}|${JSON.stringify(sel)}`;
  const choiceText = (item, sel) => (item.opts || []).flatMap((o) => (sel[o.id] || []).map((i) => o.choices[i])).filter(Boolean);
  const totals = () => {
    const sub = cart.reduce((a, l) => { const it = ITEMS[l.id]; return it ? a + unitPrice(it, l.sel) * l.qty : a; }, 0);
    const tax = Math.round(sub * HST);
    const tip = co.pay === 'online' ? Math.round(sub * co.tip / 100) : 0;
    return { sub, tax, tip, total: sub + tax + tip, count: cart.reduce((a, l) => a + l.qty, 0) };
  };

  /* ---------- menu ---------- */
  const chili = '<svg class="ico-chili" viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 2.2c.9.3 1.4 1 1.5 1.9M11.7 4.3c1.6 1.4 1.4 4.3-.6 6.6-2 2.4-5.4 3.6-8.4 3.1 2.6-1 4.2-2.8 5.3-5.1.7-1.4 1.6-3.6 3.7-4.6z"/></svg>';
  const plus = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12"/></svg>';
  const hint = (it) => {
    if (it.includes) return it.includes.map((x) => triO(x)).join('<span class="sep" aria-hidden="true">, </span>');
    const o = (it.opts || []).find((x) => ['protein', 'size', 'items', 'flavour'].includes(x.id));
    if (!o) return it.note ? triO(it.note) : '';
    if (o.id === 'items') return tri(`Choose from ${o.choices.length} dishes`, `${o.choices.length} 款任選`, `${o.choices.length} 款任选`);
    if (o.id === 'flavour') return tri(`${o.choices.length} flavours`, `${o.choices.length} 款口味`, `${o.choices.length} 款口味`);
    return o.choices.map((c) => triO(c)).join(' / ');
  };
  const itemRow = (it) => `
    <li class="item${it.opts ? ' has-opts' : ''}" data-id="${esc(it.id)}">
      <span class="item__no">${esc(it.no)}</span>
      <button type="button" class="item__main" data-open="${esc(it.id)}">
        <b class="item__name">${triO(it)}</b>
        <small class="item__alt"><span data-l="en" lang="zh-Hant">${esc(it.hk)}</span><span data-l="hk">${esc(it.en)}</span><span data-l="cn">${esc(it.en)}</span></small>
        <span class="item__meta">${it.h ? `<i class="tag tag--halal">${tri('Halal', '清真')}</i>` : ''}${it.v ? `<i class="tag tag--veg">${tri('Vegetarian', '素食')}</i>` : ''}${it.s ? `<i class="tag tag--hot" title="Spicy">${chili.repeat(it.s)}<span class="sr">${tri('Spicy', '辣')}</span></i>` : ''}<span class="item__hint">${hint(it)}</span></span>
      </button>
      <span class="item__price">${it.opts?.some((o) => o.choices.some((c) => c.price)) ? `<small>${tri('from', '起', '起')}</small> ` : ''}${money(it.price)}</span>
      <button type="button" class="add" data-add="${esc(it.id)}"><span class="sr">${tri('Add', '加入')} ${triO(it)}</span>${plus}<span class="add__n" aria-hidden="true"></span></button>
    </li>`;
  const renderMenu = () => {
    $('[data-cats]').innerHTML = MENU.sections.map((s) => `<a href="#s-${s.id}" data-cat="${s.id}">${triO(s)}</a>`).join('');
    $('[data-menu]').innerHTML = MENU.sections.map((s) => `
      <section class="sec" id="s-${s.id}" data-sec="${s.id}" aria-labelledby="h-${s.id}">
        <header class="sec__head"><h3 id="h-${s.id}">${triO(s)}</h3>${s.sub ? `<p>${triO(s.sub)}</p>` : ''}</header>
        <ul class="items">${MENU.items.filter((i) => i.c === s.id).map(itemRow).join('')}</ul>
      </section>`).join('');
    applyFilters();
    syncCounts();
    watchSections();
  };
  const applyFilters = () => {
    const q = filters.q.trim().toLowerCase();
    let any = 0;
    $$('.sec').forEach((sec) => {
      let n = 0;
      $$('.item', sec).forEach((li) => {
        const it = ITEMS[li.dataset.id];
        const text = `${it.no} ${it.en} ${it.hk} ${it.cn} ${(it.opts || []).flatMap((o) => o.choices.map((c) => `${c.en} ${c.hk}`)).join(' ')}`.toLowerCase();
        const ok = (!q || (/^\d+$/.test(q) ? String(it.no) === q : text.includes(q))) && (!filters.h || it.h) && (!filters.v || it.v) && (!filters.s || it.s);
        li.hidden = !ok;
        if (ok) n++;
      });
      sec.hidden = !n;
      $(`[data-cat="${sec.dataset.sec}"]`)?.classList.toggle('is-off', !n);
      any += n;
    });
    $('[data-empty]').hidden = !!any;
  };
  const syncCounts = () => {
    const per = {};
    cart.forEach((l) => { per[l.id] = (per[l.id] || 0) + l.qty; });
    $$('.add').forEach((b) => {
      const n = per[b.dataset.add] || 0;
      b.classList.toggle('is-in', n > 0);
      $('.add__n', b).textContent = n || '';
    });
  };
  // highlight the section in view
  let io;
  const watchSections = () => {
    io?.disconnect();
    const cats = $('[data-cats]');
    io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = e.target.dataset.sec;
        $$('a', cats).forEach((a) => a.classList.toggle('is-on', a.dataset.cat === id));
        const a = $(`[data-cat="${id}"]`, cats);
        if (a && cats.scrollWidth > cats.clientWidth) cats.scrollTo({ left: a.offsetLeft - 16, behavior: reduced ? 'auto' : 'smooth' });
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    $$('.sec').forEach((s) => io.observe(s));
  };
  $('[data-cats]').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-cat]');
    if (!a) return;
    e.preventDefault();
    const sec = document.getElementById(`s-${a.dataset.cat}`);
    if (!sec || sec.hidden) return;
    const y = sec.getBoundingClientRect().top + scrollY - ($('.menu__bar').offsetHeight + $('.nav').offsetHeight + 8);
    scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  });
  $('[data-search]').addEventListener('input', (e) => { filters.q = e.target.value; applyFilters(); });
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    filters[b.dataset.filter] = !filters[b.dataset.filter];
    b.setAttribute('aria-pressed', String(filters[b.dataset.filter]));
    applyFilters();
  }));

  /* ---------- adding ---------- */
  const add = (id, sel = {}, qty = 1, replaceIndex = -1) => {
    const key = lineKey(id, sel);
    if (replaceIndex >= 0) cart.splice(replaceIndex, 1);
    const hit = cart.find((l) => lineKey(l.id, l.sel) === key);
    if (hit) hit.qty = Math.min(99, hit.qty + qty);
    else cart.push({ id, sel, qty });
    save();
    renderTicket(key);
    syncCounts();
    const it = ITEMS[id];
    if (replaceIndex < 0) toast(`${tri('Added', '已加入', '已加入')}: ${triO(it)}`);
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-add]');
    const o = e.target.closest('[data-open]');
    if (a) {
      const it = ITEMS[a.dataset.add];
      if (it.opts) openOpts(it); else { add(it.id); press(a); }
    } else if (o) {
      const it = ITEMS[o.dataset.open];
      if (it.opts || it.includes) openOpts(it); else { add(it.id); press($(`[data-add="${CSS.escape(it.id)}"]`)); }
    }
  });
  const press = (b) => { if (!b || reduced) return; b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); };

  /* ---------- options dialog ---------- */
  const dlg = $('[data-opt]');
  let cur = null; // { it, sel, qty, editIndex }
  const DEFAULTED = ['base', 'size', 'temp'];
  const openOpts = (it, editIndex = -1) => {
    const line = editIndex >= 0 ? cart[editIndex] : null;
    const sel = line ? JSON.parse(JSON.stringify(line.sel)) : {};
    if (!line) (it.opts || []).forEach((o) => { if (o.pick === 1 && DEFAULTED.includes(o.id)) sel[o.id] = [0]; });
    cur = { it, sel, qty: line ? line.qty : 1, editIndex };
    $('[data-opt-no]').textContent = it.no || '';
    $('[data-opt-name]').innerHTML = triO(it);
    $('[data-opt-alt]').innerHTML = `<span data-l="en" lang="zh-Hant">${esc(it.hk)}</span><span data-l="hk">${esc(it.en)}</span><span data-l="cn">${esc(it.en)}</span>`;
    const body = [];
    if (it.includes) body.push(`<div class="opt__inc"><p class="opt__label">${tri('In the set', '套餐包括', '套餐包括')}</p><ul>${it.includes.map((x) => `<li>${triO(x)}</li>`).join('')}</ul></div>`);
    if (it.note) body.push(`<p class="opt__note">${triO(it.note)}</p>`);
    (it.opts || []).forEach((o) => {
      const type = o.pick === 1 ? 'radio' : 'checkbox';
      body.push(`<fieldset class="optg" data-g="${o.id}">
        <legend class="opt__label">${triO(o.label)} <span class="optg__count" data-count="${o.id}"></span></legend>
        ${o.note ? `<p class="optg__note">${triO(o.note)}</p>` : ''}
        <div class="optg__choices${o.choices.length > 8 ? ' is-many' : ''}">${o.choices.map((c, i) => `
          <label class="ch"><input type="${type}" name="g-${o.id}" value="${i}"${(sel[o.id] || []).includes(i) ? ' checked' : ''}><span>${triO(c)}${c.price ? ` <em>${money(c.price)}</em>` : ''}</span></label>`).join('')}
        </div></fieldset>`);
    });
    $('[data-opt-body]').innerHTML = body.join('');
    syncOpt();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    root.classList.add('is-locked');
  };
  const missing = () => (cur.it.opts || []).filter((o) => (cur.sel[o.id] || []).length !== o.pick);
  const syncOpt = () => {
    const { it, sel, qty } = cur;
    (it.opts || []).forEach((o) => {
      const n = (sel[o.id] || []).length;
      const c = $(`[data-count="${o.id}"]`);
      if (c) c.innerHTML = o.pick > 1 ? tri(`${n} of ${o.pick}`, `已選 ${n}/${o.pick}`, `已选 ${n}/${o.pick}`) : '';
      if (o.pick > 1) $$(`input[name="g-${o.id}"]`).forEach((inp) => { inp.disabled = !inp.checked && n >= o.pick; });
    });
    $('[data-opt-q]').textContent = qty;
    const miss = missing();
    const btn = $('[data-opt-add]');
    btn.setAttribute('aria-disabled', String(!!miss.length));
    if (miss.length) {
      const o = miss[0];
      const left = o.pick - (sel[o.id] || []).length;
      btn.innerHTML = o.pick > 1 ? tri(`Pick ${left} more`, `再選 ${left} 款`, `再选 ${left} 款`) : tri(`Choose ${o.label.en.toLowerCase()}`, `請選擇${o.label.hk}`, `请选择${o.label.cn}`);
    } else {
      const p = money(unitPrice(it, sel) * qty);
      btn.innerHTML = cur.editIndex >= 0 ? tri(`Update ticket, ${p}`, `更新訂單 ${p}`, `更新订单 ${p}`) : tri(`Add ${qty} to ticket, ${p}`, `加入 ${qty} 份 ${p}`, `加入 ${qty} 份 ${p}`);
    }
  };
  dlg.addEventListener('change', (e) => {
    const g = e.target.closest('[data-g]');
    if (!g) return;
    const o = cur.it.opts.find((x) => x.id === g.dataset.g);
    cur.sel[o.id] = $$('input:checked', g).map((i) => +i.value);
    g.classList.remove('is-miss');
    syncOpt();
  });
  $$('[data-opt-qty]').forEach((b) => b.addEventListener('click', () => { cur.qty = Math.max(1, Math.min(99, cur.qty + +b.dataset.optQty)); syncOpt(); }));
  const closeOpt = () => { if (dlg.open) dlg.close(); root.classList.remove('is-locked'); };
  $('[data-opt-cancel]').addEventListener('click', closeOpt);
  dlg.addEventListener('close', () => root.classList.remove('is-locked'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeOpt(); });
  $('[data-opt-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const miss = missing();
    if (miss.length) {
      const g = $(`[data-g="${miss[0].id}"]`);
      g.classList.remove('is-miss'); void g.offsetWidth; g.classList.add('is-miss');
      g.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      $('input:not(:disabled)', g)?.focus();
      return;
    }
    // keep multi-picks in a stable order so identical meals merge
    Object.keys(cur.sel).forEach((k) => cur.sel[k].sort((a, b) => a - b));
    add(cur.it.id, cur.sel, cur.qty, cur.editIndex);
    if (cur.editIndex < 0) press($(`[data-add="${CSS.escape(cur.it.id)}"]`));
    closeOpt();
  });

  /* ---------- the ticket ---------- */
  const lineHtml = (l, i, fresh) => {
    const it = ITEMS[l.id];
    if (!it) return '';
    const ch = choiceText(it, l.sel);
    const locked = !!placed;
    return `<li class="line${fresh ? ' is-new' : ''}" data-i="${i}">
      <div class="line__top">
        <span class="line__q">${locked ? `${l.qty}&times;` : ''}</span>
        <span class="line__name">${it.no ? `<span class="line__no">${esc(it.no)}</span> ` : ''}${triO(it)}</span>
        <span class="line__price">${money(unitPrice(it, l.sel) * l.qty)}</span>
      </div>
      ${ch.length ? `<p class="line__ch">${ch.map(triO).join('<span aria-hidden="true">, </span>')}</p>` : ''}
      ${locked ? '' : `<div class="line__ctl">
        <div class="qty qty--s" role="group" aria-label="Quantity">
          <button type="button" data-line="-1" aria-label="One less"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10"/></svg></button>
          <output>${l.qty}</output>
          <button type="button" data-line="1" aria-label="One more"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10h10M10 5v10"/></svg></button>
        </div>
        ${it.opts ? `<button type="button" class="line__edit link" data-edit>${tri('Change', '更改', '更改')}</button>` : ''}
        <button type="button" class="line__rm link" data-rm>${tri('Remove', '移除', '移除')}</button>
      </div>`}
    </li>`;
  };
  const renderTicket = (freshKey) => {
    const t = totals();
    $('[data-lines]').innerHTML = cart.map((l, i) => lineHtml(l, i, !reduced && freshKey && lineKey(l.id, l.sel) === freshKey)).join('');
    $('[data-ticket-empty]').hidden = cart.length > 0;
    const rows = [[tri('Subtotal', '小計', '小计'), t.sub], [tri('HST 13%', 'HST 13%'), t.tax]];
    if (document.body.dataset.step !== 'menu' && co.pay === 'online' && t.tip) rows.push([tri(`Tip ${co.tip}%`, `小費 ${co.tip}%`, `小费 ${co.tip}%`), t.tip]);
    $('[data-sum]').innerHTML = cart.length ? rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${money(v)}</dd></div>`).join('') + `<div class="is-total"><dt>${tri('Total', '合計', '合计')}</dt><dd>${money(document.body.dataset.step === 'menu' ? t.sub + t.tax : t.total)}</dd></div>` : '';
    $('[data-ticket] [data-go]').disabled = !cart.length;
    const bar = $('[data-sheet-open]');
    bar.hidden = !cart.length || !!placed;
    $('[data-bar-count]').textContent = t.count;
    $('[data-bar-total]').textContent = money(document.body.dataset.step === 'menu' ? t.sub + t.tax : t.total);
    if (freshKey && !reduced) { bar.classList.remove('is-bump'); void bar.offsetWidth; bar.classList.add('is-bump'); }
    renderPlace();
    renderWhen();
  };
  $('[data-lines]').addEventListener('click', (e) => {
    const li = e.target.closest('.line');
    if (!li) return;
    const i = +li.dataset.i;
    const d = e.target.closest('[data-line]');
    if (d) {
      cart[i].qty += +d.dataset.line;
      if (cart[i].qty < 1) cart.splice(i, 1);
    } else if (e.target.closest('[data-rm]')) cart.splice(i, 1);
    else if (e.target.closest('[data-edit]')) { openOpts(ITEMS[cart[i].id], i); return; } else return;
    save(); renderTicket(); syncCounts();
    if (!cart.length && document.body.dataset.step === 'checkout') go('menu');
  });

  /* ---------- steps ---------- */
  const go = (step, push = true) => {
    if (step === 'checkout' && !cart.length) step = 'menu';
    document.body.dataset.step = step;
    $$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== step; });
    closeSheet();
    if (push) history.pushState({ step }, '', step === 'menu' ? location.pathname + location.search : `#${step}`);
    const top = $('.order__grid').getBoundingClientRect().top + scrollY - $('.nav').offsetHeight - 24;
    if (step !== 'menu' || scrollY > top) scrollTo({ top: step === 'menu' ? top : Math.max(0, top), behavior: 'auto' });
    if (step === 'checkout') { renderWhenChoices(); $('#checkout-h').setAttribute('tabindex', '-1'); $('#checkout-h').focus({ preventScroll: true }); }
    if (step === 'done') $('[data-pane="done"]').focus({ preventScroll: true });
    renderTicket();
  };
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g && !g.disabled) go(g.dataset.go);
  });
  addEventListener('popstate', (e) => { if (!placed) go(e.state?.step || 'menu', false); });

  /* ---------- checkout ---------- */
  const form = $('[data-checkout]');
  const renderWhenChoices = () => {
    const s = schedule();
    if (!s.asap && co.when === 'asap') co.when = 'later';
    const dayLabel = s.day === 'today' ? tri('Later today', '今天稍後', '今天稍后') : tri('Tomorrow', '明天', '明天');
    $('[data-when]').innerHTML = `${s.asap ? `
      <label class="pay__opt"><input type="radio" name="when" value="asap"${co.when === 'asap' ? ' checked' : ''}><span class="pay__body"><b>${tri('As soon as possible', '盡快', '尽快')}</b><small>${tri(`Ready in about ${PREP_MIN} minutes`, `約 ${PREP_MIN} 分鐘後可取`, `约 ${PREP_MIN} 分钟后可取`)}</small></span></label>` : ''}
      <label class="pay__opt"><input type="radio" name="when" value="later"${co.when === 'later' ? ' checked' : ''}><span class="pay__body"><b>${dayLabel}</b><small>${tri('Choose a pickup time', '選擇取餐時間', '选择取餐时间')}</small></span></label>`;
    renderSlots();
  };
  const renderSlots = () => {
    const sel = $('[data-slot]');
    if (!sel) return;
    const s = schedule();
    const keep = co.slot;
    sel.innerHTML = s.slots.map((m) => `<option value="${m}"${m === keep ? ' selected' : ''}>${esc(fmtTime(m)[lang()])}</option>`).join('');
    if (!s.slots.includes(keep)) co.slot = s.slots[0];
    $('[data-slot-wrap]').hidden = co.when !== 'later';
    renderStatus();
    renderWhen();
  };
  const pickupLabel = () => {
    const s = schedule();
    if (co.when === 'asap' && s.asap) {
      const t = fmtTime(Math.ceil(s.ready / 5) * 5);
      return tri(`Ready around ${t.en}`, `約 ${t.hk} 可取`, `约 ${t.cn} 可取`);
    }
    const t = fmtTime(co.slot ?? s.slots[0]);
    return s.day === 'today' ? tri(`Pickup today at ${t.en}`, `今天 ${t.hk} 取餐`, `今天 ${t.cn} 取餐`) : tri(`Pickup tomorrow at ${t.en}`, `明天 ${t.hk} 取餐`, `明天 ${t.cn} 取餐`);
  };
  const renderWhen = () => {
    const el = $('[data-ticket-when]');
    el.innerHTML = placed ? placed.when : document.body.dataset.step === 'checkout' ? pickupLabel() : '';
    el.hidden = !el.innerHTML;
  };
  const renderStatus = () => {
    const s = schedule();
    const first = fmtTime(s.slots[0] ?? OPEN + 30);
    $('[data-status]').innerHTML = s.open
      ? (s.asap ? tri(`Open now. Ready in about ${PREP_MIN} minutes.`, `營業中，約 ${PREP_MIN} 分鐘可取餐。`, `营业中，约 ${PREP_MIN} 分钟可取餐。`) : tri(`Kitchen closes at 9 pm. Order ahead for tomorrow from ${first.en}.`, `廚房 21:00 停止接單，可預訂明天 ${first.hk} 起取餐。`, `厨房 21:00 停止接单，可预订明天 ${first.cn} 起取餐。`))
      : s.day === 'today'
        ? tri(`Opens at 11 am. Order ahead for pickup from ${first.en}.`, `11:00 開門，可預訂 ${first.hk} 起取餐。`, `11:00 开门，可预订 ${first.cn} 起取餐。`)
        : tri(`Closed now. Order ahead for tomorrow from ${first.en}.`, `已打烊，可預訂明天 ${first.hk} 起取餐。`, `已打烊，可预订明天 ${first.cn} 起取餐。`);
    $('[data-status]').classList.toggle('is-open', s.open && s.asap);
  };
  const renderTips = () => {
    $('[data-tips]').innerHTML = TIPS.map((p) => `<button type="button" class="toggle" data-tip="${p}" aria-pressed="${co.tip === p}">${p ? `${p}%` : tri('No tip', '不用', '不用')}</button>`).join('');
  };
  const renderPlace = () => {
    const t = totals();
    $('[data-place]').innerHTML = co.pay === 'online'
      ? tri(`Pay ${money(t.total)} and place order`, `付款 ${money(t.total)} 並下單`, `付款 ${money(t.total)} 并下单`)
      : tri(`Place order, pay ${money(t.total)} at pickup`, `下單，取餐時付 ${money(t.total)}`, `下单，取餐时付 ${money(t.total)}`);
    $('[data-online]').hidden = co.pay !== 'online';
  };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'when') { co.when = e.target.value; renderSlots(); }
    if (e.target.name === 'slot') { co.slot = +e.target.value; renderWhen(); }
    if (e.target.name === 'pay') { co.pay = e.target.value; renderTicket(); }
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tip]');
    if (!b) return;
    co.tip = +b.dataset.tip;
    $$('[data-tip]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderTicket();
  });
  form.addEventListener('input', (e) => {
    const f = e.target.closest('.field');
    if (f?.classList.contains('is-err')) { f.classList.remove('is-err'); e.target.removeAttribute('aria-invalid'); }
  });
  const check = () => {
    const bad = [];
    const name = form.name.value.trim();
    const digits = form.phone.value.replace(/\D/g, '');
    const email = form.email.value.trim();
    if (!name) bad.push(form.name);
    if (!(digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) bad.push(form.phone);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) bad.push(form.email);
    $$('.field', form).forEach((f) => f.classList.remove('is-err'));
    bad.forEach((inp) => { inp.closest('.field').classList.add('is-err'); inp.setAttribute('aria-invalid', 'true'); inp.setAttribute('aria-describedby', `err-${inp.name}`); });
    $$('[data-err]', form).forEach((s) => { s.id = `err-${s.dataset.err}`; });
    return bad;
  };

  // The one place a backend plugs in. Receives everything the kitchen needs; returns { number }.
  const sendOrder = async (order) => {
    if (LIVE) throw new Error('Connect sendOrder() to the ordering backend before setting LIVE to true.');
    void order;
    return { number: String(1000 + Math.floor(Math.random() * 9000)) };
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = check();
    if (bad.length) { bad[0].focus(); return; }
    const s = schedule();
    const t = totals();
    const order = {
      lines: cart.map((l) => { const it = ITEMS[l.id]; return { id: it.id, no: it.no, name: it.en, qty: l.qty, unit: unitPrice(it, l.sel), choices: choiceText(it, l.sel).map((c) => c.en) }; }),
      pickup: co.when === 'asap' && s.asap ? { asap: true } : { day: s.day, time: fmtTime(co.slot ?? s.slots[0]).en },
      pay: co.pay, tipPercent: co.pay === 'online' ? co.tip : 0, totals: t,
      customer: { name: form.name.value.trim(), phone: form.phone.value.trim(), email: form.email.value.trim() },
      note: form.note.value.trim(), cutlery: form.cutlery.checked,
    };
    const btn = $('[data-place]');
    btn.disabled = true;
    try {
      const res = await sendOrder(order);
      placed = { number: res.number, when: pickupLabel(), pay: co.pay, total: t.total };
      $('[data-ticket-no]').textContent = `No. ${res.number}`;
      $('[data-done-title]').innerHTML = tri(`Order ${res.number} is in.`, `訂單 ${res.number} 已收到。`, `订单 ${res.number} 已收到。`);
      $('[data-done-when]').innerHTML = placed.when;
      $('[data-done-pay]').innerHTML = co.pay === 'online'
        ? tri(`Paid online, ${money(t.total)}`, `已網上付款 ${money(t.total)}`, `已网上付款 ${money(t.total)}`)
        : tri(`Pay ${money(t.total)} at the counter`, `取餐時付 ${money(t.total)}`, `取餐时付 ${money(t.total)}`);
      form.reset();
      co.pay = 'online';
      history.replaceState({ step: 'done' }, '', '#done');
      go('done', false);
      document.body.classList.add('is-placed');
      cart.splice(0); save();
    } finally { btn.disabled = false; }
  });
  $('[data-new-order]').addEventListener('click', () => {
    placed = null;
    document.body.classList.remove('is-placed');
    $('[data-ticket-no]').textContent = 'No. ----';
    history.replaceState({ step: 'menu' }, '', location.pathname + location.search);
    go('menu', false);
    syncCounts();
  });

  /* ---------- phone: the ticket is a sheet ---------- */
  const ticket = $('[data-ticket]');
  const scrim = $('.scrim');
  const narrow = matchMedia('(max-width: 960px)');
  const openSheet = () => {
    if (!narrow.matches) return;
    ticket.classList.add('is-open'); scrim.hidden = false; root.classList.add('is-locked');
    $('#ticket-h').setAttribute('tabindex', '-1'); $('#ticket-h').focus({ preventScroll: true });
  };
  function closeSheet() {
    if (!ticket.classList.contains('is-open')) return;
    ticket.classList.remove('is-open'); scrim.hidden = true; root.classList.remove('is-locked');
  }
  $('[data-sheet-open]').addEventListener('click', openSheet);
  $$('[data-sheet-close]').forEach((b) => b.addEventListener('click', () => { closeSheet(); $('[data-sheet-open]').focus(); }));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  narrow.addEventListener('change', closeSheet);

  /* ---------- toast ---------- */
  let tt;
  const toast = (html) => {
    const t = $('[data-toast]');
    t.innerHTML = html;
    t.classList.add('is-on');
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove('is-on'), 2200);
  };

  /* ---------- start ---------- */
  renderTips();
  renderStatus();
  fetch('../assets/order-menu.json?v=2').then((r) => r.json()).then((m) => {
    MENU = m;
    m.items.forEach((i) => { ITEMS[i.id] = i; });
    cart = cart.filter((l) => ITEMS[l.id]);
    // dishes handed over from the home page picker
    try {
      const hand = JSON.parse(localStorage.getItem('hkx-cart-add') || '[]');
      localStorage.removeItem('hkx-cart-add');
      hand.forEach((id) => {
        const it = ITEMS[id];
        if (!it) return;
        const sel = {};
        (it.opts || []).forEach((o) => { if (o.pick === 1) sel[o.id] = [0]; });
        const key = lineKey(id, sel);
        if (!cart.some((l) => lineKey(l.id, l.sel) === key)) cart.push({ id, sel, qty: 1 });
      });
      if (hand.length) save();
    } catch (e) { /* ignore */ }
    renderMenu();
    renderTicket();
    const start = location.hash.slice(1);
    history.replaceState({ step: 'menu' }, '', location.pathname + location.search);
    if (start === 'checkout' && cart.length) go('checkout');
    else if (/^s-/.test(start) && document.getElementById(start)) document.getElementById(start).scrollIntoView();
  }).catch(() => {
    $('[data-menu]').innerHTML = `<p class="menu__empty">${tri('The menu did not load. Call 613-241-3222 to order.', '菜單未能載入，請致電 613-241-3222 點餐。', '菜单未能载入，请致电 613-241-3222 点餐。')}</p>`;
  });
})();
