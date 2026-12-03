(function () {
  const N = 4;
  const $ = id => document.getElementById(id);
  const board = $('board');
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  // ---------- Language ----------
  const LANGS = window.I18N || { en: { _n: 'English' } };
  let lang = ls.get('lang2048');
  if (!lang || !LANGS[lang]) { const nl = (navigator.language || 'en').slice(0, 2); lang = LANGS[nl] ? nl : 'en'; }
  const t = k => (LANGS[lang] && LANGS[lang][k]) || LANGS.en[k] || k;
  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
    document.querySelectorAll('[data-i18n-ph]').forEach(e => { e.placeholder = t(e.dataset.i18nPh); });
  }
  // ---------- Players & leaderboard (stored on this phone) ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let lb; try { lb = JSON.parse(ls.get('lb2048') || '{}') || {}; } catch (e) { lb = {}; }
  let cur = ls.get('player2048') || '';
  const legacy = +ls.get('best2048') || 0;
  function saveLb() { ls.set('lb2048', JSON.stringify(lb)); }
  const playerBest = () => (lb[cur] && lb[cur].best) || 0;
  function ranking() { return Object.keys(lb).map(n => ({ n, b: lb[n].best || 0, s: lb[n].set || '' })).sort((a, b) => b.b - a.b); }
  function topOther() { let m = 0; Object.keys(lb).forEach(n => { if (n !== cur && (lb[n].best || 0) > m) m = lb[n].best; }); return m; }
  function holder() { const r = ranking(); return r.length && r[0].b > 0 ? r[0] : null; }
  function showWho() {
    $('whoName').textContent = cur || t('player');
    const h = holder();
    $('whoTop').textContent = h ? '👑 ' + h.n + '  ' + h.b : '';
  }
  function openModal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; document.documentElement.classList.add('mo'); }
  function closeModal() { $('modal').hidden = true; document.documentElement.classList.remove('mo'); }
  function nameModal(first) {
    const chips = Object.keys(lb).map(n => `<button class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('');
    openModal(`<h3>${first ? t('welcome') : t('switch')}</h3>
      <p class="mp">${t('nameHelp')}</p>
      <input id="nameIn" maxlength="14" autocomplete="off" placeholder="${t('namePh')}" value="">
      <button id="nameGo" class="go">${t('start')}</button>
      ${chips ? '<p class="mp">' + t('orPick') + '</p><div class="chips">' + chips + '</div>' : ''}
      ${first ? '' : '<button id="nameX" class="ghost">' + t('cancel') + '</button>'}`);
    const go = n => { n = (n || '').trim().slice(0, 14); if (!n) { $('nameIn').focus(); return; }
      cur = n; ls.set('player2048', cur);
      if (!lb[cur]) { lb[cur] = { best: lb[cur] ? lb[cur].best : (Object.keys(lb).length === 0 && legacy ? legacy : 0), set: '' }; }
      saveLb(); closeModal(); showWho(); start(); };
    $('nameGo').onclick = () => go($('nameIn').value);
    $('nameIn').onkeydown = e => { if (e.key === 'Enter') go($('nameIn').value); };
    document.querySelectorAll('#modalBody .chip').forEach(b => b.onclick = () => go(b.dataset.n));
    if ($('nameX')) $('nameX').onclick = closeModal;
    setTimeout(() => $('nameIn').focus(), 50);
  }
  let sgInst = 'veena';
  function sargamModal() {
    if (!soundOn) { soundOn = true; ls.set('sound2048', 'on'); showSnd(); }
    const keys = SE.map((n, i) => `<button class="sgk" data-i="${i}"><b>${n}</b></button>`).join('') + `<button class="sgk" data-i="7"><b>Sa&#39;</b></button>`;
    openModal(`<h3>🎵 Sargam</h3>
      <div class="chips" id="sgInst"><button class="chip" data-s="veena">Veena</button><button class="chip" data-s="bansuri">Flute</button><button class="chip" data-s="sitar">Sitar</button><button class="chip" data-s="sax">Sax</button></div>
      <div class="sgrid">${keys}</div>
      <button id="sgPlay" class="go">▶ ${t('aroAva')}</button>
      <p class="mp">Sa Ri Ga Ma Pa Dha Ni Sa' | Sa' Ni Dha Pa Ma Ga Ri Sa</p>
      <button id="sgX" class="ghost">${t('close')}</button>`);
    const mark = () => document.querySelectorAll('#sgInst .chip').forEach(c => c.style.outline = c.dataset.s === sgInst ? '3px solid var(--btn)' : 'none');
    mark();
    document.querySelectorAll('#sgInst .chip').forEach(c => c.onclick = () => { sgInst = c.dataset.s; mark(); playSw(sgInst, 0, 0.6, 0.3, 0); });
    const keyEls = document.querySelectorAll('.sgk');
    const lit = (i, on) => { const k = document.querySelector('.sgk[data-i="' + i + '"]'); if (k) k.classList.toggle('on', on); };
    keyEls.forEach(k => k.onclick = () => { const i = +k.dataset.i; playSw(sgInst, i, 0.7, 0.3, 0); lit(i, true); setTimeout(() => lit(i, false), 250); });
    $('sgPlay').onclick = () => {
      const seq = [0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 0];
      seq.forEach((i, n) => { playSw(sgInst, i, 0.5, 0.3, n * 0.36); setTimeout(() => { lit(i, true); setTimeout(() => lit(i, false), 280); }, n * 360); });
    };
    $('sgX').onclick = closeModal;
  }
  function langModal() {
    openModal(`<h3>🌐 ${t('langT')}</h3><div class="langs">` + Object.keys(LANGS).map(k => `<button class="lg ${k === lang ? 'on' : ''}" data-l="${k}">${LANGS[k]._n}</button>`).join('') + `</div><button id="abBtn" class="ghost">ℹ️ ${t('about')}</button><button id="lgX" class="ghost">${t('close')}</button>`);
    $('abBtn').onclick = aboutModal;
    document.querySelectorAll('.lg').forEach(b => b.onclick = () => { lang = b.dataset.l; ls.set('lang2048', lang); applyLang(); showWho(); if (!cur) {} closeModal(); });
    $('lgX').onclick = closeModal;
  }
  function aboutModal() {
    openModal(`<h3>ℹ️ Merge Mania</h3>
      <p class="mp">${t('aboutTxt')}</p>
      <p class="mp"><b>Version 1.0</b><br>Pictures: original AI-generated artwork created for this game (no brand logos or characters).<br>Sounds: synthesised in the app, no recordings.</p>
      <p class="mp"><b>three.js</b> — MIT License<br>Copyright © 2010-2021 three.js authors. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, subject to the above copyright notice and this permission notice being included in all copies. The software is provided "as is", without warranty of any kind.</p>
      <button id="abX" class="ghost">${t('close')}</button>`);
    $('abX').onclick = closeModal;
  }
  function boardModal() {
    const r = ranking(), medal = ['🥇', '🥈', '🥉'];
    const rows = r.length ? r.map((x, i) => `<li class="${x.n === cur ? 'me' : ''}"><span class="rk">${medal[i] || i + 1}</span><span class="nm">${esc(x.n)}</span><b>${x.b}</b></li>`).join('') : '<li class="empty">' + t('noScores') + '</li>';
    openModal(`<h3>🏆 ${t('board')}</h3><ol class="lbl">${rows}</ol>
      <button id="lbSw" class="go">${t('switch')}</button><button id="lbX" class="ghost">${t('close')}</button>`);
    $('lbX').onclick = closeModal; $('lbSw').onclick = () => nameModal(false);
  }

  // ---------- Wins (trophy room, saved on this phone) ----------
  let wins; try { wins = JSON.parse(ls.get('wins2048') || '[]') || []; } catch (e) { wins = []; }
  function recordWin() {
    wins.push({ p: cur, s: setKey, th: themeKey, d: Date.now(), t: Math.max(1, Math.round(elapsed)), sc: score });
    if (wins.length > 500) wins = wins.slice(-500);
    ls.set('wins2048', JSON.stringify(wins));
    return wins.filter(w => w.p === cur).length;
  }
  const dateStr = d => { try { return new Date(d).toLocaleDateString(lang === 'kn' ? 'kn-IN' : lang, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return new Date(d).toDateString(); } };
  function winTile(s, th) {
    const keep = setKey; setKey = s; ensureSet3D();
    const T = TILESETS[s], th2 = THEMES[th] || THEMES.classic;
    let inner = T.labels ? T.labels[10] : '2048';
    setKey = keep;
    return `<div class="wtile${inner.startsWith('<') || inner.length < 4 && inner.charCodeAt(0) > 255 ? '' : ' wt'}" style="background:${th2.tiles[10]};color:${th2.lightTxt}">${inner}</div>`;
  }
  function winsModal() {
    const mine = wins.filter(w => w.p === cur);
    let body;
    if (!mine.length) body = `<p class="mp">${t('noWins')}</p>`;
    else {
      const by = {};
      mine.forEach(w => { const o = by[w.s] || (by[w.s] = { n: 0, best: 1e9, last: w }); o.n++; o.best = Math.min(o.best, w.t); if (w.d >= o.last.d) o.last = w; });
      const sets = Object.keys(by).sort((a, b) => by[b].n - by[a].n).map(s => `<div class="wrow">${winTile(s, by[s].last.th)}<div class="wi"><b>${esc(TILESETS[s] ? TILESETS[s].name : s)}</b>⏱ ${t('bestT')} ${fmt(by[s].best)} · ${t('lastW')} ${dateStr(by[s].last.d)}</div><span class="wc">${by[s].n}${t('times')}</span></div>`).join('');
      const rec = mine.slice(-15).reverse().map(w => `<div class="wrow">${winTile(w.s, w.th)}<div class="wi"><b>${dateStr(w.d)}</b>${esc(TILESETS[w.s] ? TILESETS[w.s].name : w.s)} · ${esc(THEMES[w.th] ? THEMES[w.th].name : '')}<br>⏱ ${fmt(w.t)} · ${w.sc}</div></div>`).join('');
      body = `<div class="wsum"><b>${mine.length}</b> ${t('winsTotal')}</div><div class="wlist">${sets}</div><p class="wh">${t('recent')}</p><div class="wlist">${rec}</div>`;
    }
    openModal(`<h3>🏅 ${t('wins')} — ${esc(cur)}</h3>${body}<button id="wnX" class="ghost">${t('close')}</button>`);
    $('wnX').onclick = closeModal;
  }

  // ---------- Colour themes ----------
  // tiles: 11 colours for 2..2048, big: colour for >2048. dark/light = text colour on tiles
  // interpolate hex colour stops into exactly 11 colours
  function ramp(stops) {
    if (stops.length === 11) return stops;
    const h2r = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    return Array.from({ length: 11 }, (_, i) => { const t = i / 10 * (stops.length - 1), k = Math.min(Math.floor(t), stops.length - 2), f = t - k, A = h2r(stops[k]), B = h2r(stops[k + 1]);
      return '#' + A.map((v, j) => Math.round(v + (B[j] - v) * f).toString(16).padStart(2, '0')).join(''); });
  }
  const THEMES = {
    classic: { name: 'Classic', bg: '#faf8ef', fg: '#776e65', board: '#bbada0', cell: 'rgba(238,228,218,.35)', btn: '#8f7a66',
      tiles: ['#eee4da','#ede0c8','#f2b179','#f59563','#f67c5f','#f65e3b','#edcf72','#edcc61','#edc850','#edc53f','#edc22e'], big: '#3c3a32', darkTxt: '#776e65', lightTxt: '#f9f6f2' },
    ocean: { name: 'Ocean', bg: '#eaf6fb', fg: '#14506b', board: '#7fb7cf', cell: 'rgba(255,255,255,.35)', btn: '#1d7a9e',
      tiles: ['#d4eef8','#b3e0f2','#8ccfea','#5fb9de','#3fa3d1','#2a8cc0','#2478b0','#1d649c','#175288','#124175','#0c3162'], big: '#061c3a', darkTxt: '#14506b', lightTxt: '#ffffff' },
    forest: { name: 'Forest', bg: '#f0f5e9', fg: '#3b5232', board: '#8aa97a', cell: 'rgba(255,255,255,.3)', btn: '#4f7a3f',
      tiles: ['#e3efcf','#d0e6b0','#b5d98d','#97c96a','#7bb552','#5fa042','#4a8a37','#3b752e','#2e6126','#234e1e','#193b16'], big: '#0e2410', darkTxt: '#3b5232', lightTxt: '#ffffff' },
    candy: { name: 'Candy', bg: '#fff0f6', fg: '#8a3a5c', board: '#e8a5c4', cell: 'rgba(255,255,255,.4)', btn: '#d6479a',
      tiles: ['#ffe0ee','#ffc8e0','#ffaed1','#ff93c2','#ff77b3','#f95ca4','#e94595','#cf3386','#b32577','#971a68','#7c1259'], big: '#4a0a38', darkTxt: '#8a3a5c', lightTxt: '#ffffff' },
    sunset: { name: 'Sunset', bg: '#fff4e5', fg: '#7a3e1d', board: '#e0a67a', cell: 'rgba(255,255,255,.35)', btn: '#c2542d',
      tiles: ['#ffe8c2','#ffd699','#ffc070','#ffa94d','#ff8f3a','#f57328','#e55a1f','#cf4418','#b53213','#99230f','#7d170b'], big: '#430a05', darkTxt: '#7a3e1d', lightTxt: '#ffffff' },
    royal: { name: 'Royal (purple & gold)', bg: '#f6f0fa', fg: '#4a2a6a', board: '#8e6bb0', cell: 'rgba(255,255,255,.28)', btn: '#6a3d99',
      tiles: ramp(['#efe4fa','#d9c2f2','#c19ae8','#a874dc','#8f50cc','#7a38b8','#6a2da4','#5a2490','#4a1c7a','#3a1464','#2b0d4e']), big: '#1a0732', darkTxt: '#4a2a6a', lightTxt: '#ffe9a8' },
    rosegold: { name: 'Rose gold', bg: '#fdf3f0', fg: '#7a4a40', board: '#d9a99d', cell: 'rgba(255,255,255,.4)', btn: '#b5675a',
      tiles: ramp(['#fde8e2','#fbd5cb','#f6bfb1','#efa797','#e68f7d','#d97a68','#c96856','#b55747','#9e483a','#85392d','#6d2d22']), big: '#3f150e', darkTxt: '#7a4a40', lightTxt: '#fff6ee' },
    emerald: { name: 'Emerald night (dark)', bg: '#0e1a16', fg: '#cfeadf', board: '#1f3a31', cell: 'rgba(255,255,255,.07)', btn: '#1f8a64',
      tiles: ramp(['#27493e','#2f5c4d','#2f7a60','#2b9a74','#25b887','#4ad1a0','#8fe0bc','#d7c06a','#f0cf5a','#ffd84a','#fff0a0']), big: '#ffffff', darkTxt: '#e6fff5', lightTxt: '#06120d' },
    peacock: { name: 'Peacock', bg: '#eef9fa', fg: '#0f4a56', board: '#6fb7c2', cell: 'rgba(255,255,255,.35)', btn: '#0f7f8f',
      tiles: ramp(['#d9f3f5','#b5e7ec','#8bd8e0','#5ec6d2','#2fb0c0','#1a97ab','#17808f','#1a6a8f','#2a559a','#3a459a','#4a3590']), big: '#1b1a4a', darkTxt: '#0f4a56', lightTxt: '#ffffff' },
    midnight: { name: 'Midnight (dark)', bg: '#14161f', fg: '#c9cde0', board: '#2a2e42', cell: 'rgba(255,255,255,.06)', btn: '#4a52a0',
      tiles: ['#3a3f5c','#454b72','#5a4fa0','#6e4fc2','#8a4fd6','#a64fe0','#c24fd0','#d94fb0','#e84f8a','#f2536a','#ff6a4f'], big: '#ffd24f', darkTxt: '#14161f', lightTxt: '#f5f6ff' }
  };

  // Realistic spectacles drawn as SVG (metal/plastic gradients, lens glare, shadow)
  const LENS = {
    round: 'M7 32a22 20 0 1 0 44 0a22 20 0 1 0 -44 0z',
    square: 'M16 14h26a9 9 0 0 1 9 9v16a9 9 0 0 1 -9 9h-26a9 9 0 0 1 -9 -9v-16a9 9 0 0 1 9 -9z',
    aviator: 'M8 19c0-5 7-8 22-8s22 3 22 10c0 15-9 30-22 30s-22-14-22-32z',
    cat: 'M6 21q0-8 9-9l28 1q9 1 9 11l-3 11q-4 11-15 11h-6q-17 0-21-15z',
    wayfarer: 'M6 16q0-3 4-3h38q4 0 4 3l-3 21q-2 11-13 11h-17q-11 0-12-11z'
  };
  function glasses(i, f) {
    const [hi, mid, lo, l1, l2, shape, la] = f, id = 'g' + i, p = LENS[shape];
    const lens = `<path d="${p}" fill="url(#${id}l)" opacity="${la}"/>
      <g clip-path="url(#${id}c)"><path d="M2 0L26 0L6 70L-18 70z" fill="#fff" opacity=".42"/><path d="M34 0L40 0L20 70L14 70z" fill="#fff" opacity=".25"/>
      <ellipse cx="29" cy="14" rx="24" ry="9" fill="#fff" opacity=".12"/></g>
      <path d="${p}" fill="none" stroke="url(#${id}f)" stroke-width="5" stroke-linejoin="round"/>
      <path d="${p}" fill="none" stroke="#fff" stroke-width="1" opacity=".55" transform="translate(-.6 -.8)" stroke-linejoin="round" stroke-dasharray="40 200"/>`;
    return `<svg viewBox="-8 0 136 64" aria-hidden="true"><defs>
      <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l1}"/><stop offset="1" stop-color="${l2}"/></linearGradient>
      <clipPath id="${id}c"><path d="${p}"/></clipPath><filter id="${id}b"><feGaussianBlur stdDeviation="2"/></filter></defs>
      <ellipse cx="60" cy="59" rx="52" ry="3.5" fill="#000" opacity=".3" filter="url(#${id}b)"/>
      <path d="M7 24L-5 14M113 24l12-10" stroke="${lo}" stroke-width="4.5" stroke-linecap="round"/><path d="M7 23L-5 13M113 23l12-10" stroke="${mid}" stroke-width="2" stroke-linecap="round"/>
      <path d="M50 28Q60 19 70 28" fill="none" stroke="url(#${id}f)" stroke-width="4.5" stroke-linecap="round"/>
      <g>${lens}</g><g transform="translate(120 0) scale(-1 1)">${lens}</g></svg>`;
  }
  const SPECS = [
    ['#fafbfc','#aab2bd','#5f6670','#d6ecff','#f4faff','round',.55],
    ['#d99a58','#7d4620','#35190a','#e6eef2','#cfdde5','wayfarer',.45],
    ['#707070','#1f1f1f','#000','#7aaed0','#2a4558','wayfarer',.85],
    ['#ff8575','#d02a2a','#780d0d','#fbe4e4','#f0cccc','square',.45],
    ['#fff3b0','#e2b232','#855f10','#9fcbb0','#34553f','aviator',.8],
    ['#7b9be0','#2447a0','#0a1a4a','#e8eefb','#d3ddf3','cat',.45],
    ['#7ce09a','#1f9a47','#0a5424','#dff6e6','#c4ead0','round',.5],
    ['#ffe0d8','#d99c8c','#855040','#f4dfe6','#dcc3cf','square',.5],
    ['#d2a6f5','#7a3fc0','#391266','#efe3fb','#d9c4ef','cat',.5],
    ['#7de6df','#11a39b','#075a55','#d9f5f3','#bfe6e3','wayfarer',.5],
    ['#fff8c8','#f2c232','#855f10','#666','#0d0d0d','aviator',.92]
  ].map((f, i) => glasses(i, f));

  // ---------- Tile sets (index 0 = tile 2 ... index 10 = tile 2048) ----------
  const TILESETS = {
    numbers: { name: '1 2 3 Numbers', labels: null },
    fruits: { name: '🍎 Fruits', labels: ['🍒','🍓','🍋','🍌','🍎','🍊','🍑','🥭','🍍','🍉','🍇'] },
    animals: { name: '🐶 Animals', labels: ['🐜','🐭','🐱','🐶','🐰','🦊','🐯','🐼','🦁','🐘','🐉'] },
    veg: { name: '🥕 Vegetables', labels: ['🌶️','🫛','🥒','🥕','🍅','🧅','🍆','🥒','🥦','🥬','🎃'] },
    tiffin: { name: '🍛 Indian Food', labels: ['🥥','🧆','🥟','🫓','🍚','🥘','🍲','🍮','🍵','☕','🍛'] },
    stones: { name: '💎 Jewellery', labels: ['🪨','🟡','⚪','🔹','🟢','🟣','🔵','❤️','🔷','💎','💍'] },
    shoes: { name: '👞 Festive Footwear', labels: ['🩴','🩴','👡','🥿','👞','👟','👠','🥾','🩴','🩴','👡'] },
    lux: { name: '👑 Royal Luxury', labels: ['🎹','💎','✈️','🕯️','📿','🪑','🚢','💰','🏛️','🐎','👑'] },
    misc: { name: '🔮 Miscellaneous', labels: ['🫖','🍄','🧪','🪲','⏳','❤️','🧭','🏝️','🗝️','⌚','🔮'] },
    specsorig: { name: '👓 Eyewear', labels: null },
    fun: { name: '😀 Emoji Fun (live)', live: true, labels: ['🙂','😂','😍','🥳','😎','🤩','👻','🤖','🔥','🦄','👑'] },
    dance: { name: '💃 Classical & Folk Dances', labels: ['💃','💃','👘','👗','👗','🕺','💃','🎭','🥻','👗','🎭'] },
  };


  const done3d = {};
  function initFood() {
    if (TILESETS.tiffin.photos || !window.FOOD_PHOTOS) return;
    TILESETS.tiffin.photos = true;
    TILESETS.tiffin.labels = window.FOOD_PHOTOS.map(u => `<img class="food" src="${u}" alt="">`);
  }
  function initAnimals() {
    if (TILESETS.animals.photos || !window.ANIMAL_PHOTOS) return;
    TILESETS.animals.photos = true;
    TILESETS.animals.labels = window.ANIMAL_PHOTOS.map(u => `<img class="food" src="${u}" alt="">`);
  }
  function initFruits() {
    if (TILESETS.fruits.photos || !window.FRUIT_PHOTOS) return;
    TILESETS.fruits.photos = true;
    TILESETS.fruits.labels = window.FRUIT_PHOTOS.map(u => `<img class="cut" src="${u}" alt="">`);
  }
  function initGems() {
    if (TILESETS.stones.photos || !window.GEM_PHOTOS) return;
    TILESETS.stones.photos = true;
    TILESETS.stones.labels = window.GEM_PHOTOS.map(u => `<img class="cut" src="${u}" alt="">`);
  }
  function initShoes() {
    if (TILESETS.shoes.photos || !window.SHOE_PHOTOS) return;
    TILESETS.shoes.photos = true;
    TILESETS.shoes.labels = window.SHOE_PHOTOS.map(u => `<img class="cut" src="${u}" alt="">`);
  }
  function initLux() {
    if (TILESETS.lux.photos || !window.LUX_PHOTOS) return;
    TILESETS.lux.photos = true;
    TILESETS.lux.labels = window.LUX_PHOTOS.map(u => `<img class="cut" data-r="1" src="${u}" alt="">`);
  }
  function initMisc() {
    if (TILESETS.misc.photos || !window.MISC_PHOTOS) return;
    TILESETS.misc.photos = true;
    TILESETS.misc.labels = window.MISC_PHOTOS.map(u => `<img class="cut" src="${u}" alt="">`);
  }
  function initDance() {
    if (TILESETS.dance.photos || !window.DANCE_PHOTOS) return;
    TILESETS.dance.photos = true;
    TILESETS.dance.labels = window.DANCE_PHOTOS.map(u => `<img class="cut" src="${u}" alt="">`);
  }
  function initOrig() {
    if (TILESETS.specsorig.labels || !window.EYE_PHOTOS_ORIG) return;
    TILESETS.specsorig.labels = window.EYE_PHOTOS_ORIG.map(u => `<img class="photo orig" src="${u}" alt="">`);
  }
  function ensureSet3D() {
    if (setKey === 'specsorig') { initOrig(); return; }
    if (setKey === 'tiffin') { initFood(); return; }
    if (setKey === 'stones') { initGems(); return; }
    if (setKey === 'shoes') { initShoes(); return; }
    if (setKey === 'lux') { initLux(); return; }
    if (setKey === 'misc') { initMisc(); return; }
    if (setKey === 'dance') { initDance(); return; }
    if (setKey === 'animals') { initAnimals(); return; }
    if (setKey === 'fruits') { initFruits(); return; }
    if (done3d[setKey] || !window.renderSet3D || !window.SET3D || !window.SET3D[setKey]) return;
    done3d[setKey] = true;
    try {
      const imgs = window.renderSet3D(setKey);
      if (imgs) {
        const L = imgs.map(u => `<img src="${u}" alt="">`);
        if (setKey === 'specs' && window.EYE_PHOTOS) window.EYE_PHOTOS.forEach((u, i) => { if (i < L.length) L[i] = `<img class="photo" src="${u}" alt="">`; });
        TILESETS[setKey].labels = L;
      }
    } catch (e) {}
  }
  const keyOf = v => Math.min(Math.log2(v) - 1, 11);
  let themeKey = ls.get('theme2048') in THEMES ? ls.get('theme2048') : 'classic';
  let setKey = ls.get('tiles2048') in TILESETS ? ls.get('tiles2048') : 'numbers';
  let soundOn = ls.get('sound2048') !== 'off';

  function applyTheme() {
    const t = THEMES[themeKey], r = document.documentElement.style;
    r.setProperty('--bg', t.bg); r.setProperty('--fg', t.fg); r.setProperty('--board', t.board);
    r.setProperty('--cell', t.cell); r.setProperty('--box', t.board); r.setProperty('--btn', t.btn);
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = t.bg;
  }

  function fillSelect(sel, obj, cur) {
    Object.keys(obj).forEach(k => {
      const o = document.createElement('option');
      o.value = k; o.textContent = obj[k].name; o.selected = k === cur;
      sel.appendChild(o);
    });
  }
  fillSelect($('theme'), THEMES, themeKey);
  fillSelect($('tileset'), TILESETS, setKey);

  // ---------- Sound (Web Audio, no files needed) ----------
  let ac = null, bus = null, audioBlocked = false, swipeNow = false, hintShown = false;
  // Only play when the audio engine is really running. A suspended engine (browsers block it until a tap)
  // would otherwise queue sounds and release them all at once later, as the "wrong" sounds.
  function audioOK() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running') {
        ac.resume(); audioBlocked = true;
        if (swipeNow && !hintShown) { hintShown = true; setTimeout(() => toast('🔊 ' + t('tapSound')), 30); }
        return false;
      }
      if (!bus) makeBus();
      audioBlocked = false; return true;
    } catch (e) { return false; }
  }
  // master bus: gentle compressor (no clipping when many sounds overlap) + short hall reverb
  function makeBus() {
    bus = ac.createGain(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    const conv = ac.createConvolver(), len = Math.floor(ac.sampleRate * 1.7), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.26;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    const mg = ac.createGain(); mg.gain.value = 0.8;
    bus.connect(comp); bus.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(lim); lim.connect(mg); mg.connect(ac.destination);
  }
  function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) {} }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlockAudio, { passive: true }));
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!soundOn) return;
    try {
      if (!audioOK()) return;
      const t0 = ac.currentTime + (delay || 0);
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(bus);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  // noise burst (for gun shots etc.)
  let nbuf = null;
  function noise(dur, f0, f1, vol, delay, type) {
    if (!soundOn) return;
    try {
      if (!audioOK()) return;
      if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t0 = ac.currentTime + (delay || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = nbuf; f.type = type || 'lowpass';
      f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 30), t0 + dur);
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(bus); s.start(t0); s.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  // ---- celebration building blocks ----
  function brass(freq, dur, vol, delay) {
    if (!soundOn || !audioOK()) return;
    try {
      const t0 = ac.currentTime + (delay || 0), g = ac.createGain(), lp = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain();
      lp.type = 'lowpass'; lp.Q.value = 1.4; lp.frequency.setValueAtTime(500, t0); lp.frequency.exponentialRampToValueAtTime(3200, t0 + 0.09); lp.frequency.exponentialRampToValueAtTime(1800, t0 + dur);
      l.frequency.value = 5.4; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(freq * 0.007, t0 + Math.max(0.3, dur * 0.6)); l.connect(lg);
      [[-7, 'sawtooth', 1], [7, 'sawtooth', 1], [0, 'square', 0.5]].forEach(p => {
        const o = ac.createOscillator(), og = ac.createGain(); o.type = p[1]; o.frequency.value = freq; o.detune.value = p[0]; og.gain.value = p[2] * 0.4;
        lg.connect(o.frequency); o.connect(og); og.connect(lp); o.start(t0); o.stop(t0 + dur + 0.1);
      });
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.035); g.gain.setValueAtTime(vol * 0.9, t0 + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.08);
      lp.connect(g); g.connect(bus); l.start(t0); l.stop(t0 + dur + 0.1);
    } catch (e) {}
  }
  function applause(dur, vol, delay) {
    const n = Math.floor(dur * 38);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() + Math.random() + Math.random()) / 3, tt = (delay || 0) + x * dur;
      noise(0.015 + Math.random() * 0.035, 1500 + Math.random() * 2600, 700, vol * (0.45 + Math.random() * 0.55), tt, 'bandpass');
    }
    noise(dur * 0.9, 3800, 2400, vol * 0.1, (delay || 0) + dur * 0.05, 'bandpass');
  }
  function firework(delay, pitch) {
    const p = pitch || 1, d = delay || 0;
    tone(450 * p, 0.4, 'sine', 0.06, d, 1900 * p);
    noise(0.4, 3800, 200, 0.26, d + 0.42, 'lowpass'); tone(85, 0.28, 'sine', 0.4, d + 0.42, 40);
    for (let i = 0; i < 9; i++) noise(0.02, 7500, 3000, 0.07, d + 0.46 + i * 0.05 + Math.random() * 0.04, 'highpass');
  }
  function sparkle(delay, count) {
    const N = [1568, 1760, 2093, 2349, 2637, 3136, 3520];
    for (let i = 0; i < count; i++) tone(N[(i * 3 + i % 2) % N.length], 0.35, 'sine', 0.05 + Math.random() * 0.03, (delay || 0) + i * 0.045 + Math.random() * 0.02);
  }
  function fanfare(delay, vol) {
    const d = delay || 0, v = vol || 0.2;
    brass(392, 0.17, v, d); brass(523, 0.17, v, d + 0.18); brass(659, 0.17, v, d + 0.36);
    [523, 659, 784, 1047].forEach(f => brass(f, 1.5, v * 0.8, d + 0.56));
    tone(110, 0.22, 'sine', 0.5, d, 60); tone(110, 0.3, 'sine', 0.55, d + 0.56, 55);
    noise(1.1, 9000, 3500, 0.12, d + 0.56, 'highpass');                       // cymbal crash
  }
  // Celebration layer: only light, pack-friendly extras. Instrument packs (veena, flute, sax, bells...)
  // celebrate with their OWN instrument only, so nothing harsh is mixed on top.
  const party = (kind, k) => {
    const fx = (PACKS[packKey] || {}).fx;
    if (fx === 'spark') { sparkle(kind === 'win' ? 0.6 : 0.3, kind === 'win' ? 12 : 6 + (k || 0)); }
    else if (fx === 'soft') { sparkle(kind === 'win' ? 0.6 : 0.3, kind === 'win' ? 10 : 5); applause(kind === 'win' ? 2.4 : 1.2, 0.07, 0.9); }
  };
  // ---- Indian instrument synthesis (raga Bhupali: Sa Re Ga Pa Dha) ----
  const RAGA = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
  const swar = (i, base) => (base || 261.63) * RAGA[((i % 5) + 5) % 5] * Math.pow(2, Math.floor(i / 5));
  const pluckCache = {};
  function pluck(freq, dur, vol, delay, bright) {
    if (!soundOn) return;
    try {
      if (!audioOK()) return;
      const key = Math.round(freq) + '_' + dur + '_' + (bright || 0);
      let buf = pluckCache[key];
      if (!buf) {
        const sr = ac.sampleRate, n = Math.floor(sr * dur), N = Math.max(2, Math.round(sr / freq)), out = new Float32Array(n), line = new Float32Array(N);
        for (let i = 0; i < N; i++) line[i] = Math.random() * 2 - 1;
        const decay = 0.9965 - (bright ? 0.0008 : 0); let p = 0;
        for (let i = 0; i < n; i++) { const a = line[p], b = line[(p + 1) % N]; line[p] = (a + b) * 0.5 * decay; out[i] = a * (1 - i / n * 0.2); p = (p + 1) % N; }
        buf = ac.createBuffer(1, n, sr); buf.copyToChannel(out, 0); pluckCache[key] = buf;
      }
      const t0 = ac.currentTime + (delay || 0), s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
      s.buffer = buf; f.type = 'lowpass'; f.frequency.value = bright ? 6500 : 3800;
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(bus); s.start(t0); s.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function flute(freq, dur, vol, delay) {
    if (!soundOn) return;
    try {
      if (!audioOK()) return;
      const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), o2 = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
      o.type = 'sine'; o2.type = 'sine'; o.frequency.value = freq; o2.frequency.value = freq * 2;
      l.frequency.value = 5.2; lg.gain.value = freq * 0.012; l.connect(lg); lg.connect(o.frequency);
      const g2 = ac.createGain(); g2.gain.value = 0.18; o2.connect(g2);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.07); g.gain.setValueAtTime(vol, t0 + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g2.connect(g); g.connect(bus);
      [o, o2, l].forEach(x => { x.start(t0); x.stop(t0 + dur + 0.05); });
      noise(Math.min(dur, 0.25), 5000, 2500, vol * 0.1, delay, 'bandpass');
    } catch (e) {}
  }
  function bell(freq, dur, vol, delay) {
    [[1, 1], [2.76, 0.45], [5.4, 0.2], [8.93, 0.1]].forEach(p => tone(freq * p[0], dur * (p[1] > 0.3 ? 1 : 0.5), 'sine', vol * p[1], delay));
  }
  function sax(freq, dur, vol, delay, glideTo) {
    if (!soundOn) return;
    try {
      if (!audioOK()) return;
      const t0 = ac.currentTime + (delay || 0), a = ac.createOscillator(), b = ac.createOscillator(), bg = ac.createGain(), mix = ac.createGain(),
        lp = ac.createBiquadFilter(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      a.type = 'sawtooth'; b.type = 'square'; bg.gain.value = 0.35;
      const start = freq * 0.94;
      [a, b].forEach(o => { o.frequency.setValueAtTime(start, t0); o.frequency.exponentialRampToValueAtTime(freq, t0 + 0.06); if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur); });
      b.detune.value = 6;
      l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(freq * 0.014, t0 + Math.min(0.25, dur * 0.5)); l.connect(lg); lg.connect(a.frequency); lg.connect(b.frequency);
      lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 2.2;
      f1.type = 'peaking'; f1.frequency.value = 900; f1.gain.value = 7; f1.Q.value = 1.2;
      f2.type = 'peaking'; f2.frequency.value = 1900; f2.gain.value = 4; f2.Q.value = 1;
      a.connect(mix); b.connect(bg); bg.connect(mix); mix.connect(lp); lp.connect(f1); f1.connect(f2); f2.connect(g); g.connect(bus);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04); g.gain.setValueAtTime(vol * 0.85, t0 + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      [a, b, l].forEach(o => { o.start(t0); o.stop(t0 + dur + 0.05); });
      noise(Math.min(dur, 0.18), 4200, 2000, vol * 0.12, delay, 'bandpass');
    } catch (e) {}
  }
  const BLUES = [1, 6 / 5, 4 / 3, 45 / 32, 3 / 2, 9 / 5];
  const blues = i => 233.08 * BLUES[((i % 6) + 6) % 6] * Math.pow(2, Math.floor(i / 6));
  // ---- Sargam: Sa Ri Ga Ma Pa Dha Ni Sa ----
  const SARGAM = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], SE = ['Sa', 'Ri', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'];
  const sarg = (i, base) => (base || 261.63) * SARGAM[((i % 7) + 7) % 7] * Math.pow(2, Math.floor(i / 7));
  function playSw(inst, i, dur, vol, delay) {
    const f = sarg(i);
    if (inst === 'bansuri') flute(f, dur || 0.5, vol || 0.28, delay);
    else if (inst === 'sax') sax(f, (dur || 0.5) * 1.1, (vol || 0.28) * 0.85, delay);
    else if (inst === 'sitar') { pluck(f, (dur || 0.5) * 2.4, (vol || 0.28) + 0.1, delay, 1); pluck(f * 2, 0.5, 0.06, (delay || 0) + 0.05, 1); }
    else pluck(f, (dur || 0.5) * 2.2, (vol || 0.28) + 0.1, delay, 0);
  }
  let swT = null;
  function swFlash(i) {
    const e = $('swara'); if (!e) return;
    e.textContent = SE[((i % 7) + 7) % 7] + (i >= 7 ? "'" : ''); e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
    clearTimeout(swT); swT = setTimeout(() => e.classList.remove('show'), 700);
  }
  const aroh = (inst, gap, delay0) => { for (let i = 0; i <= 7; i++) { playSw(inst, i, 0.4, 0.28, (delay0 || 0) + i * gap); } };
  const avaroh = (inst, gap, delay0) => { for (let i = 7; i >= 0; i--) { playSw(inst, i, 0.4, 0.28, (delay0 || 0) + (7 - i) * gap); } };
  function sargamPack(name, inst) {
    return { name,
      move() { playSw(inst, 0, 0.3, 0.16, 0); },
      merge(v) { const i = Math.max(0, lvl(v)); playSw(inst, i, 0.55, 0.3, 0); swFlash(i); },
      win() { aroh(inst, 0.2, 0); playSw(inst, 7, 1.2, 0.3, 1.7); },
      over() { avaroh(inst, 0.24, 0); },
      mile(k) { for (let i = 0; i <= 7; i++) playSw(inst, i, 0.25, 0.26, i * 0.09); },
      record() { aroh(inst, 0.1, 0); avaroh(inst, 0.1, 0.9); playSw(inst, 7, 1.4, 0.3, 1.8); } };
  }
  const lvl = v => Math.max(0, Math.log2(v) - 2);
  function gunshot(vol, delay, big) {
    noise(0.03, 9000, 3000, vol * 0.7, delay, 'highpass');            // sharp crack
    noise(big ? 0.28 : 0.2, 4200, 260, vol, delay, 'lowpass');        // blast
    tone(150, big ? 0.22 : 0.14, 'sine', vol * 0.9, delay, 42);       // thump
  }
  const PACKS = {
    classic: { name: 'Classic', fx: 'soft',
      move() { tone(220, 0.09, 'triangle', 0.22, 0, 150); noise(0.05, 2200, 700, 0.08, 0, 'bandpass'); },
      merge(v) { const f = 330 * Math.pow(1.12, lvl(v)); tone(f, 0.16, 'sine', 0.18); tone(f * 1.5, 0.12, 'sine', 0.08, 0.04); },
      win() { fanfare(0, 0.2); },
      over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'sawtooth', 0.1, i * 0.16)); },
      mile(k) { [523, 659, 784, 1047, 1319].slice(0, 3 + k).forEach((f, i, a) => brass(f, i === a.length - 1 ? 0.7 : 0.12, 0.17, i * 0.1)); tone(110, 0.2, 'sine', 0.4, 0, 60); },
      record() { brass(523, 0.14, 0.2, 0); brass(659, 0.14, 0.2, 0.15); brass(784, 0.14, 0.2, 0.3); [659, 784, 1047, 1319].forEach(f => brass(f, 1.3, 0.16, 0.48)); tone(110, 0.3, 'sine', 0.5, 0.48, 55); } },
    pop: { name: 'Bubble pop', fx: 'spark',
      move() { tone(520, 0.07, 'sine', 0.2, 0, 300); tone(780, 0.04, 'sine', 0.06, 0.03, 500); },
      merge(v) { const f = 260 + lvl(v) * 40; tone(f, 0.11, 'sine', 0.22, 0, f * 3); tone(f * 2, 0.06, 'sine', 0.1, 0.07, f * 4); },
      win() { [400, 500, 640, 800, 1000, 1280].forEach((f, i) => tone(f, 0.12, 'sine', 0.2, i * 0.07, f * 2)); },
      over() { [500, 420, 340, 260].forEach((f, i) => tone(f, 0.18, 'sine', 0.2, i * 0.15, f * 0.5)); },
      mile(k) { for (let i = 0; i < 4 + k * 2; i++) { const f = 350 + i * 90; tone(f, 0.1, 'sine', 0.2, i * 0.06, f * 2.2); } },
      record() { for (let i = 0; i < 12; i++) { const f = 400 + i * 110; tone(f, 0.12, 'sine', 0.18, i * 0.055, f * 2); } [784, 988, 1175, 1568].forEach(f => tone(f, 0.7, 'sine', 0.12, 0.7)); } },
    chime: { name: 'Soft chime', fx: 'spark',
      move() { tone(660, 0.3, 'sine', 0.16); tone(1320, 0.18, 'sine', 0.05); },
      merge(v) { const f = 392 * Math.pow(1.1, lvl(v)); tone(f, 0.5, 'sine', 0.16); tone(f * 2.76, 0.3, 'sine', 0.05); tone(f * 4.1, 0.2, 'sine', 0.025); },
      win() { [523, 659, 784].forEach(f => { tone(f, 0.9, 'sine', 0.13, 0); tone(f * 2, 0.6, 'sine', 0.04, 0); }); tone(1047, 1.0, 'sine', 0.14, 0.3); },
      over() { tone(220, 1.0, 'sine', 0.16); tone(207, 1.0, 'sine', 0.12, 0.05); tone(110, 1.2, 'sine', 0.12, 0.1); },
      mile(k) { const base = 523 * Math.pow(1.0595, k * 2); [1, 1.25, 1.5, 2].slice(0, 3 + (k > 1 ? 1 : 0)).forEach((m, i) => { tone(base * m, 1.0, 'sine', 0.13, i * 0.12); tone(base * m * 2.76, 0.5, 'sine', 0.04, i * 0.12); }); },
      record() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, 1.4, 'sine', 0.12, i * 0.14); tone(f * 2.76, 0.6, 'sine', 0.04, i * 0.14); }); tone(2093, 1.5, 'sine', 0.09, 0.9); } },
    arcade: { name: 'Arcade (retro)',
      move() { tone(330, 0.07, 'square', 0.13); tone(440, 0.05, 'square', 0.08, 0.05); },
      merge(v) { const f = 392 * Math.pow(1.09, lvl(v)); tone(f, 0.07, 'square', 0.09); tone(f * 1.5, 0.12, 'square', 0.09, 0.07); },
      win() { [392, 523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.11, 'square', 0.09, i * 0.09)); },
      over() { [440, 392, 349, 294, 220].forEach((f, i) => tone(f, 0.17, 'square', 0.08, i * 0.13, f * 0.85)); },
      mile(k) { for (let i = 0; i < 5 + k; i++) tone(440 * Math.pow(1.122, i * 2), 0.07, 'square', 0.09, i * 0.06); tone(1760, 0.3, 'square', 0.08, (5 + k) * 0.06); },
      record() { [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.12, 'square', 0.09, i * 0.08)); [1047, 1319, 1568].forEach(f => tone(f, 0.6, 'square', 0.07, 0.75)); } },
    sitar: { name: 'Sitar & Veena (Indian)',
      move() { pluck(swar(-3, 261.63), 0.6, 0.28, 0, 1); },
      merge(v) { const i = lvl(v), f = swar(i); pluck(f, 1.4, 0.4, 0, 1); pluck(f * 2, 0.9, 0.12, 0.07, 1); pluck(swar(i + 1), 0.8, 0.1, 0.18, 1); },
      win() { [0, 1, 2, 3, 4, 5, 6].forEach((i, k) => pluck(swar(i), 0.9, 0.35, k * 0.11, 1)); pluck(swar(10), 1.6, 0.4, 0.85, 1); },
      over() { [4, 3, 2, 1, 0].forEach((i, k) => pluck(swar(i - 5), 1.1, 0.3, k * 0.22, 0)); },
      mile(k) { for (let i = 0; i < 6 + k; i++) pluck(swar(i + 2), 0.7, 0.3, i * 0.07, 1); pluck(swar(9 + k), 1.4, 0.35, (6 + k) * 0.07, 1); },
      record() { for (let i = 0; i < 10; i++) pluck(swar(i), 0.7, 0.3, i * 0.06, 1); [0, 2, 3, 5, 7].forEach(i => pluck(swar(i + 5), 2, 0.22, 0.7, 1)); } },
    bansuri: { name: 'Bansuri flute (Indian)',
      move() { flute(swar(2), 0.28, 0.2, 0); },
      merge(v) { const i = lvl(v); flute(swar(i + 5), 0.55, 0.28, 0); flute(swar(i + 7), 0.45, 0.14, 0.12); },
      win() { [0, 2, 3, 4, 5, 7, 8, 10].forEach((i, k) => flute(swar(i + 3), 0.35, 0.26, k * 0.2)); flute(swar(13), 1.4, 0.28, 1.7); },
      over() { [5, 4, 3, 2, 0].forEach((i, k) => flute(swar(i + 2), 0.5, 0.22, k * 0.3)); },
      mile(k) { for (let i = 0; i < 4 + k; i++) flute(swar(i * 2 + 3), 0.3, 0.26, i * 0.16); flute(swar(10 + k), 1.0, 0.26, (4 + k) * 0.16); },
      record() { [0, 2, 3, 4, 5, 7, 8, 9, 10, 12].forEach((i, k) => flute(swar(i + 3), 0.28, 0.26, k * 0.12)); flute(swar(15), 1.8, 0.3, 1.25); } },
    temple: { name: 'Temple bells & ghatam (Indian)',
      move() { tone(260, 0.1, 'sine', 0.28, 0, 190); noise(0.04, 2400, 900, 0.1, 0, 'bandpass'); bell(swar(0, 392), 0.6, 0.1, 0.02); },
      merge(v) { const f = swar(lvl(v) + 5, 392) ; bell(f, 1.4, 0.2, 0); tone(210, 0.12, 'sine', 0.3, 0, 130); },
      win() { [0, 1, 2, 3, 4].forEach((i, k) => bell(swar(i + 5, 392), 1.6, 0.2, k * 0.16)); bell(swar(10, 392), 2.4, 0.22, 0.9); },
      over() { [3, 2, 1, 0].forEach((i, k) => bell(swar(i, 330), 1.6, 0.18, k * 0.3)); },
      mile(k) { for (let i = 0; i < 4 + k; i++) { bell(swar(i + 4, 392), 1.0, 0.17, i * 0.1); tone(210, 0.1, 'sine', 0.25, i * 0.1, 130); } },
      record() { for (let i = 0; i < 8; i++) bell(swar(i + 3, 392), 1.1, 0.16, i * 0.09); bell(swar(13, 392), 2.6, 0.22, 0.8); bell(swar(10, 392), 2.6, 0.18, 0.8); } },
    sargamV: sargamPack('Sargam (Veena)', 'veena'),
    sargamB: sargamPack('Sargam (Flute)', 'bansuri'),
    sax: { name: 'Saxophone (jazz)',
      move() { sax(blues(0), 0.2, 0.17, 0); },
      merge(v) { const i = Math.max(0, lvl(v)); sax(blues(i - 1), 0.07, 0.16, 0); sax(blues(i), 0.55, 0.3, 0.07); },
      win() { [0, 1, 2, 3, 4, 5, 7, 8, 10, 12].forEach((i, k) => sax(blues(i + 6), 0.17, 0.26, k * 0.15)); sax(blues(18), 1.6, 0.3, 1.6); },
      over() { sax(blues(12), 1.5, 0.3, 0, blues(0)); },
      mile(k) { [0, 2, 3, 4, 6, 8, 10].slice(0, 4 + k).forEach((i, n) => sax(blues(i + 6), 0.14, 0.26, n * 0.1)); sax(blues(14 + k), 0.9, 0.28, (4 + k) * 0.1); },
      record() { [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].forEach((i, n) => sax(blues(i + 3), 0.11, 0.26, n * 0.08)); sax(blues(18), 2.0, 0.32, 1.0, blues(17)); sax(blues(12), 2.0, 0.2, 1.0); } },
    shoot: { name: 'Shooting (pistol)',
      move() { noise(0.04, 6000, 2000, 0.16, 0, 'highpass'); tone(200, 0.05, 'triangle', 0.14, 0, 130); },
      merge(v) { gunshot(0.4 + Math.min(lvl(v), 8) * 0.04, 0, lvl(v) >= 4); },
      win() { [0, 0.16, 0.32].forEach(d => gunshot(0.5, d, true)); tone(784, 0.4, 'triangle', 0.14, 0.55); tone(1047, 0.5, 'triangle', 0.14, 0.7); },
      over() { gunshot(0.5, 0, true); noise(0.5, 3000, 200, 0.12, 0.18, 'lowpass'); tone(160, 0.6, 'sawtooth', 0.08, 0.2, 60); },
      mile(k) { const n = 2 + k; for (let i = 0; i < n; i++) gunshot(0.5, i * 0.11, i === n - 1); tone(1047, 0.35, 'triangle', 0.12, n * 0.11 + 0.1); },
      record() { for (let i = 0; i < 6; i++) gunshot(0.5, i * 0.1, i % 2 === 1); [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, 0.75 + i * 0.1)); } }
  };
  let packKey = ls.get('pack2048') in PACKS ? ls.get('pack2048') : 'classic';
  fillSelect($('sndpack'), PACKS, packKey);
  const sfx = {
    move() { PACKS[packKey].move(); },
    merge(v) { PACKS[packKey].merge(v); },
    win() { PACKS[packKey].win(); party('win'); },
    over() { PACKS[packKey].over(); },
    mile(k) { PACKS[packKey].mile(k); party('mile', k); },
    record() { PACKS[packKey].record(); party('record'); }
  };
  function showSnd() { $('snd').textContent = soundOn ? '🔊' : '🔇'; }

  // ---------- Board ----------
  let rec = { start: null, moves: [] }, replaying = false;
  let grid, score, best, prev, won, keepGoing, bestAtStart, recordShown, milestones, topAtStart = 0, tookTop = false;
  // ---------- Timer & best times ----------
  let elapsed = 0, lastTick = 0, ticking = false, timerH = null;
  const fmt = s => { s = Math.floor(s); const m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; };
  const bestTimes = () => { try { return JSON.parse(ls.get('times2048') || '{}'); } catch (e) { return {}; } };
  function showTimes() {
    const bt = bestTimes()[setKey];
    $('timeNow').textContent = fmt(elapsed);
    $('timeBest').textContent = bt !== undefined ? fmt(bt) : '--';
  }
  function tickStart() { if (ticking) return; ticking = true; lastTick = Date.now(); timerH = setInterval(() => { const n = Date.now(); elapsed += (n - lastTick) / 1000; lastTick = n; showTimes(); }, 250); }
  function tickStop() { if (!ticking) return; const n = Date.now(); elapsed += (n - lastTick) / 1000; ticking = false; clearInterval(timerH); showTimes(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && ticking) { tickStop(); ticking = 'paused'; ticking = false; wasTicking = true; } else if (!document.hidden && wasTicking) { wasTicking = false; tickStart(); } });
  let wasTicking = false;


  for (let i = 0; i < N * N; i++) {
    const c = document.createElement('div');
    c.className = 'cell';
    place(c, Math.floor(i / N), i % N);
    board.appendChild(c);
  }
  function place(el, r, c) {
    el.style.left = `calc(var(--gap) + ${c} * ((100% - 5*var(--gap))/4 + var(--gap)))`;
    el.style.top = `calc(var(--gap) + ${r} * ((100% - 5*var(--gap))/4 + var(--gap)))`;
  }

  function label(v) {
    const s = TILESETS[setKey];
    if (s.labels) return s.labels[Math.min(keyOf(v), 10)];
    return String(v);
  }

  const GOAL_NAMES = { numbers: '2048', fruits: 'Watermelon', animals: 'Lion', veg: 'Pumpkin', tiffin: 'Gulab jamun', stones: 'Ruby pendant', shoes: 'Black velvet', lux: 'Royal crown', misc: 'Galaxy orb', dress: 'Bridal lehenga', dance: 'Kathakali', fun: 'King crown', specs: 'Gold aviator', specsorig: 'Cream & pink', space: 'Trophy' };
  function renderGoal() {
    const t = THEMES[themeKey], el = $('goal'), isEmoji = !!TILESETS[setKey].labels;
    el.className = 'tile' + (isEmoji ? ' emoji' : '');
    el.style.background = t.tiles[10]; el.style.color = t.lightTxt; el.style.setProperty('--ring', t.tiles[10]);
    const lb = label(2048);
    if (lb.includes('class="photo')) el.classList.add('photoTile');
    if (lb.includes('class="food"')) el.classList.add('foodTile');
    if (lb.includes('class="cut"')) el.classList.add('cutTile');
    if (lb.includes('data-r="1"')) el.classList.add('royalTile');
    if (lb.includes('class="gem"')) el.classList.add('gemTile');
    if (lb.includes('photo orig')) el.classList.add('photoOrig');
    if (TILESETS[setKey].live) { el.classList.add('liveTile', 'goalLive'); el.innerHTML = '<i class="gs g1"></i><i class="gs g2"></i><i class="gs g3"></i><span class="lv a10">' + lb + '</span>'; }
    else if (lb.startsWith('<')) el.innerHTML = lb; else el.textContent = lb;
    $('gname').textContent = GOAL_NAMES[setKey] || '2048';
    return;
    $('gname').textContent = GOAL_NAMES[setKey] || '2048';
  }

  function render(newPos, merged) {
    renderGoal();
    const t = THEMES[themeKey], isEmoji = !!TILESETS[setKey].labels;
    board.querySelectorAll('.tile').forEach(x => x.remove());
    grid.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const k = keyOf(v), el = document.createElement('div');
      el.className = 'tile';
      el.style.background = k > 10 ? t.big : t.tiles[k];
      el.style.color = k < 2 ? t.darkTxt : t.lightTxt;
      el.style.setProperty('--ring', k > 10 ? t.big : t.tiles[k]);
      el.style.setProperty('--d', (Math.random() * 3.2).toFixed(2) + 's');
      if (v >= 128) el.classList.add('glow');
      if (v >= 2048) el.classList.add('legend');
      if (isEmoji) el.classList.add('emoji');
      else {
        const len = label(v).length;
        if (len >= 4) el.classList.add('xs'); else if (len === 3) el.classList.add('sm');
      }
      if (newPos && newPos[0] === r && newPos[1] === c) el.classList.add('new');
      else if (merged && merged.has(r + ',' + c)) el.classList.add('merge');
      if (label(v).includes('class="photo')) el.classList.add('photoTile');
      if (label(v).includes('class="food"')) el.classList.add('foodTile');
      if (label(v).includes('class="cut"')) el.classList.add('cutTile');
      if (label(v).includes('data-r="1"')) el.classList.add('royalTile');
      if (label(v).includes('photo orig')) el.classList.add('photoOrig');
      if (label(v).includes('class="gem"')) {
        el.classList.add('gemTile'); el.innerHTML = label(v);
        for (let i = 0; i < 4; i++) { const s = document.createElement('i'); s.className = 'twk'; s.style.left = (12 + Math.random() * 70) + '%'; s.style.top = (10 + Math.random() * 72) + '%'; s.style.animationDelay = (Math.random() * 2.4).toFixed(2) + 's'; s.style.setProperty('--sz', (9 + Math.random() * 10).toFixed(0) + 'px'); el.appendChild(s); }
      } else if (label(v).startsWith('<')) { el.innerHTML = label(v); } else if (TILESETS[setKey].live) { el.classList.add('liveTile'); if (v >= 2048) el.classList.add('crownTile'); el.innerHTML = (v >= 2048 ? '<i class="gs g1"></i><i class="gs g2"></i><i class="gs g3"></i>' : '') + '<span class="lv a' + k + '">' + label(v) + '</span>'; } else el.textContent = label(v);
      place(el, r, c);
      board.appendChild(el);
    }));
    $('score').textContent = score;
    $('best').textContent = best;
  }

  // sparkle burst where tiles merge
  function burst(r, c, big) {
    const b = document.createElement('div'); b.className = 'burst'; place(b, r, c);
    const n = big ? 12 : 7, cols = ['#fff6b0', '#ffd23a', '#ffffff', '#ffb347'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'), a = (i / n) * 6.283 + Math.random() * 0.5, d = 34 + Math.random() * (big ? 46 : 30);
      s.style.setProperty('--x', Math.cos(a) * d + 'px'); s.style.setProperty('--y', Math.sin(a) * d + 'px');
      s.style.setProperty('--s', (0.6 + Math.random() * 0.9).toFixed(2)); s.style.background = cols[i % 4];
      s.style.animationDelay = (Math.random() * 0.06).toFixed(2) + 's';
      b.appendChild(s);
    }
    board.appendChild(b); setTimeout(() => b.remove(), 800);
  }
  function mergedCells(before, after) {
    const s = new Set();
    after.forEach((row, r) => row.forEach((v, c) => { if (v > 2 && v !== before[r][c]) s.add(r + ',' + c); }));
    return s;
  }

  function start() {
    grid = Array.from({ length: N }, () => Array(N).fill(0));
    score = 0; prev = null; won = false; keepGoing = false;
    tickStop(); elapsed = 0; wasTicking = false; showTimes();
    best = playerBest(); bestAtStart = best; topAtStart = topOther(); tookTop = false; recordShown = false; milestones = new Set();
    G2048.addRandom(grid); G2048.addRandom(grid);
    rec = { start: grid.map(x => x.slice()), moves: [] };
    $('overlay').hidden = true;
    render(); showRpBtn();
  }

  function act(dir) {
    if (replaying || !$('overlay').hidden || !$('modal').hidden || !cur) return;
    const r = G2048.move(grid, dir);
    if (!r.moved) return;
    tickStart(); if ($('hintArrow')) $('hintArrow').hidden = true;
    prev = { grid: grid.map(x => x.slice()), score };
    const merged = mergedCells(grid, r.grid);
    grid = r.grid; score += r.score;
    if (score > best) { best = score; lb[cur] = { best: score, set: setKey, t: Date.now() }; saveLb(); showWho(); }
    const pos = G2048.addRandom(grid);
    rec.moves.push({ d: dir, p: pos ? [pos[0], pos[1], grid[pos[0]][pos[1]]] : null }); showRpBtn();
    render(pos, merged);
    if (fxOn) merged.forEach(k => { const [a, b] = k.split(',').map(Number); burst(a, b, grid[a][b] >= 128); });
    let top = 0;
    merged.forEach(k => { const [a, b] = k.split(',').map(Number); top = Math.max(top, grid[a][b]); });
    if (top) sfx.merge(top); else sfx.move();
    celebrate();
    if (!won && !keepGoing && grid.some(row => row.includes(2048))) {
      won = true; tickStop(); sfx.win();
      const bt = bestTimes(), old = bt[setKey]; let msg = t('win') + '  ⏱ ' + fmt(elapsed);
      if (old === undefined || Math.max(1, Math.round(elapsed)) < old) { bt[setKey] = Math.max(1, Math.round(elapsed)); ls.set('times2048', JSON.stringify(bt)); msg += old !== undefined ? '  🏅 ' + t('newBestTime') : '  🏅 ' + t('bestTimeSaved'); }
      const wn = recordWin(); toast('🏅 ' + t('winSaved') + ' #' + wn);
      showTimes(); showOverlay(msg, true);
    } else if (!G2048.canMove(grid)) { tickStop(); sfx.over(); showOverlay(t('over') + '  ⏱ ' + fmt(elapsed), false); }
  }

  let fxOn = ls.get('fx2048') !== 'off';
  function showFx() { document.body.classList.toggle('nofx', !fxOn); $('fx').style.opacity = fxOn ? 1 : 0.55; }
  let toastT = null;
  function toast(text) {
    const t = $('toast'); t.textContent = text; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }
  const MILES = [128, 256, 512, 1024];
  function celebrate() {
    let mx = 0; grid.forEach(r => r.forEach(v => { if (v > mx) mx = v; }));
    let delay = 200, did = false;
    MILES.forEach((m, k) => { if (mx >= m && !milestones.has(m)) { milestones.add(m); did = true; setTimeout(() => sfx.mile(k), delay); toast('🎉 ' + m + '!'); delay += 900; } });
    if (!tookTop && topAtStart > 0 && score > topAtStart) {
      tookTop = true; recordShown = true; setTimeout(() => sfx.record(), did ? delay : 250); toast('👑 ' + cur + ' ' + t('isNo1'));
    } else if (!recordShown && bestAtStart > 0 && score > bestAtStart) {
      recordShown = true; setTimeout(() => sfx.record(), did ? delay : 250); toast('🏆 ' + t('newHigh'));
    }
  }

  function showOverlay(text, canKeep) {
    $('msg').textContent = text;
    $('keep').hidden = !canKeep;
    const over = !canKeep && !!prev;   // game over: let the player look at the board or undo the last move
    $('ovReplay').textContent = '🎬 ' + t('replay');
    $('ovUndo').hidden = !over; $('ovView').hidden = !over; $('ovUndo').textContent = '↩ ' + t('undo');
    $('overlay').hidden = false;
  }

  // ---------- Hint: suggest a good move (2-ply look-ahead) ----------
  function heur(g) {
    let empty = 0, mx = 0, smooth = 0, mono = 0;
    const L = g.map(r => r.map(v => v ? Math.log2(v) : 0));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      if (!g[i][j]) empty++; else mx = Math.max(mx, L[i][j]);
      if (j < 3 && g[i][j] && g[i][j + 1]) smooth -= Math.abs(L[i][j] - L[i][j + 1]);
      if (i < 3 && g[i][j] && g[i + 1][j]) smooth -= Math.abs(L[i][j] - L[i + 1][j]);
    }
    const line = a => { let up = 0, dn = 0; for (let k = 0; k < 3; k++) { const d = a[k] - a[k + 1]; if (d > 0) up += d; else dn -= d; } return Math.min(up, dn); };
    for (let i = 0; i < 4; i++) { mono -= line(L[i]); mono -= line([L[0][i], L[1][i], L[2][i], L[3][i]]); }
    const corner = [L[0][0], L[0][3], L[3][0], L[3][3]].includes(mx) ? mx * 2 : 0;
    return empty * 2.7 + smooth * 0.25 + mono * 1.0 + corner;
  }
  function bestHint() {
    let best = -1, bs = -1e9;
    for (let d = 0; d < 4; d++) {
      const r = G2048.move(grid, d); if (!r.moved) continue;
      let s = r.score * 0.02;
      const cells = G2048.emptyCells(r.grid);
      if (!cells.length) s += heur(r.grid);
      else {
        let tot = 0, n = 0;
        const sample = cells.length > 8 ? cells.filter((_, i) => i % 2 === 0) : cells;
        sample.forEach(([i, j]) => {
          const g2 = r.grid.map(x => x.slice()); g2[i][j] = 2;
          let m2 = -1e9;
          for (let e = 0; e < 4; e++) { const q = G2048.move(g2, e); if (q.moved) m2 = Math.max(m2, heur(q.grid) + q.score * 0.02); }
          tot += m2 > -1e9 ? m2 : -500; n++;
        });
        s += tot / n;
      }
      if (s > bs) { bs = s; best = d; }
    }
    return best;
  }
  let hintT = null;
  function showHint() {
    if (replaying || !$('overlay').hidden || !$('modal').hidden) return;
    const d = bestHint(); if (d < 0) return;
    let el = $('hintArrow');
    if (!el) { el = document.createElement('div'); el.id = 'hintArrow'; board.appendChild(el); }
    el.textContent = ['←', '↑', '→', '↓'][d]; el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(hintT); hintT = setTimeout(() => { el.hidden = true; }, 1800);
    sfx.move();
  }
  $('hint').onclick = showHint;

  // ---------- Replay: watch the game you just played, step by step ----------
  function showRpBtn() { $('rpBtn').disabled = !rec.moves.length; }
  let rpFrames = [], rpI = 0, rpTimer = null, rpPlaying = false, rpSpeed = 1, rpSaved = null;
  const RP_MS = { 1: 800, 2: 400, 4: 180 };
  function buildFrames() {
    let g = rec.start.map(x => x.slice()), sc = 0;
    rpFrames = [{ grid: g.map(x => x.slice()), score: 0, pos: null, merged: null }];
    rec.moves.forEach(m => {
      const r = G2048.move(g, m.d), mg = mergedCells(g, r.grid);
      g = r.grid; sc += r.score;
      if (m.p) g[m.p[0]][m.p[1]] = m.p[2];
      rpFrames.push({ grid: g.map(x => x.slice()), score: sc, pos: m.p, merged: mg });
    });
  }
  function rpShow(i, quiet) {
    rpI = Math.max(0, Math.min(rpFrames.length - 1, i));
    const f = rpFrames[rpI];
    grid = f.grid.map(x => x.slice()); score = f.score;
    render(f.pos, f.merged);
    if (f.merged && fxOn) f.merged.forEach(k => { const [a, b] = k.split(',').map(Number); burst(a, b, grid[a][b] >= 128); });
    if (!quiet && soundOn) { let top = 0; if (f.merged) f.merged.forEach(k => { const [a, b] = k.split(',').map(Number); top = Math.max(top, grid[a][b]); }); if (top) sfx.merge(Math.min(top, 64)); else if (rpI) sfx.move(); }
    $('rpStep').textContent = rpI + ' / ' + (rpFrames.length - 1);
    $('rpSeek').max = rpFrames.length - 1; $('rpSeek').value = rpI;
    $('rpPlay').textContent = rpPlaying ? '⏸' : (rpI >= rpFrames.length - 1 ? '🔁' : '▶');
  }
  function rpStop() { rpPlaying = false; clearTimeout(rpTimer); }
  function rpTick() {
    if (!rpPlaying) return;
    if (rpI >= rpFrames.length - 1) { rpStop(); rpShow(rpI, true); return; }
    rpShow(rpI + 1);
    rpTimer = setTimeout(rpTick, RP_MS[rpSpeed]);
  }
  function rpPlay() {
    if (rpI >= rpFrames.length - 1) rpShow(0, true);
    rpPlaying = true; $('rpPlay').textContent = '⏸'; clearTimeout(rpTimer); rpTimer = setTimeout(rpTick, RP_MS[rpSpeed]);
  }
  function openReplay() {
    if (!rec.moves.length || replaying) return;
    tickStop();
    rpSaved = { grid: grid.map(x => x.slice()), score, ov: !$('overlay').hidden };
    replaying = true; document.body.classList.add('replaying');
    $('overlay').hidden = true; $('rpBar').hidden = false;
    buildFrames(); rpShow(0, true); rpPlay();
  }
  function closeReplay() {
    rpStop(); replaying = false; document.body.classList.remove('replaying'); $('rpBar').hidden = true;
    grid = rpSaved.grid; score = rpSaved.score; render();
    if (rpSaved.ov) $('overlay').hidden = false;
  }
  $('rpBtn').onclick = openReplay; $('ovReplay').onclick = openReplay; $('rpClose').onclick = closeReplay;
  $('rpPlay').onclick = () => { if (rpPlaying) { rpStop(); rpShow(rpI, true); } else rpPlay(); };
  $('rpNext').onclick = () => { rpStop(); rpShow(rpI + 1); };
  $('rpPrev').onclick = () => { rpStop(); rpShow(rpI - 1, true); };
  $('rpFirst').onclick = () => { rpStop(); rpShow(0, true); };
  $('rpSeek').oninput = e => { rpStop(); rpShow(+e.target.value, true); };
  $('rpSpd').onclick = () => { rpSpeed = rpSpeed === 1 ? 2 : rpSpeed === 2 ? 4 : 1; $('rpSpd').textContent = rpSpeed + '×'; };

  $('new').onclick = $('again').onclick = start;
  $('ovUndo').onclick = () => $('undo').click();
  $('ovView').onclick = () => { $('overlay').hidden = true; toast('↩ ' + t('undo') + ' / ' + t('new')); };
  $('keep').onclick = () => { keepGoing = true; $('overlay').hidden = true; tickStart(); };
  $('undo').onclick = () => {
    if (!prev) return;
    grid = prev.grid; score = prev.score; prev = null; rec.moves.pop(); showRpBtn();
    $('overlay').hidden = true; render(); sfx.move();
  };
  $('sndpack').onchange = e => { packKey = e.target.value; ls.set('pack2048', packKey); if (!soundOn) { soundOn = true; ls.set('sound2048', 'on'); showSnd(); } sfx.merge(64); e.target.blur(); };
  $('fx').onclick = () => { fxOn = !fxOn; ls.set('fx2048', fxOn ? 'on' : 'off'); showFx(); };
  $('whoBtn').onclick = () => nameModal(false);
  $('boardBtn').onclick = boardModal;
  $('langBtn').onclick = langModal;
  $('winsBtn').onclick = winsModal;
  $('sgBtn').onclick = sargamModal;
  $('snd').onclick = () => { if (soundOn && audioBlocked) { unlockAudio(); audioBlocked = false; setTimeout(() => sfx.move(), 80); return; } soundOn = !soundOn; ls.set('sound2048', soundOn ? 'on' : 'off'); showSnd(); sfx.move(); };
  $('theme').onchange = e => { themeKey = e.target.value; ls.set('theme2048', themeKey); applyTheme(); render(); e.target.blur(); };
  $('tileset').onchange = e => { setKey = e.target.value; ls.set('tiles2048', setKey); ensureSet3D(); showTimes(); render(); e.target.blur(); };

  const keys = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3, a: 0, w: 1, d: 2, s: 3 };
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' || !$('modal').hidden) return;
    if (e.key in keys) { e.preventDefault(); act(keys[e.key]); }
  });

  let sx = null, sy = 0, fired = false;
  const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1);
  document.addEventListener('touchstart', e => {
    const tg = e.target && e.target.tagName;
    if (!$('modal').hidden || tg === 'SELECT' || tg === 'INPUT' || tg === 'BUTTON') { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; fired = false;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (sx == null) return;
    const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
    if (!fired && Math.max(Math.abs(dx), Math.abs(dy)) >= 28) { fired = true; swipeNow = true; act(dirOf(dx, dy)); swipeNow = false; }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchend', e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (!fired && Math.max(Math.abs(dx), Math.abs(dy)) >= 24) { swipeNow = true; act(dirOf(dx, dy)); swipeNow = false; }
    sx = null;
  }, { passive: true });
  document.addEventListener('touchcancel', () => { sx = null; }, { passive: true });

  applyLang(); applyTheme(); showSnd(); showFx(); showWho(); ensureSet3D(); start();
  if (!cur || !lb[cur]) { if (cur && !lb[cur]) lb[cur] = { best: 0, set: '' }; if (!cur) nameModal(true); else { saveLb(); showWho(); } }
})();
