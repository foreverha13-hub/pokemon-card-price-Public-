/* 포켓몬 카드 시세 도감 — 정적 웹앱 (GitHub Pages 등 정적 호스팅용, 서버 없음)
 * 데이터: data/cards.json · data/sets.json · data/set_cards/<setId>.json · data/search_index.json
 */
(function(){
  'use strict';

  /* ------------------------------------------------------------ constants */
  const CP_DISC = '이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
  const CP_PRICE_NOTE = '표시 가격은 2026-12-21 쿠팡 파트너스 확인 기준 · 실제 가격은 쿠팡에서 확인하세요.';
  const CP_URL = {
    box: 'https://link.coupang.com/a/jE2pvIiCVU',
    toploader: 'https://link.coupang.com/a/jE2PyvwMkC',
    sleeve: 'https://link.coupang.com/a/jE2yqtsc7o',
    binder: 'https://link.coupang.com/a/jE2uEt1sd2'
  };
  const CP_LINK_ATTRS = 'target="_blank" rel="noopener noreferrer sponsored"';
  const KIT_URL = 'https://www.latpeed.com/products/zVjfd';
  const KMONG_KIT_URL = 'https://kmong.com/gig/965259';

  const TABS = [
    ['popular', '인기 TOP'], ['sets', '세트 도감'], ['ranking', '시세 랭킹'], ['korean', '한글판 시세'],
    ['search', '카드 검색'], ['fav', '관심'], ['own', '보유']
  ];
  const SET_GROUPS = [
    ['', '전체'], ['me', '메가/최신'], ['sv', '스칼렛&바이올렛'], ['swsh', '소드&실드'],
    ['sm', '썬&문'], ['xy', 'XY'], ['bw', '블랙&화이트'], ['old', '구판 (DP~베이스)'], ['etc', '기타 (킷·프로모·Pocket)']
  ];
  const SET_GROUP_IDS = {
    old: ['dp', 'pl', 'hgss', 'ecard', 'ex', 'base', 'neo', 'gym', 'lc', 'col'],
    etc: ['tk', 'pop', 'mc', 'tcgp', 'misc']
  };
  const CATS = [['', '전체'], ['pokemon', '포켓몬'], ['trainer', '트레이너'], ['energy', '에너지']];
  const RARITIES = [['', '전체'], ['sar', 'SAR·SIR'], ['ur', 'UR 골드'], ['mur', 'MUR'], ['ma', 'MA'], ['hr', 'HR·시크릿'], ['sr', 'SR 풀아트'], ['rr', 'RR'], ['ar', 'AR']];
  const RARITY_EN = { sar: 'Special illustration rare', ar: 'Illustration rare', ur: 'Hyper rare', mur: 'Mega Hyper Rare', ma: 'Mega Attack Rare', hr: 'Secret Rare', sr: 'Ultra Rare', rr: 'Double rare', rare: 'Rare' };
  const TYPES = [['', '전체'], ['fire', '불꽃'], ['water', '물'], ['lightning', '번개'], ['grass', '풀'], ['psychic', '초'], ['fighting', '격투'], ['darkness', '악'], ['metal', '강철'], ['dragon', '드래곤'], ['colorless', '무색']];
  const POPULAR_SORTS = [['popular', '인기순'], ['price_desc', '시세 높은순'], ['price_asc', '시세 낮은순'], ['kr_desc', '한글판 가격 높은순'], ['name', '이름순']];

  /* ------------------------------------------------------------ state */
  const state = {
    loaded: false,
    updatedAt: null,
    rates: { usd_krw: 1342.236277, eur_krw: 1433.9258, updated_at: '2026-12-21', source: 'open.er-api.com' },
    cards: [], pricedIds: new Set(), krById: {},
    total: 0, koreanCount: 0, setsCount: 0
  };
  let cardMap = new Map();          // cards.json 의 대표(시세 있는) 카드
  let tab = 'popular';
  let popularShown = 24, koreanShown = 24, rankingShown = 40, popularSort = 'popular';
  let currentCardId = null;
  let sheetOpen = false;
  let sheetMode = 'card';
  let returnSetId = null;
  let setSheet = null;
  const setDetailCache = new Map();

  const catalogState = { loaded: false, loading: false, error: null, sets: [], series: [], hasDetailList: [], _ids: null, q: '', group: '', sort: 'new' };
  const indexState = { loaded: false, loading: false, error: null, cards: [], keywords: {}, byId: {}, _keys: [] };
  const searchState = { q: '', category: '', rarity: '', type: '', set: '', sort: 'relevance', shown: 60, items: [], total: 0, loading: false, error: null, note: null, searched: false };

  /* ------------------------------------------------------------ utils */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const nfKR = new Intl.NumberFormat('ko-KR');
  const nfUS = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function fmtKRW(n){ return (n == null || isNaN(n)) ? '—' : '₩' + nfKR.format(Math.round(n)); }
  function fmtUSD(n){ return (n == null || isNaN(n)) ? '—' : '$' + nfUS.format(n); }
  function fmtEUR(n){ return (n == null || isNaN(n)) ? '—' : '€' + nfUS.format(n); }
  function fmtKst(iso){
    if(!iso) return '—';
    const d = new Date(iso);
    if(isNaN(d)) return iso;
    try {
      return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch(e){ return d.toLocaleString(); }
  }
  function shortUrl(u){ return String(u || '').replace(/^https?:\/\//, ''); }
  function pctText(p){ if(p == null || isNaN(p)) return ''; const s = p > 0 ? '+' : ''; return s + p.toFixed(1) + '%'; }
  function pctClass(p){ return p > 0.05 ? 'up' : (p < -0.05 ? 'down' : 'flat'); }
  function normText(s){ return String(s == null ? '' : s).toLowerCase(); }
  function fmtDateDot(d){ return d ? String(d).replace(/-/g, '.') : '발매일 미상'; }
  function toast(msg){
    const t = $('#toast'); if(!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._tmr); toast._tmr = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function variantKo(v){ return { holofoil: '홀로포일', 'reverse-holofoil': '리버스 홀로', normal: '노멀', '1stEditionHolofoil': '1st 에디션 홀로', '1stEditionNormal': '1st 에디션 노멀', unlimitedHolofoil: '언리미티드 홀로' }[v] || v; }
  function fetchJSON(url){ return fetch(url).then(r => { if(!r.ok) throw new Error('http ' + r.status); return r.json(); }); }

  /* ------------------------------------------------------------ localStorage (key per item) */
  function isFav(id){ try { return localStorage.getItem('fav:' + id) === '1'; } catch(e){ return false; } }
  function setFav(id, on){ try { if(on) localStorage.setItem('fav:' + id, '1'); else localStorage.removeItem('fav:' + id); } catch(e){} }
  function getOwn(id){ try { const n = parseInt(localStorage.getItem('own:' + id) || '0', 10); return isNaN(n) ? 0 : Math.max(0, n); } catch(e){ return 0; } }
  function setOwn(id, n){ try { if(n > 0) localStorage.setItem('own:' + id, String(n)); else localStorage.removeItem('own:' + id); } catch(e){} }
  function favIds(){
    const out = [];
    try {
      for(let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if(k && k.indexOf('fav:') === 0 && localStorage.getItem(k) === '1') out.push(k.slice(4));
      }
    } catch(e){}
    return out;
  }
  function ownEntries(){
    const out = [];
    try {
      for(let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i);
        if(k && k.indexOf('own:') === 0){ const n = parseInt(localStorage.getItem(k) || '0', 10); if(n > 0) out.push([k.slice(4), n]); }
      }
    } catch(e){}
    return out;
  }

  /* ------------------------------------------------------------ values */
  function cardUsd(c){ if(!c) return null; if(typeof c.usd === 'number') return c.usd; if(c.usd && c.usd.market != null) return c.usd.market; return null; }
  function cardEur(c){ if(!c) return null; if(typeof c.eur === 'number') return c.eur; if(c.eur && c.eur.trend != null) return c.eur.trend; if(c.eur && c.eur.avg != null) return c.eur.avg; return null; }
  // 한글판 참고가 폴백: 카드 자체의 kr → id 기준 kr 색인(대표 카드 밖 보강분 포함)
  function krOf(c){ if(!c) return null; if(c.kr && c.kr.price != null) return c.kr; const k = state.krById[c.id]; return (k && k.price != null) ? k : null; }
  function cardKr(c){ const k = krOf(c); return k ? k.price : null; }
  function wonOf(c){
    const u = cardUsd(c); if(u != null) return u * state.rates.usd_krw;
    const e = cardEur(c); if(e != null) return e * state.rates.eur_krw;
    return null;
  }
  function globalConverted(c){
    const u = cardUsd(c); if(u != null) return { val: u * state.rates.usd_krw, cur: 'USD' };
    const e = cardEur(c); if(e != null) return { val: e * state.rates.eur_krw, cur: 'EUR' };
    return null;
  }
  function latestKrChecked(){
    let mx = '';
    for(const k in state.krById){ const ck = state.krById[k] && state.krById[k].checked; if(ck && ck > mx) mx = ck; }
    return mx;
  }

  /* ------------------------------------------------------------ images (TCGdex CDN, webp → png 폴백) */
  function cardArt(c, size, eager){
    if(!c || !c.img) return null;
    const base = c.img;
    let src, fb;
    if(size === 'high'){ src = base + '/high.webp'; fb = base + '/high.png|' + base + '/low.webp|' + base + '/low.png'; }
    else { src = base + '/low.webp'; fb = base + '/low.png'; }
    return '<img src="' + esc(src) + '" data-fb="' + esc(fb) + '" alt=""' + (eager ? '' : ' loading="lazy"') + ' decoding="async">';
  }
  function logoInner(url, text){
    const mono = '<span class="set-mono">' + esc(String(text || '?').slice(0, 1)) + '</span>';
    if(!url) return mono;
    return '<img src="' + esc(url) + '.webp" data-fb="' + esc(url + '.png') + '" alt="" loading="lazy" decoding="async">' + mono;
  }
  // <img> 로드 실패 시 data-fb 의 다음 후보로 넘기고, 다 실패하면 숨김 (로고는 첫 글자 대체 표시)
  document.addEventListener('error', e => {
    const el = e.target;
    if(!el || el.tagName !== 'IMG') return;
    const fb = (el.getAttribute('data-fb') || '').split('|').filter(Boolean);
    if(fb.length){ el.setAttribute('data-fb', fb.slice(1).join('|')); el.src = fb[0]; return; }
    el.style.display = 'none';
    el.classList.add('img-failed');
    el.setAttribute('data-failed', '1');
  }, true);

  /* ------------------------------------------------------------ coupang partners · latpeed kit */
  const CP_PILLS_HTML =
    '<a class="cp-pill" href="' + CP_URL.toploader + '" ' + CP_LINK_ATTRS + '><b>탑로더</b><span class="p">11,920원</span></a>' +
    '<a class="cp-pill" href="' + CP_URL.sleeve + '" ' + CP_LINK_ATTRS + '><b>슬리브</b><span class="p">8,900원</span></a>' +
    '<a class="cp-pill" href="' + CP_URL.binder + '" ' + CP_LINK_ATTRS + '><b>바인더</b><span class="p">9,890원</span></a>' +
    '<a class="cp-pill" href="' + CP_URL.box + '" ' + CP_LINK_ATTRS + '><b>부스터 박스</b><span class="p">52,900원</span></a>';
  const CP_ITEMS_HTML =
    '<div class="cp-grid">' +
      '<a class="cp-item" href="' + CP_URL.box + '" ' + CP_LINK_ATTRS + '>' +
        '<img class="cp-thumb" src="assets/cp-box.jpg" alt="" loading="lazy" width="56" height="56">' +
        '<span class="cp-info"><span class="cp-tag">부스터 박스</span><span class="cp-name">포켓몬카드 MEGA 메가브레이브 1박스 (30팩)</span><span class="cp-desc">최신 MEGA 확장팩 · 한글판</span></span>' +
        '<span class="cp-price">52,900원</span>' +
      '</a>' +
      '<a class="cp-item" href="' + CP_URL.toploader + '" ' + CP_LINK_ATTRS + '>' +
        '<img class="cp-thumb" src="assets/cp-toploader.jpg" alt="" loading="lazy" width="56" height="56">' +
        '<span class="cp-info"><span class="cp-tag">탑로더</span><span class="cp-name">PITTO LIFE 35PT 탑로더+슬리브 세트 (100개)</span><span class="cp-desc">하드 케이스 카드 보호</span></span>' +
        '<span class="cp-price">11,920원</span>' +
      '</a>' +
      '<a class="cp-item" href="' + CP_URL.sleeve + '" ' + CP_LINK_ATTRS + '>' +
        '<img class="cp-thumb" src="assets/cp-sleeve.jpg" alt="" loading="lazy" width="56" height="56">' +
        '<span class="cp-info"><span class="cp-tag">슬리브</span><span class="cp-name">마스픽 포켓몬카드 슬림핏 슬리브 (300매)</span><span class="cp-desc">65×90mm · 퍼펙트 핏</span></span>' +
        '<span class="cp-price">8,900원</span>' +
      '</a>' +
      '<a class="cp-item" href="' + CP_URL.binder + '" ' + CP_LINK_ATTRS + '>' +
        '<img class="cp-thumb" src="assets/cp-binder.jpg" alt="" loading="lazy" width="56" height="56">' +
        '<span class="cp-info"><span class="cp-tag">바인더</span><span class="cp-name">와이앤코 9포켓 양면 카드앨범 (20매)</span><span class="cp-desc">9포켓 · 블랙</span></span>' +
        '<span class="cp-price">9,890원</span>' +
      '</a>' +
    '</div>';

  function cpSheetBlock(title){
    return '<section class="cp-block" aria-label="' + esc(title) + '">' +
      '<div class="cp-head"><h3 class="cp-title">' + esc(title) + '</h3><span class="cp-note">쿠팡 파트너스</span></div>' +
      '<div class="cp-list">' + CP_PILLS_HTML + '</div>' +
      '<p class="cp-disc">' + CP_DISC + '</p>' +
    '</section>';
  }
  function cpRecommendSection(){
    return '<section class="cp-sec" aria-label="구매 팁 · 추천 용품">' +
      '<div class="sec-head"><h2 class="sec-title">구매 팁 · 추천 용품</h2><span class="sec-note">쿠팡 파트너스</span></div>' +
      '<p class="cp-tip">간직할 카드는 <b>슬리브 → 탑로더</b> 순서로 이중 보호하고, 부스터 박스는 개봉 전 구성과 정가를 확인하세요.</p>' +
      CP_ITEMS_HTML +
      '<p class="cp-disc">' + CP_DISC + '<br>' + CP_PRICE_NOTE + '</p>' +
    '</section>';
  }
  function kitBanner(){
    return '<section class="kit-banner" aria-label="포켓몬 카드 수집 키트">' +
      '<img class="kit-thumb" src="assets/kit-thumb.jpg" alt="" loading="lazy" width="480" height="480">' +
      '<div class="kit-info">' +
        '<span class="kit-tag">직접 만든 엑셀 키트 · AI 머니노트</span>' +
        '<h3 class="kit-title">포켓몬 카드 시세 비교·수집 체크리스트 엑셀 키트</h3>' +
        '<p class="kit-desc">글로벌·한글판 시세를 같은 원화로 비교하고, 보유 카드·매입 장부·세트별 수집률을 엑셀 하나로 관리하세요.</p>' +
        '<div class="kit-btns">' +
          '<a class="btn key kit-btn" href="' + KIT_URL + '" target="_blank" rel="noopener noreferrer">키트 보러가기 · 18,000원 →</a>' +
          '<a class="btn kit-btn-alt" href="' + KMONG_KIT_URL + '" target="_blank" rel="noopener noreferrer">크몽에서 받기 · 18,000원 →</a>' +
        '</div>' +
      '</div>' +
    '</section>';
  }
  function kitCtaBlock(){
    return '<div class="kit-cta-wrap">' +
      '<a class="kit-cta" href="' + KIT_URL + '" target="_blank" rel="noopener noreferrer" aria-label="포켓몬 카드 시세 비교·수집 체크리스트 엑셀 키트 보러가기 (래피드)">' +
      '<img class="kit-cta-thumb" src="assets/kit-thumb.jpg" alt="" loading="lazy" width="480" height="480">' +
      '<span class="kit-cta-body"><span class="kit-cta-title">이 카드 시세를 엑셀로 정리하고 싶다면</span>' +
      '<span class="kit-cta-sub">포켓몬 카드 시세 비교·수집 체크리스트 엑셀 키트 · 18,000원</span></span>' +
      '<span class="kit-cta-arrow" aria-hidden="true">→</span></a>' +
      '<a class="kit-cta-alt" href="' + KMONG_KIT_URL + '" target="_blank" rel="noopener noreferrer">같은 키트 크몽에서도 받기 · 18,000원 ↗</a>' +
      '</div>';
  }

  /* ------------------------------------------------------------ load */
  function applyLoad(d){
    if(!d) return;
    state.updatedAt = d.updated_at || state.updatedAt;
    state.rates = d.rates || state.rates;
    state.cards = Array.isArray(d.cards) ? d.cards : [];
    state.total = d.total != null ? d.total : state.cards.length;
    state.koreanCount = d.korean_count != null ? d.korean_count : state.cards.filter(c => c.kr).length;
    if(d.sets_count != null) state.setsCount = d.sets_count;
    state.pricedIds = new Set();
    state.krById = {};
    cardMap = new Map();
    for(const c of state.cards){
      cardMap.set(c.id, c);
      state.pricedIds.add(c.id);
      if(c.kr && c.kr.price != null) state.krById[c.id] = c.kr;
    }
    state.loaded = true;
    renderHeader();
    renderTabs();
    renderView();
  }

  function renderHeader(){
    $('#updatedAt').textContent = fmtKst(state.updatedAt) + ' (KST)';
    $('#rateUsd').textContent = 'US$1 = ' + fmtKRW(state.rates.usd_krw);
    $('#rateEur').textContent = '€1 = ' + fmtKRW(state.rates.eur_krw);
    $('#rateDate').textContent = '환율 기준 ' + (state.rates.updated_at || '—') + ' · ' + (state.rates.source || 'open.er-api.com');
    $('#heroCounts').textContent = '대표 카드 ' + state.total + '장 · 한글판 참고 시세 ' + state.koreanCount + '장' + (state.setsCount ? ' · 세트 ' + state.setsCount + '개' : '');
    const fu = $('#footUpdatedAt'); if(fu) fu.textContent = fmtKst(state.updatedAt) + ' (KST)';
    const ft = $('#footTotal'); if(ft) ft.textContent = state.total || '—';
    const fk = $('#footKorean'); if(fk) fk.textContent = state.koreanCount || '—';
    const fs = $('#footSets'); if(fs) fs.textContent = state.setsCount || '—';
  }

  function renderTabs(){
    const favN = favIds().length, ownN = ownEntries().length;
    const setN = (catalogState.sets && catalogState.sets.length) || state.setsCount || 0;
    $('#tabs').innerHTML = TABS.map(([id, label]) => {
      let cnt = '';
      if(id === 'fav' && favN) cnt = ' <span class="cnt">' + favN + '</span>';
      if(id === 'own' && ownN) cnt = ' <span class="cnt">' + ownN + '</span>';
      if(id === 'sets' && setN) cnt = ' <span class="cnt">' + setN + '</span>';
      return '<button class="tab' + (tab === id ? ' active' : '') + '" data-tab="' + id + '" role="tab" aria-selected="' + (tab === id) + '">' + label + cnt + '</button>';
    }).join('');
  }

  /* ------------------------------------------------------------ tiles */
  function tile(c, opts){
    opts = opts || {};
    const id = c.id;
    const fav = isFav(id), own = getOwn(id);
    const title = c.ko || c.name || id;
    const subParts = [];
    if(c.ko && c.name) subParts.push(c.name);
    if(c.setKo || c.setName) subParts.push(c.setKo || c.setName);
    if(c.num) subParts.push('#' + c.num);
    const sub = subParts.filter(Boolean).join(' · ');
    const rk = c.rarityKo || c.rarity || '';
    const art = cardArt(c, 'low') || ('<div class="tile-ph"><span>' + esc(c.setKo || c.setName || '') + '</span><b>' + esc(title) + '</b></div>');
    const uVal = cardUsd(c), eVal = cardEur(c), kVal = cardKr(c);
    let priceHtml;
    if(uVal != null){
      priceHtml = '<div class="tile-price">' + fmtUSD(uVal) + ' <span class="won">≈ ' + fmtKRW(wonOf(c)) + '</span></div>';
    } else if(eVal != null){
      priceHtml = '<div class="tile-price">' + fmtEUR(eVal) + ' <span class="won">≈ ' + fmtKRW(wonOf(c)) + '</span></div>';
    } else {
      priceHtml = '<div class="tile-price dash">' + (state.pricedIds.has(id) ? '시세 —' : '대표 시세 없음') + '</div>';
    }
    const krHtml = kVal != null
      ? '<div class="tile-kr"><span>한글판</span><b>' + fmtKRW(kVal) + '</b></div>' : '';
    return '<article class="tile" data-open="' + esc(id) + '" tabindex="0" role="button" aria-label="' + esc(title) + ' 상세 보기">' +
      '<div class="tile-art">' + art +
        (opts.rank ? '<span class="rank">#' + opts.rank + '</span>' : '') +
        (rk ? '<span class="rarity">' + esc(rk) + '</span>' : '') +
      '</div>' +
      '<div class="tile-body">' +
        '<div class="tile-name">' + esc(title) + '</div>' +
        '<div class="tile-sub">' + esc(sub) + '</div>' +
        priceHtml + krHtml +
      '</div>' +
      '<div class="tile-actions">' +
        '<button class="act' + (fav ? ' on' : '') + '" type="button" data-act="fav" data-id="' + esc(id) + '" aria-pressed="' + fav + '" aria-label="관심 ' + (fav ? '해제' : '추가') + '">' +
          '<svg class="glyph" aria-hidden="true"><use href="#glyph-heart"></use></svg><span>관심</span></button>' +
        '<button class="act' + (own > 0 ? ' on' : '') + '" type="button" data-act="own" data-id="' + esc(id) + '" aria-pressed="' + (own > 0) + '" aria-label="보유 ' + (own > 0 ? '해제' : '추가') + '">' +
          '<svg class="glyph" aria-hidden="true"><use href="#glyph-check"></use></svg><span>' + (own > 0 ? '보유 ' + own : '보유') + '</span></button>' +
      '</div>' +
    '</article>';
  }

  /* ------------------------------------------------------------ views */
  function sortedPopular(){
    const arr = state.cards.slice();
    if(popularSort === 'price_desc') arr.sort((a, b) => (wonOf(b) == null ? -1 : wonOf(b)) - (wonOf(a) == null ? -1 : wonOf(a)));
    else if(popularSort === 'price_asc') arr.sort((a, b) => (wonOf(a) == null ? Infinity : wonOf(a)) - (wonOf(b) == null ? Infinity : wonOf(b)));
    else if(popularSort === 'kr_desc') arr.sort((a, b) => (cardKr(b) || -1) - (cardKr(a) || -1));
    else if(popularSort === 'name') arr.sort((a, b) => String(a.ko || a.name || '').localeCompare(String(b.ko || b.name || ''), 'ko'));
    return arr;
  }

  function renderView(){
    const v = $('#view');
    if(!state.loaded){ v.innerHTML = '<div class="empty small">시세 데이터를 불러오는 중…</div>'; return; }
    if(tab === 'popular'){
      const all = sortedPopular();
      const list = all.slice(0, popularShown);
      v.innerHTML =
        '<div class="sec-head"><h2 class="sec-title">인기 카드 TOP</h2><span class="sec-note">' + state.total + '장 중 ' + list.length + '장</span></div>' +
        '<div class="toolbar"><span class="lbl">정렬</span><div class="select-wrap"><select id="popularSort" class="select" aria-label="인기 카드 정렬">' +
          POPULAR_SORTS.map(o => '<option value="' + o[0] + '"' + (popularSort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
        '</select><svg class="glyph chev" aria-hidden="true"><use href="#glyph-chevron-down"></use></svg></div></div>' +
        '<div class="grid">' + list.map(c => tile(c)).join('') + '</div>' +
        (popularShown < all.length ? '<div class="more-wrap"><button class="btn wide" type="button" data-more="popular">더 보기 (' + Math.min(24, all.length - popularShown) + '장)</button></div>' : '') +
        kitBanner() +
        cpRecommendSection();
    } else if(tab === 'ranking'){
      const allRanked = state.cards.filter(c => wonOf(c) != null).sort((a, b) => wonOf(b) - wonOf(a));
      const ranked = allRanked.slice(0, rankingShown);
      v.innerHTML =
        '<div class="sec-head"><h2 class="sec-title">시세 랭킹</h2><span class="sec-note">TCGplayer USD 기준 상위 ' + ranked.length + '장</span></div>' +
        '<div class="grid">' + ranked.map((c, i) => tile(c, { rank: i + 1 })).join('') + '</div>' +
        (rankingShown < allRanked.length ? '<div class="more-wrap"><button class="btn wide" type="button" data-more="ranking">더 보기 (24장)</button></div>' : '');
    } else if(tab === 'korean'){
      const krCards = state.cards.filter(c => cardKr(c) != null).sort((a, b) => cardKr(b) - cardKr(a));
      const list = krCards.slice(0, koreanShown);
      const lk = latestKrChecked();
      v.innerHTML =
        '<p class="disclaimer">한글판 시세는 스냅홀로·포케폴리오·TCG뉴스 등 공개 자료에서 확인한 <b>미감정 참고값</b>이에요.' + (lk ? ' 최근 확인일 ' + esc(lk) + ' ·' : '') + ' 카드 상태와 거래 시점에 따라 실제 거래가와 다를 수 있어요.</p>' +
        '<div class="sec-head"><h2 class="sec-title">한글판 참고 시세</h2><span class="sec-note">' + krCards.length + '장 · 원화 높은 순</span></div>' +
        '<div class="grid">' + list.map(c => tile(c)).join('') + '</div>' +
        (koreanShown < krCards.length ? '<div class="more-wrap"><button class="btn wide" type="button" data-more="korean">더 보기 (' + Math.min(24, krCards.length - koreanShown) + '장)</button></div>' : '');
    } else if(tab === 'sets'){
      mountSets();
    } else if(tab === 'search'){
      mountSearch();
    } else if(tab === 'fav' || tab === 'own'){
      renderFavOwn(tab);
    }
  }

  function renderFavOwn(kind){
    const v = $('#view');
    const entries = kind === 'fav' ? favIds().map(id => [id, 1]) : ownEntries();
    if(!entries.length){
      v.innerHTML = kind === 'fav'
        ? '<div class="empty"><h3>아직 관심 카드가 없어요</h3><p>카드의 관심 버튼을 누르면 여기에 모여요.</p><button class="btn key" type="button" data-tab="popular">인기 카드 보기</button></div>'
        : '<div class="empty"><h3>아직 보유 카드가 없어요</h3><p>카드의 보유 버튼을 누르고 수량을 조절해 보세요.</p><button class="btn key" type="button" data-tab="popular">인기 카드 보기</button></div>';
      return;
    }
    let head = '';
    if(kind === 'fav'){
      head = '<div class="sec-head"><h2 class="sec-title">관심 카드</h2><span class="sec-note">' + entries.length + '장</span></div>';
    } else {
      let qty = 0, g = 0, k = 0, kCov = false;
      for(const [id, n] of entries){
        const c = cardMap.get(id); if(!c) continue;
        qty += n;
        const w = wonOf(c); if(w != null) g += w * n;
        const kk = cardKr(c); if(kk != null){ k += kk * n; kCov = true; }
      }
      head = '<div class="sec-head"><h2 class="sec-title">내 보유 카드</h2><span class="sec-note">' + entries.length + '종 · ' + qty + '장</span></div>' +
        '<section class="summary">' +
          '<div><span class="lbl">추정 가치 (글로벌 시세 원화 환산)</span><strong>' + fmtKRW(g) + '</strong></div>' +
          (kCov ? '<div><span class="lbl">한글판 참고가 기준 합계</span><strong>' + fmtKRW(k) + '</strong></div>' : '') +
          '<p class="fine">US$1 = ' + fmtKRW(state.rates.usd_krw) + ' 환율 기준 · 보유 수량 × 대표 시세 단순 합산 참고값이에요.</p>' +
        '</section>';
    }
    let needIdx = false;
    const cardsHtml = entries.map(([id]) => {
      const c = cardMap.get(id) || (indexState.byId && indexState.byId[id]);
      if(c) return tile(c);
      if(!indexState.loaded && !indexState.error) needIdx = true;
      const msg = indexState.error ? '카드 정보를 찾지 못했어요' : (indexState.loaded ? '카드 정보를 찾지 못했어요' : '불러오는 중…');
      return '<div class="tile"><div class="tile-art"><div class="tile-ph"><span>' + msg + '</span><b>' + esc(id) + '</b></div></div></div>';
    }).join('');
    v.innerHTML = head + '<div class="grid">' + cardsHtml + '</div>';
    if(needIdx){
      const p = indexState.loading ? indexState._promise : ensureSearchIndex();
      Promise.resolve(p).then(() => { if(tab === 'fav' || tab === 'own') renderFavOwn(tab); });
    }
  }

  /* ------------------------------------------------------------ set dex */
  function setIdOfCard(cid){
    if(!catalogState._ids) catalogState._ids = (catalogState.sets || []).map(s => s.id).filter(Boolean).sort((a, b) => b.length - a.length);
    for(const sid of catalogState._ids){ if(cid.indexOf(sid + '-') === 0) return sid; }
    return null;
  }
  function ownedBySetCounts(){
    const counts = {};
    for(const e of ownEntries()){
      const sid = setIdOfCard(e[0]);
      if(sid) counts[sid] = (counts[sid] || 0) + 1;
    }
    return counts;
  }

  function ensureCatalog(force){
    if(catalogState.loading) return catalogState._promise || Promise.resolve();
    if(catalogState.loaded && !force) return Promise.resolve();
    catalogState.loading = true; catalogState.error = null;
    if(tab === 'sets') renderSets();
    catalogState._promise = fetchJSON('data/sets.json').then(d => {
      const detailIds = Array.isArray(d.has_detail) ? d.has_detail : [];
      catalogState.sets = (d.sets || []).map(s => Object.assign({}, s, { hasDetail: detailIds.indexOf(s.id) >= 0 }));
      catalogState.series = d.series || [];
      catalogState.hasDetailList = detailIds.slice();
      catalogState._ids = null;
      catalogState.loaded = true;
    }).catch(() => {
      catalogState.error = '세트 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
    }).then(() => {
      catalogState.loading = false;
      renderTabs();
      if(tab === 'sets') renderSets();
      if(tab === 'search'){
        if($('#setSelect')) buildSetSelectOptions();
        if(!searchState.searched) renderSearchIdle();
      }
    });
    return catalogState._promise;
  }

  function mountSets(){
    if(!catalogState.loaded && !catalogState.loading && !catalogState.error){ ensureCatalog(); return; }
    renderSets();
  }

  function filteredSets(){
    const q = normText(catalogState.q).trim();
    const g = catalogState.group;
    const gids = g ? (SET_GROUP_IDS[g] || [g]) : null;
    let list = (catalogState.sets || []).filter(s => {
      if(gids && gids.indexOf((s.serie && s.serie.id) || '') < 0) return false;
      if(!q) return true;
      const hay = [s.id, s.name, s.ko, s.serie && s.serie.name, s.serie && s.serie.ko, s.releaseDate].filter(Boolean).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    const sort = catalogState.sort;
    list = list.slice().sort((a, b) => {
      if(sort === 'old') return String(a.releaseDate || '').localeCompare(String(b.releaseDate || ''));
      if(sort === 'name') return String(a.ko || a.name || '').localeCompare(String(b.ko || b.name || ''), 'ko');
      return String(b.releaseDate || '').localeCompare(String(a.releaseDate || ''));
    });
    return list;
  }

  function setTile(s, owned){
    owned = owned || {};
    const ko = s.ko || '';
    const logo = logoInner(s.logo, ko || s.name || '?');
    const ser = s.serie ? (s.serie.ko || s.serie.name || '') : '';
    const counts = [];
    if(s.official != null) counts.push('정규 ' + s.official);
    if(s.total != null){
      counts.push('전체 ' + s.total);
      if(s.official != null && s.total > s.official) counts.push('+' + (s.total - s.official));
    }
    const ownN = owned[s.id] || 0;
    return '<article class="set-tile" data-open-set="' + esc(s.id) + '" tabindex="0" role="button" aria-label="' + esc(ko || s.name) + ' 세트 구성 보기">' +
      '<div class="set-logo">' + logo + '</div>' +
      '<div class="set-body">' +
        '<div class="set-name">' + esc(ko || s.name || s.id) + '</div>' +
        (ko && s.name ? '<div class="set-en">' + esc(s.name) + '</div>' : '') +
        '<div class="set-sub">' + esc([ser, s.id, fmtDateDot(s.releaseDate)].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="set-counts">' + esc(counts.join(' · ')) + (s.hasDetail ? ' <span class="set-tag">카드 구성</span>' : '') + (ownN ? ' · <b>보유 ' + ownN + '종</b>' : '') + '</div>' +
      '</div>' +
    '</article>';
  }

  function renderSets(){
    if(tab !== 'sets') return;
    const v = $('#view');
    if(!catalogState.loaded && catalogState.loading && !(catalogState.sets || []).length){
      v.innerHTML = '<div class="sec-head"><h2 class="sec-title">세트 도감</h2></div><div class="empty small">전체 세트 목록을 불러오는 중…</div>';
      return;
    }
    if(!catalogState.loaded && catalogState.error){
      v.innerHTML = '<div class="sec-head"><h2 class="sec-title">세트 도감</h2></div>' +
        '<div class="empty"><h3>세트 목록을 불러오지 못했어요</h3><p>' + esc(catalogState.error) + '</p>' +
        '<button class="btn key" type="button" data-retry-sets>다시 시도</button></div>';
      return;
    }
    const total = (catalogState.sets || []).length;
    const list = filteredSets();
    const owned = ownedBySetCounts();
    v.innerHTML =
      '<div class="sec-head"><h2 class="sec-title">세트 도감</h2><span class="sec-note">전체 ' + total + '세트 · 시리즈 ' + (catalogState.series || []).length + '개</span></div>' +
      '<p class="disclaimer">TCGdex의 전체 영문판 세트 목록이에요. 한글명은 주요 세트를 한글판·일본판 확장팩 이름으로 맞춘 참고 표기예요. <b>카드 구성</b> 표시가 있는 주요 세트는 세트 구성·수집률·등급순 카드 목록까지 볼 수 있어요.</p>' +
      '<div class="set-controls">' +
        '<div class="searchbar" style="margin-bottom:0">' +
          '<input id="setQInput" class="input" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="세트 이름 검색 (한글·영문·세트 코드)" value="' + esc(catalogState.q) + '">' +
          '<div class="select-wrap" style="flex:0 0 118px"><select id="setSort" class="select" aria-label="세트 정렬">' +
            '<option value="new"' + (catalogState.sort === 'new' ? ' selected' : '') + '>최신순</option>' +
            '<option value="old"' + (catalogState.sort === 'old' ? ' selected' : '') + '>오래된순</option>' +
            '<option value="name"' + (catalogState.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
          '</select><svg class="glyph chev" aria-hidden="true"><use href="#glyph-chevron-down"></use></svg></div>' +
        '</div>' +
        '<div class="chips" id="setGroupChips">' + SET_GROUPS.map(g => '<button class="chip' + (catalogState.group === g[0] ? ' active' : '') + '" type="button" data-sgroup="' + g[0] + '">' + g[1] + '</button>').join('') + '</div>' +
      '</div>' +
      '<div id="setCountHead" class="result-head">' + (catalogState.q ? '검색 결과 ' : '') + list.length + '세트</div>' +
      '<div id="setList" class="set-grid">' + list.map(s => setTile(s, owned)).join('') + '</div>' +
      '<div id="setEmpty" class="empty small"' + (list.length ? ' hidden' : '') + '>조건에 맞는 세트가 없어요. 검색어나 시리즈 필터를 바꿔 보세요.</div>';
    const inp = $('#setQInput');
    let tmr = null;
    inp.addEventListener('input', () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => { catalogState.q = inp.value.trim(); paintSetList(); }, 140);
    });
    inp.addEventListener('keydown', e => {
      if(e.key === 'Enter'){ e.preventDefault(); catalogState.q = inp.value.trim(); paintSetList(); inp.blur(); }
    });
    $('#setSort').addEventListener('change', e => { catalogState.sort = e.target.value; paintSetList(); });
  }

  function paintSetList(){
    const box = $('#setList'); if(!box) return;
    const list = filteredSets();
    const owned = ownedBySetCounts();
    box.innerHTML = list.map(s => setTile(s, owned)).join('');
    const head = $('#setCountHead');
    if(head) head.textContent = (catalogState.q ? '검색 결과 ' : '') + list.length + '세트';
    const empty = $('#setEmpty');
    if(empty) empty.hidden = list.length > 0;
  }

  function openSetDetail(setId){
    if(!setId) return;
    const cached = setDetailCache.get(setId);
    let meta = null;
    if(catalogState.loaded) meta = catalogState.sets.find(s => s.id === setId) || null;
    const hasDetail = !!cached || catalogState.hasDetailList.indexOf(setId) >= 0 || !!(meta && meta.hasDetail);
    setSheet = { id: setId, loading: hasDetail && !cached, error: null, detail: cached || null, q: '', sort: 'num', filter: 'all', rarity: null, noDetail: !hasDetail, meta: meta };
    sheetMode = 'set'; returnSetId = null; currentCardId = null; sheetOpen = true;
    const sh = $('#sheet');
    sh.hidden = false; sh.classList.add('wide');
    const panel = $('.sheet-panel');
    if(panel) panel.setAttribute('aria-label', '세트 구성');
    const back = $('#sheetBack'); if(back) back.hidden = true;
    document.body.classList.add('no-scroll');
    renderSetDetail();
    if(panel) panel.scrollTop = 0;
    if(!catalogState.loaded && !catalogState.loading){
      ensureCatalog().then(() => {
        if(sheetOpen && sheetMode === 'set' && setSheet && setSheet.id === setId && setSheet.noDetail){
          if(catalogState.hasDetailList.indexOf(setId) >= 0) openSetDetail(setId);
          else renderSetDetail();
        }
      });
    }
    if(cached || !hasDetail) return;
    fetchJSON('data/set_cards/' + encodeURIComponent(setId) + '.json').then(d => {
      const detail = {
        set: d.set || {}, cards: d.cards || [],
        rarity_counts: d.rarity_counts || {}, rarity_known: d.rarity_known || 0,
        rarity_unknown: d.rarity_unknown != null ? d.rarity_unknown : Math.max(0, (d.cards || []).length - (d.rarity_known || 0)),
        total_cards: d.total_cards != null ? d.total_cards : (d.cards || []).length
      };
      setDetailCache.set(setId, detail);
      if(sheetOpen && sheetMode === 'set' && setSheet && setSheet.id === setId){
        setSheet.detail = detail; setSheet.loading = false; setSheet.error = null; setSheet.noDetail = false; renderSetDetail();
      }
    }).catch(() => {
      if(sheetOpen && sheetMode === 'set' && setSheet && setSheet.id === setId){
        setSheet.loading = false; setSheet.error = '세트 구성을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'; renderSetDetail();
      }
    });
  }

  function renderSetNoDetail(sh){
    const box = $('#sheetBody'); if(!box) return;
    const m = sh.meta || (catalogState.sets.find(s => s.id === sh.id)) || { id: sh.id, name: sh.id };
    const title = m.ko || m.name || sh.id;
    const ser = m.serie ? (m.serie.ko || m.serie.name || '') : '';
    const logo = logoInner(m.logo, title);
    const detailSets = (catalogState.sets || []).filter(s => s.hasDetail);
    const secret = (m.total != null && m.official != null && m.total > m.official) ? (m.total - m.official) : 0;
    box.innerHTML =
      '<div class="set-hero">' +
        '<div class="set-logo-big">' + logo + '</div>' +
        '<div class="set-hero-text">' +
          '<h2 class="detail-title">' + esc(title) + '</h2>' +
          '<p class="detail-sub">' + esc([m.name, ser, m.id, fmtDateDot(m.releaseDate)].filter(Boolean).join(' · ')) + '</p>' +
        '</div>' +
      '</div>' +
      '<section class="pcard">' +
        '<div class="pcard-head"><h3>세트 정보</h3><span class="pcard-note">TCGdex</span></div>' +
        '<div class="stat-grid">' +
          '<div class="stat"><span class="stat-k">정규 수록</span><span class="stat-v">' + (m.official != null ? m.official : '—') + '<small>장</small></span></div>' +
          '<div class="stat"><span class="stat-k">전체 수록</span><span class="stat-v">' + (m.total != null ? m.total : '—') + '<small>장</small></span></div>' +
          '<div class="stat"><span class="stat-k">시크릿·초과</span><span class="stat-v">' + (secret ? '+' : '') + secret + '<small>장</small></span></div>' +
          '<div class="stat"><span class="stat-k">카드 목록</span><span class="stat-v" style="font-size:16px">준비 중</span></div>' +
        '</div>' +
        '<p class="fine">이 세트는 기본 정보만 제공돼요. 카드 번호순·등급순 전체 구성과 수집률은 주요 11개 세트에서 볼 수 있고, 나머지 세트도 차례로 넓혀 갈게요.</p>' +
      '</section>' +
      '<section class="pcard">' +
        '<div class="pcard-head"><h3>카드 구성이 담긴 세트</h3><span class="pcard-note">' + detailSets.length + '개</span></div>' +
        '<div class="chips wrap">' + detailSets.map(s => '<button class="chip" type="button" data-open-set="' + esc(s.id) + '">' + esc(s.ko || s.name) + '</button>').join('') + '</div>' +
      '</section>' +
      cpSheetBlock('부스터 박스 · 보호용품 보기');
  }

  function renderSetDetail(){
    const box = $('#sheetBody'); if(!box || !setSheet) return;
    const panel = $('.sheet-panel'); const keepScroll = panel ? panel.scrollTop : 0;
    const sh = setSheet;
    if(sh.noDetail && !sh.detail){ renderSetNoDetail(sh); if(panel) panel.scrollTop = 0; return; }
    if(sh.loading && !sh.detail){
      box.innerHTML = '<div class="empty small">세트 구성을 불러오는 중…</div>';
      return;
    }
    if(!sh.detail){
      box.innerHTML = '<div class="empty small">' + esc(sh.error || '세트 구성을 불러오지 못했어요.') + '</div>' +
        '<div class="more-wrap"><button class="btn key" type="button" data-retry-set="' + esc(sh.id) + '">다시 시도</button></div>';
      return;
    }
    const d = sh.detail, s = d.set || {}, cards = d.cards || [];
    const title = s.ko || s.name || sh.id;
    const ser = s.serie ? (s.serie.ko || s.serie.name || '') : '';
    const logo = logoInner(s.logo, title);
    let ownedCards = 0, ownedQty = 0;
    cards.forEach(c => { const n = getOwn(c.id); if(n > 0){ ownedCards++; ownedQty += n; } });
    const totalCards = cards.length;
    const pct = totalCards ? Math.round(ownedCards / totalCards * 1000) / 10 : 0;
    const cc = s.cardCount || {};
    const dist = [];
    if(s.official != null) dist.push(['정규 수록', s.official]);
    if(s.total != null) dist.push(['전체 수록', s.total]);
    if(s.secret) dist.push(['시크릿·초과', '+' + s.secret]);
    [['holo', '홀로'], ['normal', '노멀'], ['reverse', '리버스'], ['firstEd', '초판']].forEach(p => {
      if(typeof cc[p[0]] === 'number' && cc[p[0]] > 0) dist.push([p[1], cc[p[0]]]);
    });
    const rc = d.rarity_counts || {};
    const rarity = Object.keys(rc);
    const rcTotal = rarity.reduce((a, k) => a + (rc[k] || 0), 0) || 1;
    const rHtml = rarity.length
      ? '<section class="pcard">' +
          '<div class="pcard-head"><h3>레어도 분포</h3><span class="pcard-note">레어도 확인 ' + d.rarity_known + '장 기준</span></div>' +
          '<div class="rar-bar" aria-hidden="true">' + rarity.map((k, i) => '<span class="rar-seg" style="width:' + ((rc[k] || 0) / rcTotal * 100).toFixed(2) + '%; opacity:' + Math.max(0.35, 1 - i * 0.07).toFixed(2) + '"></span>').join('') + '</div>' +
          '<div class="dist-list" id="setRarityChips">' +
            '<button class="dist dist-btn' + (!sh.rarity ? ' active' : '') + '" type="button" data-rcfilter="" aria-pressed="' + (!sh.rarity) + '"><b>전체 등급</b>' + (d.rarity_known || 0) + '</button>' +
            rarity.map(k => '<button class="dist dist-btn' + (sh.rarity === k ? ' active' : '') + '" type="button" data-rcfilter="' + esc(k) + '" aria-pressed="' + (sh.rarity === k) + '"><b>' + esc(k) + '</b>' + rc[k] + '</button>').join('') + '</div>' +
          '<p class="dist-hint">등급 칩을 누르면 해당 등급 카드만 바로 모아 볼 수 있어요.</p>' +
          '<p class="fine">등급 서열: Hyper/MUR → SAR → AR → SR → RR·ex·V → Rare·Holo·ACE·Radiant·Shiny → U → C' + (d.rarity_unknown ? ' (미확인 ' + d.rarity_unknown + '장은 서열 맨 뒤)' : '') + '.</p>' +
        '</section>'
      : '';
    box.innerHTML =
      '<div class="set-hero">' +
        '<div class="set-logo-big">' + logo + '</div>' +
        '<div class="set-hero-text">' +
          '<h2 class="detail-title">' + esc(title) + '</h2>' +
          '<p class="detail-sub">' + esc([s.name, ser, s.code || s.id, fmtDateDot(s.releaseDate)].filter(Boolean).join(' · ')) + '</p>' +
        '</div>' +
      '</div>' +
      '<section class="pcard">' +
        '<div class="pcard-head"><h3>세트 수집 현황</h3><span class="pcard-note">보유 ' + ownedCards + '종 · ' + ownedQty + '장 / 전체 ' + totalCards + '장</span></div>' +
        '<div class="stat-grid">' +
          '<div class="stat"><span class="stat-k">정규 수록</span><span class="stat-v">' + (s.official != null ? s.official : '—') + '<small>장</small></span></div>' +
          '<div class="stat"><span class="stat-k">전체 수록</span><span class="stat-v">' + (s.total != null ? s.total : '—') + '<small>장</small></span></div>' +
          '<div class="stat"><span class="stat-k">시크릿·초과</span><span class="stat-v">' + (s.secret ? '+' : '') + (s.secret || 0) + '<small>장</small></span></div>' +
          '<div class="stat"><span class="stat-k">내 수집률</span><span class="stat-v">' + pct + '<small>%</small></span></div>' +
        '</div>' +
        '<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div class="pbar-fill" style="width:' + pct + '%"></div></div>' +
        '<p class="fine">카드 타일의 보유✓ 버튼으로 체크한 카드가 이 세트 수집률에 반영돼요. 보유 ' + ownedCards + ' / ' + totalCards + '장 (' + pct + '%).</p>' +
      '</section>' +
      '<section class="pcard">' +
        '<div class="pcard-head"><h3>수록 구성</h3><span class="pcard-note">TCGdex cardCount</span></div>' +
        '<div class="dist-list">' + dist.map(x => '<span class="dist"><b>' + esc(x[0]) + '</b>' + x[1] + '</span>').join('') + '</div>' +
        '<p class="fine">TCGdex가 제공하는 세트 집계예요. 정규 수록과 전체 수록의 차이는 시크릿·초과 번호 수, 홀로·노멀·리버스는 판본별 집계로 항목이 겹칠 수 있어요.</p>' +
      '</section>' +
      rHtml +
      '<div class="sec-head" style="margin-top:2px"><h2 class="sec-title">세트 카드 구성</h2><span class="sec-note" id="setCardMode">번호순 · ' + totalCards + '장</span></div>' +
      '<div class="set-controls">' +
        '<div class="searchbar" style="margin-bottom:0">' +
          '<input id="setCardQ" class="input" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="이 세트에서 카드 검색 (이름·번호)" value="' + esc(sh.q) + '">' +
          '<div class="select-wrap" style="flex:0 0 132px"><select id="setCardSort" class="select" aria-label="카드 정렬">' +
            '<option value="num"' + (sh.sort === 'num' ? ' selected' : '') + '>번호순</option>' +
            '<option value="name"' + (sh.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
            '<option value="rarity_desc"' + (sh.sort === 'rarity_desc' ? ' selected' : '') + '>등급 높은순</option>' +
            '<option value="rarity_asc"' + (sh.sort === 'rarity_asc' ? ' selected' : '') + '>등급 낮은순</option>' +
          '</select><svg class="glyph chev" aria-hidden="true"><use href="#glyph-chevron-down"></use></svg></div>' +
        '</div>' +
        '<div class="chips" id="setCardFilter">' +
          [['all', '전체'], ['missing', '미보유'], ['owned', '보유']].map(f => '<button class="chip' + (sh.filter === f[0] ? ' active' : '') + '" type="button" data-scfilter="' + f[0] + '">' + f[1] + '</button>').join('') +
        '</div>' +
      '</div>' +
      '<div id="setCardHead" class="result-head"></div>' +
      '<div id="setCards" class="set-card-grid"></div>' +
      '<p class="fine">카드를 누르면 글로벌·한글판 시세 상세가 열려요.</p>' +
      cpSheetBlock('부스터 박스 · 보호용품 보기');
    const q = $('#setCardQ');
    let tmr = null;
    if(q){
      q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { sh.q = q.value.trim(); paintSetCards(); }, 140); });
      q.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); sh.q = q.value.trim(); paintSetCards(); q.blur(); } });
    }
    const sortSel = $('#setCardSort');
    if(sortSel) sortSel.addEventListener('change', e => { sh.sort = e.target.value; paintSetCards(); });
    paintSetCards();
    if(panel) panel.scrollTop = keepScroll;
  }

  function setCardTile(c){
    const own = getOwn(c.id);
    const title = c.ko || c.name || c.id;
    const art = cardArt(c, 'low') || ('<div class="scard-ph">' + esc(c.num || '—') + '</div>');
    const tags = [];
    if(c.rarityKo || c.rarity) tags.push(c.rarityKo || c.rarity);
    if(c.typeKo && c.typeKo.length) tags.push(c.typeKo.join('/'));
    const subParts = [];
    if(c.ko && c.name) subParts.push(c.name);
    if(tags.length) subParts.push(tags.join(' · '));
    const rarBadge = c.rarityCode || c.rarityKo || c.rarity || '';
    return '<article class="scard' + (own > 0 ? ' own' : '') + '" data-open="' + esc(c.id) + '" tabindex="0" role="button" aria-label="' + esc(title) + ' ' + (c.num ? ('#' + c.num) : '') + ' ' + esc(rarBadge) + ' 상세 보기">' +
      '<div class="scard-art">' + art +
        '<span class="scard-num">#' + esc(c.num || '—') + '</span>' +
        (rarBadge ? '<span class="scard-rar">' + esc(rarBadge) + '</span>' : '') +
        (own > 0 ? '<span class="scard-own">✓ ' + (own > 1 ? own + '장' : '보유') + '</span>' : '') +
      '</div>' +
      '<div class="scard-name">' + esc(title) + '</div>' +
      '<div class="scard-sub">' + esc(subParts.join(' · ')) + '</div>' +
    '</article>';
  }

  function numCmpCard(a, b){
    const na = String(a.num || ''), nb = String(b.num || '');
    const ma = na.match(/^([A-Za-z]*)(\d+)/), mb = nb.match(/^([A-Za-z]*)(\d+)/);
    if(ma && mb){
      if(ma[1] !== mb[1]) return ma[1].localeCompare(mb[1]);
      return (+ma[2]) - (+mb[2]);
    }
    return na.localeCompare(nb);
  }

  function paintSetCards(){
    const box = $('#setCards'); if(!box || !setSheet || !setSheet.detail) return;
    const sh = setSheet;
    const q = normText(sh.q).trim();
    let list = (sh.detail.cards || []).filter(c => {
      const own = getOwn(c.id);
      if(sh.filter === 'owned' && own <= 0) return false;
      if(sh.filter === 'missing' && own > 0) return false;
      if(sh.rarity && (c.rarityKo || '') !== sh.rarity) return false;
      if(!q) return true;
      const hay = [c.num, c.name, c.ko, c.rarityKo, c.rarity, c.rarityCode, (c.typeKo || []).join(' ')].filter(Boolean).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if(sh.sort === 'name'){
      list = list.slice().sort((a, b) => String(a.ko || a.name || '').localeCompare(String(b.ko || b.name || ''), 'ko'));
    } else if(sh.sort === 'rarity_desc' || sh.sort === 'rarity_asc'){
      const dir = sh.sort === 'rarity_desc' ? -1 : 1;
      list = list.slice().sort((a, b) => {
        const ra = a.rarityRank || 0, rb = b.rarityRank || 0;
        if((ra > 0) !== (rb > 0)) return ra > 0 ? -1 : 1;   // 미확인·기타는 항상 서열 맨 뒤
        if(ra !== rb) return (ra - rb) * dir;
        return numCmpCard(a, b);
      });
    } else {
      list = list.slice().sort(numCmpCard);
    }
    const sortLabel = sh.sort === 'name' ? '이름순' : (sh.sort === 'rarity_desc' ? '등급 높은순' : (sh.sort === 'rarity_asc' ? '등급 낮은순' : '번호순'));
    const modeEl = $('#setCardMode');
    if(modeEl) modeEl.textContent = sortLabel + (sh.rarity ? ' · ' + sh.rarity : '') + ' · ' + list.length + '장';
    $$('#setRarityChips .dist-btn').forEach(ch => {
      const on = (sh.rarity || '') === (ch.getAttribute('data-rcfilter') || '');
      ch.classList.toggle('active', on);
      ch.setAttribute('aria-pressed', String(on));
    });
    const head = $('#setCardHead');
    if(head) head.textContent = (q || sh.filter !== 'all' || sh.rarity ? '표시 ' : '전체 ') + list.length + '장' + (sh.rarity ? ' · ' + sh.rarity : '') + (q ? ' · "' + sh.q + '"' : '');
    box.innerHTML = list.length
      ? list.map(c => setCardTile(c)).join('')
      : '<div class="empty small" style="grid-column:1/-1">조건에 맞는 카드가 없어요.</div>';
  }

  /* ------------------------------------------------------------ search */
  function chipsHtml(kind, items, current){
    return items.map(([val, label]) => '<button class="chip' + ((current || '') === val ? ' active' : '') + '" type="button" data-fchip="' + kind + '" data-val="' + val + '">' + label + '</button>').join('');
  }
  function syncChips(){
    $$('[data-fchip]').forEach(el => {
      const on = (searchState[el.dataset.fchip] || '') === el.dataset.val;
      el.classList.toggle('active', on);
    });
  }

  function ensureSearchIndex(){
    if(indexState.loading) return indexState._promise || Promise.resolve();
    if(indexState.loaded) return Promise.resolve();
    indexState.loading = true; indexState.error = null;
    indexState._promise = fetchJSON('data/search_index.json').then(d => {
      indexState.cards = Array.isArray(d.cards) ? d.cards : [];
      indexState.keywords = d.keywords || {};
      indexState._keys = Object.keys(indexState.keywords).sort((a, b) => b.length - a.length);
      indexState.byId = {};
      indexState.cards.forEach(c => { indexState.byId[c.id] = c; });
      indexState.loaded = true;
    }).catch(() => {
      indexState.error = '카드 검색 데이터를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
    }).then(() => { indexState.loading = false; });
    return indexState._promise;
  }

  function translateQuery(q){
    if(!indexState._keys || !indexState._keys.length) return q;
    let out = q;
    for(const k of indexState._keys){
      if(out.indexOf(k) >= 0){
        const v = indexState.keywords[k];
        out = out.split(k).join(v ? (' ' + v + ' ') : ' ');
      }
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function buildSetSelectOptions(){
    const sel = $('#setSelect'); if(!sel) return;
    const cur = searchState.set || '';
    if(!catalogState.loaded){
      sel.innerHTML = '<option value="">전체 세트</option>';
      return;
    }
    const list = catalogState.sets || [];
    sel.innerHTML = '<option value="">전체 세트 (' + list.length + ')</option>' + list.map(s =>
      '<option value="' + esc(s.id) + '">' + esc(s.ko ? (s.ko + ' · ' + s.name) : s.name) + (s.releaseDate ? ' (' + s.releaseDate.slice(0, 4) + ')' : '') + '</option>'
    ).join('');
    sel.value = cur;
    if(sel.value !== cur){ sel.value = ''; searchState.set = ''; }
  }

  function mountSearch(){
    const v = $('#view');
    if(!$('#searchResults')){
      v.innerHTML =
        '<div class="searchbar">' +
          '<input id="qInput" class="input" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="카드 이름·번호 검색 (예: 리자몽, Pikachu, 199/165)" value="' + esc(searchState.q) + '">' +
          '<button id="qBtn" class="btn key" type="button">검색</button>' +
        '</div>' +
        '<div class="filters">' +
          '<div class="chips" id="catChips">' + chipsHtml('category', CATS, searchState.category) + '</div>' +
          '<div class="chips" id="typeChips">' + chipsHtml('type', TYPES, searchState.type) + '</div>' +
          '<div class="chips" id="rarChips">' + chipsHtml('rarity', RARITIES, searchState.rarity) + '</div>' +
          '<div class="select-wrap"><select id="setSelect" class="select" aria-label="세트 선택"></select>' +
            '<svg class="glyph chev" aria-hidden="true"><use href="#glyph-chevron-down"></use></svg></div>' +
          '<div class="toolbar"><span class="lbl">정렬</span><div class="select-wrap" style="flex:0 0 170px"><select id="searchSort" class="select" aria-label="검색 결과 정렬">' +
            '<option value="relevance"' + (searchState.sort === 'relevance' ? ' selected' : '') + '>대표 카드 우선</option>' +
            '<option value="price_desc"' + (searchState.sort === 'price_desc' ? ' selected' : '') + '>가격 높은순</option>' +
            '<option value="price_asc"' + (searchState.sort === 'price_asc' ? ' selected' : '') + '>가격 낮은순</option>' +
            '<option value="name"' + (searchState.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
          '</select><svg class="glyph chev" aria-hidden="true"><use href="#glyph-chevron-down"></use></svg></div></div>' +
        '</div>' +
        '<div id="searchResults"></div>';
      buildSetSelectOptions();
      if(!catalogState.loaded && !catalogState.loading) ensureCatalog();
      if(!indexState.loaded && !indexState.loading && !indexState.error){
        ensureSearchIndex().then(() => { if(tab === 'search' && !searchState.searched) renderSearchIdle(); });
      }
      const input = $('#qInput');
      let tmr = null;
      input.addEventListener('input', () => {
        clearTimeout(tmr);
        tmr = setTimeout(() => { searchState.q = input.value.trim(); runSearch(true); }, 320);
      });
      input.addEventListener('keydown', e => {
        if(e.key === 'Enter'){ e.preventDefault(); clearTimeout(tmr); searchState.q = input.value.trim(); runSearch(true); input.blur(); }
      });
      $('#qBtn').addEventListener('click', () => { searchState.q = input.value.trim(); runSearch(true); });
      $('#setSelect').addEventListener('change', e => { searchState.set = e.target.value; runSearch(true); });
      $('#searchSort').addEventListener('change', e => { searchState.sort = e.target.value; if(searchState.searched) runSearch(false); });
    }
    if(searchState.searched && !searchState.loading) paintSearchResults();
    else if(!searchState.loading) renderSearchIdle();
  }

  function renderSearchIdle(){
    const box = $('#searchResults'); if(!box) return;
    const detailSets = catalogState.loaded ? catalogState.sets.filter(s => s.hasDetail) : [];
    const quick = detailSets.slice(0, 12);
    const recentHtml = quick.length
      ? quick.map(s => '<button class="chip" type="button" data-quickset="' + esc(s.id) + '">' + esc(s.ko || s.name) + '</button>').join('')
      : '<span class="fine" style="padding:8px 4px">세트 목록을 불러오는 중…</span>';
    const nSets = catalogState.hasDetailList.length || 11;
    const idxNote = indexState.loaded
      ? '검색 범위: 주요 세트 ' + nSets + '개 + 대표 카드 — 총 ' + nfKR.format(indexState.cards.length) + '장. 이름(한글·영문)이나 카드 번호(예: 199/165)로 찾아보세요. 글로벌·한글판 시세는 대표 카드 ' + state.total + '장에 제공돼요.'
      : (indexState.error ? indexState.error : '카드 검색 데이터를 불러오는 중…');
    box.innerHTML =
      '<div class="search-idle">' +
        '<span class="lbl">카드 구성이 담긴 세트로 찾아보기</span>' +
        '<div class="chips wrap">' + recentHtml + '<button class="chip" type="button" data-tab="sets">세트 도감 전체 보기 →</button></div>' +
        '<span class="lbl">자주 찾는 포켓몬</span>' +
        '<div class="chips wrap">' + ['리자몽', '피카츄', '뮤', '블래키', '레쿠쟈', '개굴닌자', '팬텀', '루기아', '메가리자몽X', '기라티나', '뮤츠', '님피아'].map(k => '<button class="chip" type="button" data-kw="' + k + '">' + k + '</button>').join('') + '</div>' +
      '</div>' +
      '<div class="empty small">' + esc(idxNote) + '</div>';
  }

  function searchPrice(e){
    const full = cardMap.get(e.id);
    return full ? wonOf(full) : null;
  }

  function computeSearch(){
    const raw = searchState.q.trim();
    const rawL = raw.toLowerCase();
    const hasHangul = /[가-힣]/.test(raw);
    const eng = hasHangul ? translateQuery(raw) : raw;
    const rawTerms = rawL.split(/\s+/).filter(Boolean);
    const transTerms = String(eng || '').toLowerCase().split(/\s+/).filter(Boolean);
    const compact = rawL.replace(/\s+/g, '');
    const numM = /^#?(\d{1,3})(?:\/(\d{1,3}))?$/.exec(compact);
    const idLike = !numM && /^[a-z0-9.]+-[a-z0-9]+$/.test(compact);
    const catFilter = searchState.category || '';
    let typeLabel = '';
    if(searchState.type){
      for(const t of TYPES){ if(t[0] === searchState.type){ typeLabel = t[1]; break; } }
    }
    const rarEn = (RARITY_EN[searchState.rarity] || '').toLowerCase();
    const setFilter = searchState.set || '';
    const catMap = {};
    if(catalogState.loaded) catalogState.sets.forEach(s => { catMap[s.id] = s; });
    const out = [];
    const list = indexState.cards;
    for(let i = 0; i < list.length; i++){
      const e = list[i];
      if(setFilter && e.setId !== setFilter) continue;
      if(catFilter && String(e.cat || '').toLowerCase() !== catFilter) continue;
      if(typeLabel){ const tk = e.typeKo || []; if(tk.indexOf(typeLabel) < 0) continue; }
      if(rarEn && String(e.rarity || '').toLowerCase() !== rarEn) continue;
      if(raw){
        if(numM){
          const n = parseInt(numM[1], 10);
          const mm = /^([A-Za-z]*)(\d+)/.exec(String(e.num || ''));
          if(!mm || parseInt(mm[2], 10) !== n) continue;
          if(numM[2]){
            const tot = parseInt(numM[2], 10);
            const sm = catMap[e.setId];
            if(!sm) continue;
            if(sm.official !== tot && sm.total !== tot) continue;
          }
        } else if(idLike){
          if(e.id.toLowerCase() !== compact) continue;
        } else {
          const hay = [e.name, e.ko, e.setKo, e.num, e.setId].join(' ').toLowerCase();
          const hitRaw = rawTerms.length > 0 && rawTerms.every(t => hay.indexOf(t) >= 0);
          const hitTrans = transTerms.length > 0 && transTerms.every(t => hay.indexOf(t) >= 0);
          if(!hitRaw && !hitTrans) continue;
        }
      }
      out.push(e);
    }
    const sort = searchState.sort;
    out.sort((a, b) => {
      if(sort === 'price_desc' || sort === 'price_asc'){
        const wa = searchPrice(a), wb = searchPrice(b);
        if(wa == null && wb == null) return 0;
        if(wa == null) return 1;
        if(wb == null) return -1;
        return sort === 'price_desc' ? (wb - wa) : (wa - wb);
      }
      if(sort === 'name') return String(a.ko || a.name || a.id).localeCompare(String(b.ko || b.name || b.id), 'ko');
      // 기본: 대표 시세 카드 먼저 → 최신 세트 → 세트·번호순
      const pa = state.pricedIds.has(a.id) ? 0 : 1, pb = state.pricedIds.has(b.id) ? 0 : 1;
      if(pa !== pb) return pa - pb;
      const ra = a.rd || '', rb = b.rd || '';
      if(ra !== rb) return rb.localeCompare(ra);
      const sa = String(a.setId || ''), sb = String(b.setId || '');
      if(sa !== sb) return sa.localeCompare(sb);
      return numCmpCard(a, b);
    });
    searchState.items = out;
    searchState.total = out.length;
    searchState.note = null;
    searchState.engq = (hasHangul && eng && eng.toLowerCase() !== rawL) ? eng : '';
  }

  async function runSearch(reset){
    if(reset){ searchState.shown = 60; searchState.searched = true; }
    searchState.loading = true; searchState.error = null;
    syncChips();
    const box = $('#searchResults');
    if(reset && box) box.innerHTML = '<div class="empty small">검색 중…</div>';
    try {
      if(!indexState.loaded) await ensureSearchIndex();
      if(!indexState.loaded) throw new Error(indexState.error || '카드 검색 데이터를 불러오지 못했어요.');
      const raw = searchState.q.trim().replace(/\s+/g, '');
      const numeric = /^#?\d{1,3}(?:\/\d{1,3})?$/.test(raw) || /^[a-z0-9.]+-[a-z0-9]+$/i.test(raw);
      if(numeric && !catalogState.loaded) await ensureCatalog();
      computeSearch();
    } catch(e){
      searchState.error = (e && e.message) || '검색 중 문제가 생겼어요.';
      searchState.items = []; searchState.total = 0;
    } finally {
      searchState.loading = false;
    }
    paintSearchResults();
  }

  function paintSearchResults(){
    const box = $('#searchResults'); if(!box) return;
    if(searchState.loading){ box.innerHTML = '<div class="empty small">검색 중…</div>'; return; }
    if(searchState.error){ box.innerHTML = '<div class="empty small">' + esc(searchState.error) + '</div>'; return; }
    const items = searchState.items || [];
    const hasCond = !!(searchState.q || searchState.category || searchState.type || searchState.rarity || searchState.set);
    if(!items.length){
      box.innerHTML = '<div class="empty small">' + esc(hasCond ? '검색 결과가 없어요. 다른 이름·번호·필터로 찾아보세요.' : '이름이나 번호를 입력하거나 필터를 골라 보세요.') + '</div>';
      return;
    }
    const shown = items.slice(0, searchState.shown);
    const head = '<div class="result-head">검색 결과 ' + nfKR.format(items.length) + '장' + (searchState.q ? ' · "' + esc(searchState.q) + '"' : '') + (searchState.engq ? ' <span class="sec-note">(영문 ' + esc(searchState.engq) + ')</span>' : '') + '</div>';
    const cardsHtml = shown.map(e => tile(cardMap.get(e.id) || e)).join('');
    const more = items.length > searchState.shown
      ? '<div class="more-wrap"><button class="btn wide" type="button" id="searchMore">더 보기 (' + nfKR.format(Math.min(60, items.length - searchState.shown)) + '장)</button></div>'
      : '';
    box.innerHTML = head + '<div class="grid">' + cardsHtml + '</div>' + more +
      '<p class="note-line">검색 범위 ' + nfKR.format(indexState.cards.length) + '장(주요 세트 ' + (catalogState.hasDetailList.length || 11) + '개 + 대표 카드) · 글로벌·한글판 시세는 대표 카드 ' + state.total + '장에 제공돼요.</p>';
  }

  /* ------------------------------------------------------------ detail sheet */
  function openCard(id){
    if(!id) return;
    if(sheetOpen && sheetMode === 'set' && setSheet) returnSetId = setSheet.id;
    sheetMode = 'card';
    $('#sheet').classList.remove('wide');
    const panel = $('.sheet-panel'); if(panel) panel.setAttribute('aria-label', '카드 상세');
    const back = $('#sheetBack'); if(back) back.hidden = !returnSetId;
    currentCardId = id; sheetOpen = true;
    $('#sheet').hidden = false; document.body.classList.add('no-scroll');
    if(panel) panel.scrollTop = 0;
    renderDetail();
    if(!cardMap.get(id) && !(indexState.byId && indexState.byId[id]) && !indexState.loaded && !indexState.error){
      const p = indexState.loading ? indexState._promise : ensureSearchIndex();
      Promise.resolve(p).then(() => { if(sheetOpen && sheetMode === 'card' && currentCardId === id) renderDetail(); });
    }
  }
  function closeSheet(){
    sheetOpen = false; currentCardId = null; sheetMode = 'card'; returnSetId = null; setSheet = null;
    const sh = $('#sheet'); sh.hidden = true; sh.classList.remove('wide');
    const back = $('#sheetBack'); if(back) back.hidden = true;
    document.body.classList.remove('no-scroll');
  }

  function trendNote(eur, ka, kb, label){
    const a = eur[ka], b = eur[kb];
    if(a == null || b == null || !b) return '';
    const p = (a - b) / b * 100;
    return '<div class="trend-note">' + label + ' <b class="' + pctClass(p) + '">' + pctText(p) + '</b></div>';
  }

  function globalBlock(c){
    const usd = (c.usd && typeof c.usd === 'object') ? c.usd : null;
    const eur = (c.eur && typeof c.eur === 'object') ? c.eur : null;
    const usdWon = (usd && usd.market != null) ? usd.market * state.rates.usd_krw : null;
    const eurVal = eur ? (eur.trend != null ? eur.trend : (eur.avg != null ? eur.avg : null)) : null;
    const eurWon = eurVal != null ? eurVal * state.rates.eur_krw : null;
    let trend = '';
    if(eur){
      const vals = [['1일 평균', eur.avg1], ['7일 평균', eur.avg7], ['30일 평균', eur.avg30]];
      if(vals.some(v => v[1] != null)){
        const max = Math.max.apply(null, vals.map(v => v[1] || 0).concat([0.0001]));
        trend = '<div class="trend-block">' +
          '<span class="lbl">Cardmarket 기간 평균 추세 (EUR)</span>' +
          '<div class="bars">' + vals.map(v => {
            const val = v[1];
            const h = val != null ? Math.max(6, Math.round(val / max * 100)) : 0;
            return '<div class="bar-col"><span class="bar-val">' + (val != null ? fmtEUR(val) : '—') + '</span>' +
              '<div class="bar-track"><div class="bar-fill" style="height:' + h + '%"></div></div>' +
              '<span class="bar-lbl">' + v[0] + '</span></div>';
          }).join('') + '</div>' +
          trendNote(eur, 'avg7', 'avg30', '7일 평균 vs 30일 평균') +
          trendNote(eur, 'avg1', 'avg7', '1일 평균 vs 7일 평균') +
          '</div>';
      } else {
        trend = '<p class="fine">이 카드는 Cardmarket 기간 평균(1·7·30일) 값이 제공되지 않아요.</p>';
      }
    } else {
      trend = '<p class="fine">이 카드는 Cardmarket(EUR) 시세가 아직 등록되지 않았어요.</p>';
    }
    return '<section class="pcard">' +
      '<div class="pcard-head"><h3>글로벌 시세</h3><span class="pcard-note">TCGplayer · Cardmarket</span></div>' +
      '<div class="big-grid">' +
        '<div class="big-cell"><span class="lbl">TCGplayer 시장가 (USD)' + (usd && usd.variant ? ' · ' + esc(variantKo(usd.variant)) : '') + '</span>' +
          '<div class="big-num">' + (usd && usd.market != null ? fmtUSD(usd.market) : '—') + '</div>' +
          '<div class="conv">' + (usdWon != null ? '≈ ' + fmtKRW(usdWon) : '—') + '</div></div>' +
        '<div class="big-cell"><span class="lbl">Cardmarket 추세가 (EUR)</span>' +
          '<div class="big-num">' + (eurVal != null ? fmtEUR(eurVal) : '—') + '</div>' +
          '<div class="conv">' + (eurWon != null ? '≈ ' + fmtKRW(eurWon) : '—') + '</div></div>' +
      '</div>' +
      '<dl class="kv">' +
        '<div><dt>TCGplayer 최저</dt><dd>' + (usd && usd.low != null ? fmtUSD(usd.low) : '—') + '</dd></div>' +
        '<div><dt>TCGplayer 중간</dt><dd>' + (usd && usd.mid != null ? fmtUSD(usd.mid) : '—') + '</dd></div>' +
        '<div><dt>TCGplayer 최고</dt><dd>' + (usd && usd.high != null ? fmtUSD(usd.high) : '—') + '</dd></div>' +
        '<div><dt>Cardmarket 평균</dt><dd>' + (eur && eur.avg != null ? fmtEUR(eur.avg) : '—') + '</dd></div>' +
        '<div><dt>Cardmarket 최저</dt><dd>' + (eur && eur.low != null ? fmtEUR(eur.low) : '—') + '</dd></div>' +
        '<div><dt>TCGplayer 갱신일</dt><dd>' + (usd && usd.updated ? esc(usd.updated) : '—') + '</dd></div>' +
      '</dl>' +
      trend +
      '<p class="fine">환율: US$1 = ' + fmtKRW(state.rates.usd_krw) + ' · €1 = ' + fmtKRW(state.rates.eur_krw) + ' (환율 기준 ' + esc(state.rates.updated_at || '—') + '). 실제 결제 환율·수수료에 따라 달라질 수 있어요.</p>' +
    '</section>';
  }

  function krBlock(c, kr){
    if(!kr || kr.price == null){
      return '<section class="pcard"><div class="pcard-head"><h3>한글판 참고 시세</h3></div>' +
        '<p class="fine">이 카드는 아직 한글판 참고 시세가 등록되지 않았어요. 인기 카드부터 매일 보강하고 있어요.</p></section>';
    }
    const g = globalConverted(c);
    let diff = '';
    if(g && g.val > 0){
      const p = (kr.price - g.val) / g.val * 100;
      diff = '<div class="kr-diff">글로벌 원화 환산(' + fmtKRW(g.val) + ') 대비 <b class="' + pctClass(p) + '">' + pctText(p) + '</b></div>';
    }
    const alts = (kr.alts || []).map(a =>
      '<div class="alt-row"><div class="alt-main"><span class="lbl">' + esc(a.source || '') + ' · ' + esc(a.kind || '') + '</span><b>' + fmtKRW(a.price) + '</b></div>' +
      '<div class="alt-sub">' + (a.observed ? '관측 ' + esc(a.observed) : '') + (a.note ? ' · ' + esc(a.note) : '') + (a.url ? ' · ' + esc(shortUrl(a.url)) : '') + '</div></div>'
    ).join('');
    const meta = [kr.ko, (kr.set || '') + (kr.num ? ' ' + kr.num : ''), kr.observed ? '관측 ' + kr.observed : ''].filter(Boolean).join(' · ');
    const checked = kr.checked || latestKrChecked() || '';
    return '<section class="pcard">' +
      '<div class="pcard-head"><h3>한글판 참고 시세</h3><span class="pcard-note">' + (checked ? '확인일 ' + esc(checked) : '참고가') + '</span></div>' +
      '<div class="big-num">' + fmtKRW(kr.price) + '</div>' +
      '<p class="kr-kind">' + esc(kr.kind || '참고 시세') + ' · ' + esc(kr.source || '') + '</p>' +
      (meta ? '<p class="kr-meta">' + esc(meta) + '</p>' : '') +
      (kr.note ? '<p class="kr-note">' + esc(kr.note) + '</p>' : '') +
      diff + alts +
      '<p class="fine">출처: ' + esc(kr.source || '') + (kr.url ? ' (' + esc(shortUrl(kr.url)) + ')' : '') + (checked ? ' · 확인일 ' + esc(checked) : '') + '</p>' +
      '<p class="fine">한글판 세트 구성·번호·시세는 같은 그림의 영문판과 다를 수 있어요. 미감정·상태 기준에 따라 실제 거래가가 달라지는 참고값입니다.</p>' +
    '</section>';
  }

  function basicInfoBlock(c){
    const sid = c.setId || '';
    const hasDetail = catalogState.hasDetailList.indexOf(sid) >= 0;
    return '<section class="pcard">' +
      '<div class="pcard-head"><h3>시세 정보</h3><span class="pcard-note">세트 구성 카드</span></div>' +
      '<p class="fine">이 카드는 세트 구성 정보만 수록된 카드예요. 글로벌(TCGplayer·Cardmarket) 시세와 한글판 참고 시세는 인기 대표 카드 ' + state.total + '장을 중심으로 매일 갱신하고 있어요.</p>' +
      (hasDetail ? '<div class="more-wrap" style="margin-top:10px"><button class="btn" type="button" data-open-set="' + esc(sid) + '">' + esc(c.setKo || '세트') + ' 구성에서 보기</button></div>' : '') +
    '</section>';
  }

  function renderDetail(){
    const body = $('#sheetBody'); if(!body) return;
    const id = currentCardId;
    const priced = id ? (cardMap.get(id) || null) : null;
    const basic = id ? ((indexState.byId && indexState.byId[id]) || null) : null;
    const c = priced || basic;
    const panel = $('.sheet-panel'); const scrollTop = panel ? panel.scrollTop : 0;
    if(!c){
      body.innerHTML = '<div class="empty small">' + (indexState.loading ? '카드 정보를 불러오는 중…' : '카드를 찾을 수 없어요.') + '</div>';
      return;
    }
    const title = c.ko || c.name || c.id;
    const subParts = [];
    if(c.ko && c.name) subParts.push(c.name);
    if(c.setKo || c.setName) subParts.push(c.setKo ? (c.setName ? (c.setKo + ' (' + c.setName + ')') : c.setKo) : c.setName);
    if(c.num) subParts.push('#' + c.num);
    const art = (priced ? cardArt(c, 'high', true) : cardArt(c, 'high', true)) || ('<div class="detail-ph"><b>' + esc(title) + '</b><span>' + esc(c.setKo || c.setName || '') + '</span></div>');
    const badges = [];
    if(c.rarityKo || c.rarity) badges.push(c.rarityKo ? (c.rarityKo + (c.rarity && c.rarityKo !== c.rarity ? ' · ' + c.rarity : '')) : c.rarity);
    if(c.cat === 'Trainer') badges.push('트레이너');
    else if(c.cat === 'Energy') badges.push('에너지');
    if(c.typeKo && c.typeKo.length) badges.push(c.typeKo.join(' · '));
    if(c.hp) badges.push('HP ' + c.hp);
    if(c.ill) badges.push('일러스트 ' + c.ill);
    const fav = isFav(c.id), own = getOwn(c.id);
    const kr = krOf(c);
    let priceHtml = '';
    if(priced) priceHtml = globalBlock(priced) + krBlock(priced, kr);
    else if(kr) priceHtml = krBlock(c, kr) + basicInfoBlock(c);
    else priceHtml = basicInfoBlock(c);
    body.innerHTML =
      '<div class="detail-art">' + art + '</div>' +
      '<h2 class="detail-title">' + esc(title) + '</h2>' +
      '<p class="detail-sub">' + esc(subParts.join(' · ')) + '</p>' +
      (badges.length ? '<div class="badges">' + badges.map(b => '<span class="badge">' + esc(b) + '</span>').join('') + '</div>' : '') +
      priceHtml +
      '<div class="sheet-actions">' +
        '<button class="btn key grow" type="button" data-act="fav" data-id="' + esc(c.id) + '" aria-pressed="' + fav + '">' +
          '<svg class="glyph" aria-hidden="true"><use href="#glyph-heart"></use></svg>' + (fav ? '관심 해제' : '관심 담기') + '</button>' +
        '<div class="stepper">' +
          '<button class="step" type="button" data-act="own-minus" data-id="' + esc(c.id) + '" aria-label="보유 수량 빼기"><svg class="glyph" aria-hidden="true"><use href="#glyph-minus"></use></svg></button>' +
          '<span class="step-count">보유 ' + own + '장</span>' +
          '<button class="step" type="button" data-act="own-plus" data-id="' + esc(c.id) + '" aria-label="보유 수량 더하기"><svg class="glyph" aria-hidden="true"><use href="#glyph-plus"></use></svg></button>' +
        '</div>' +
      '</div>' +
      '<p class="sheet-hint">관심·보유 표시는 이 브라우저(localStorage)에 저장돼요.</p>' +
      kitCtaBlock() +
      cpSheetBlock('이 카드 보관용품 · 박스 보러가기');
    if(panel) panel.scrollTop = scrollTop;
  }

  /* ------------------------------------------------------------ actions */
  function syncActButtons(id){
    const fav = isFav(id), own = getOwn(id);
    $$('[data-act="fav"][data-id]').forEach(b => {
      if(b.dataset.id !== id) return;
      b.classList.toggle('on', fav); b.setAttribute('aria-pressed', String(fav));
      const sp = b.querySelector('span'); if(sp) sp.textContent = '관심';
    });
    $$('[data-act="own"][data-id]').forEach(b => {
      if(b.dataset.id !== id) return;
      b.classList.toggle('on', own > 0); b.setAttribute('aria-pressed', String(own > 0));
      const sp = b.querySelector('span'); if(sp) sp.textContent = own > 0 ? ('보유 ' + own) : '보유';
    });
  }

  function handleAct(kind, id){
    if(!id) return;
    if(kind === 'fav'){
      const on = !isFav(id);
      setFav(id, on);
      toast(on ? '관심 카드에 담았어요' : '관심에서 뺐어요');
    } else if(kind === 'own'){
      const cur = getOwn(id);
      if(cur > 0){ setOwn(id, 0); toast('보유에서 뺐어요'); }
      else { setOwn(id, 1); toast('보유 카드에 추가했어요 · 수량 1장'); }
    } else if(kind === 'own-plus'){
      const n = getOwn(id) + 1; setOwn(id, n); toast('보유 수량 ' + n + '장');
    } else if(kind === 'own-minus'){
      const n = Math.max(0, getOwn(id) - 1); setOwn(id, n); toast(n > 0 ? ('보유 수량 ' + n + '장') : '보유에서 뺐어요');
    }
    renderTabs();
    syncActButtons(id);
    if(tab === 'fav' || tab === 'own') renderFavOwn(tab);
    if(sheetOpen && currentCardId === id){
      const body = $('#sheetBody');
      const fav = isFav(id), own = getOwn(id);
      const fb = body.querySelector('.sheet-actions [data-act="fav"]');
      if(fb){ fb.setAttribute('aria-pressed', String(fav)); fb.innerHTML = '<svg class="glyph" aria-hidden="true"><use href="#glyph-heart"></use></svg>' + (fav ? '관심 해제' : '관심 담기'); }
      const sc = body.querySelector('.step-count'); if(sc) sc.textContent = '보유 ' + own + '장';
    }
  }

  function setTab(next){
    if(!TABS.some(t => t[0] === next)) return;
    tab = next;
    renderTabs();
    renderView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ------------------------------------------------------------ events */
  document.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if(act){ e.preventDefault(); e.stopPropagation(); handleAct(act.dataset.act, act.dataset.id); return; }
    const setback = e.target.closest('[data-setback]');
    if(setback){ openSetDetail(setback.dataset.setback); return; }
    if(e.target.closest('#sheetBack')){ if(returnSetId) openSetDetail(returnSetId); return; }
    const openSet = e.target.closest('[data-open-set]');
    if(openSet){ openSetDetail(openSet.dataset.openSet); return; }
    const open = e.target.closest('[data-open]');
    if(open){ openCard(open.dataset.open); return; }
    const tabBtn = e.target.closest('[data-tab]');
    if(tabBtn){ setTab(tabBtn.dataset.tab); return; }
    if(e.target.closest('#sheetClose') || e.target.closest('#sheetBg')){ closeSheet(); return; }
    if(e.target.closest('[data-retry-sets]')){ ensureCatalog(true); return; }
    const sgroup = e.target.closest('[data-sgroup]');
    if(sgroup){ catalogState.group = sgroup.dataset.sgroup; renderSets(); return; }
    const scf = e.target.closest('[data-scfilter]');
    if(scf){
      if(setSheet){
        setSheet.filter = scf.dataset.scfilter;
        $$('#setCardFilter .chip').forEach(ch => ch.classList.toggle('active', ch.dataset.scfilter === setSheet.filter));
        paintSetCards();
      }
      return;
    }
    const rcf = e.target.closest('[data-rcfilter]');
    if(rcf){
      if(setSheet){
        const val = rcf.getAttribute('data-rcfilter') || '';
        setSheet.rarity = (!val || setSheet.rarity === val) ? null : val;
        paintSetCards();
      }
      return;
    }
    const rset = e.target.closest('[data-retry-set]');
    if(rset){ const sid = rset.dataset.retrySet; setDetailCache.delete(sid); openSetDetail(sid); return; }
    const fchip = e.target.closest('[data-fchip]');
    if(fchip){ searchState[fchip.dataset.fchip] = fchip.dataset.val; runSearch(true); return; }
    const qs = e.target.closest('[data-quickset]');
    if(qs){ searchState.set = qs.dataset.quickset; const sel = $('#setSelect'); if(sel) sel.value = searchState.set; searchState.searched = true; runSearch(true); return; }
    const kw = e.target.closest('[data-kw]');
    if(kw){ searchState.q = kw.dataset.kw; const inp = $('#qInput'); if(inp) inp.value = searchState.q; searchState.searched = true; runSearch(true); return; }
    if(e.target.closest('#searchMore')){ searchState.shown += 60; paintSearchResults(); return; }
    const more = e.target.closest('[data-more]');
    if(more){
      const which = more.dataset.more;
      if(which === 'popular'){ popularShown += 24; renderView(); }
      else if(which === 'korean'){ koreanShown += 24; renderView(); }
      else if(which === 'ranking'){ rankingShown += 24; renderView(); }
      return;
    }
  });

  document.addEventListener('change', e => {
    if(e.target && e.target.id === 'popularSort'){
      popularSort = e.target.value; popularShown = 24; renderView();
    }
  });

  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && sheetOpen) closeSheet();
    if((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[data-open]')){
      e.preventDefault(); openCard(e.target.dataset.open);
    }
    if((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[data-open-set]')){
      e.preventDefault(); openSetDetail(e.target.dataset.openSet);
    }
  });

  /* ------------------------------------------------------------ boot */
  function boot(){
    renderTabs();
    renderHeader();
    fetchJSON('data/cards.json').then(d => {
      applyLoad(d);
      ensureCatalog();   // 세트 도감·검색 필터용 221개 세트 목록을 미리 받아 둔다
    }).catch(() => {
      $('#view').innerHTML = '<div class="empty"><h3>시세를 불러오지 못했어요</h3><p>인터넷 연결을 확인하고 잠시 후 다시 열어 주세요.</p><button class="btn key" type="button" data-retry-boot>다시 시도</button></div>';
    });
  }
  document.addEventListener('click', e => {
    if(e.target.closest('[data-retry-boot]')) location.reload();
  });
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
