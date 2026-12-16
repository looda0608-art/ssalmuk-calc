/* 쌀먹 계산기 — 계산 로직 + UI */
(function () {
  'use strict';

  const STORE_KEY = 'ssalmuk-calc:v2';
  const DAYS = 30;
  const MIN_WAGE_2026 = 10320;
  const CLIMATE = 9;   // 기후환경요금 원/kWh
  const FUEL = 5;      // 연료비조정요금 원/kWh (분기별 변동)
  const VAT = 1.10;
  const FUND = 0.037;

  /* 한전 주택용 전력(저압) 기타계절 요율 */
  const TIER = {
    1: { basic: 910, price: 120.0, label: '1구간' },
    2: { basic: 1600, price: 214.6, label: '2구간' },
    3: { basic: 7300, price: 307.3, label: '3구간' }
  };

  /* 게임 프리셋 — 시세와 일일 수급량은 2026-12-16 실거래·공개 시세 기준 참고값.
     거래 글 기준 단위(unit)와 그 단위당 가격(price)을 같이 맞춰 두어야 단위 혼동이 없다. */
  const GAMES = [
    { id: 'linm',  label: '리니지M',     full: '리니지M',            unit: 1000, price: 20000, daily: 200,  fee: 5,
      basis: '시세 기준: 리니지M 1,000다이아 20,491원 · 1만 다이아 약 20만 원 (2026-12-16 겜스닥·바로템 실거래, 최근 30일 평균 19,543원)' },
    { id: 'linw',  label: '리니지W',     full: '리니지W',            unit: 1000, price: 13000, daily: 300,  fee: 5, approx: true,
      basis: '시세 기준: 리니지W 서버별 100다이아 990~1,680원 → 1,000다이아 약 1만~1만 7천 원 (중간값 적용, 서버 편차 큼)' },
    { id: 'lin2m', label: '리니지2M',    full: '리니지2M',           unit: 1000, price: 17000, daily: 250,  fee: 5, approx: true,
      basis: '시세 기준: 리니지2M 100다이아 1,700~1,800원대 → 1,000다이아 약 1만 7천 원 (아이템매니아 거래 기준)' },
    { id: 'odin',  label: '오딘',        full: '오딘: 발할라 라이징', unit: 1000, price: 4100,  daily: 1000, fee: 5,
      basis: '시세 기준: 오딘 1만 다이아 40,000~43,000원 → 1,000다이아 약 4,100원 (2026-12-16 이지오딘·아이템매니아)' },
    { id: 'odinq', label: '오딘Q',       full: '오딘Q: 발키리스콜',   unit: 1000, price: 4100,  daily: 1000, fee: 5, approx: true,
      basis: '2027-01-26 출시 예정이라 시세가 아직 없습니다. 원작 오딘 시세(1,000다이아 4,100원)로 임시 설정했으니 출시 후 직접 넣어 주세요.' },
    { id: 'nc',    label: '나이트 크로우', full: '나이트 크로우',       unit: 1000, price: 6500,  daily: 400,  fee: 5, approx: true,
      basis: '나이트 크로우는 최근 다이아 매물 표본이 거의 없습니다(2023년 1,000다이아 5,800~7,600원). 거래소에서 확인한 값을 직접 넣는 것을 권합니다.' },
    { id: 'ln',    label: '로드나인',     full: '로드나인',            unit: 1000, price: 7400,  daily: 500,  fee: 5,
      basis: '시세 기준: 로드나인 1,000다이아 7,357원 (2026-12-16 겜스닥)' },
    { id: 'custom', label: '직접 입력',   full: '직접 입력',           unit: 1000, price: 10000, daily: 200,  fee: 5, custom: true,
      basis: '직접 입력 — 거래소에서 확인한 시세와 본인 계정의 실제 일일 획득량을 넣으세요.' }
  ];

  const BROKERS = [
    { id: 'barotem', name: '바로템',    fee: 5, wf: 1000 },
    { id: 'itembay', name: '아이템베이', fee: 5, wf: 1000 },
    { id: 'mania',   name: '매니아',    fee: 5, wf: 1000 },
    { id: 'direct',  name: '직거래',    fee: 0, wf: 0 }
  ];

  const DEVICES = [
    { id: 'gdesk', name: '게이밍 데스크탑', w: 250 },
    { id: 'desk',  name: '일반 데스크탑',   w: 150 },
    { id: 'glap',  name: '게이밍 노트북',   w: 90 },
    { id: 'mini',  name: '미니PC·저전력',   w: 40 },
    { id: 'custom', name: '직접 입력',      w: null }
  ];

  const DEFAULTS = {
    game: 'linm',
    currency: '다이아',
    unit: 1000,
    price: 20000,
    dailyDia: 200,
    accounts: 3,
    exchangeFee: 5,
    broker: 'barotem',
    brokerFee: 5,
    withdrawFee: 1000,
    withdrawCount: 4,
    device: 'gdesk',
    pcW: 250,
    pcCount: 1,
    hours: 24,
    tier: 2,
    houseKwh: ''
  };

  let state = Object.assign({}, DEFAULTS);

  /* ---------- helpers ---------- */
  const $ = (s) => document.querySelector(s);
  const nf = (n, d) => {
    const v = Number(n) || 0;
    return v.toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  };
  const won = (n) => nf(Math.round(n)) + '원';
  const signed = (n) => (n < 0 ? '−' : '') + nf(Math.abs(Math.round(n))) + '원';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 전기요금 ---------- */
  function billFor(kwh) {
    let basic, energy;
    if (kwh <= 200) { basic = 910; energy = kwh * 120.0; }
    else if (kwh <= 400) { basic = 1600; energy = 200 * 120.0 + (kwh - 200) * 214.6; }
    else { basic = 7300; energy = 200 * 120.0 + 200 * 214.6 + (kwh - 400) * 307.3; }
    const base = basic + energy + kwh * (CLIMATE + FUEL);
    const total = base * VAT + base * FUND;
    return Math.floor(total / 10) * 10; // 10원 미만 절사
  }

  function electricitySimple(kwh, tier) {
    const rate = (TIER[tier] || TIER[2]).price;
    return Math.round(kwh * (rate + CLIMATE + FUEL) * (1 + (VAT - 1) + FUND));
  }

  /* ---------- 계산 ---------- */
  function calc() {
    const unit = Number(state.unit) || 1000;
    const price = Number(state.price) || 0;
    const dailyDia = Number(state.dailyDia) || 0;
    const acc = clamp(Number(state.accounts) || 1, 1, 10);
    const exPct = Number(state.exchangeFee) || 0;
    const brPct = Number(state.brokerFee) || 0;
    const wdCnt = Number(state.withdrawCount) || 0;
    const wdEach = Number(state.withdrawFee) || 0;
    const pcW = Number(state.pcW) || 0;
    const pcN = clamp(Number(state.pcCount) || 1, 1, 99);
    const hours = clamp(Number(state.hours) || 0, 0, 24);

    const diaDay = dailyDia * acc;
    const diaMonth = diaDay * DAYS;
    const gross = (diaMonth / unit) * price;
    const exFee = gross * exPct / 100;
    const afterEx = gross - exFee;
    const brFee = afterEx * brPct / 100;
    const afterBr = afterEx - brFee;
    const wdFee = wdCnt * wdEach;

    const kwh = pcW * hours * DAYS * pcN / 1000;
    const house = Number(state.houseKwh) || 0;
    const elec = house > 0
      ? Math.max(0, billFor(house + kwh) - billFor(house))
      : electricitySimple(kwh, Number(state.tier) || 2);

    const net = afterBr - wdFee - elec;
    const perDay = net / DAYS;
    const perHour = hours > 0 ? net / (DAYS * hours) : 0;
    const cost = exFee + brFee + wdFee + elec;
    const costRate = gross > 0 ? (cost / gross) * 100 : 0;

    const keep = (1 - exPct / 100) * (1 - brPct / 100);
    const bepElec_dia = keep > 0 && price > 0 ? ((elec / DAYS) / keep) / price * unit : Infinity;
    const bepAll_dia = keep > 0 && price > 0 ? (((elec + wdFee) / DAYS) / keep) / price * unit : Infinity;

    return {
      game: GAMES.find((g) => g.id === state.game) || GAMES[0],
      currency: state.game === 'custom' ? (state.currency || '다이아') : '다이아',
      unit, price, dailyDia, acc, exPct, brPct, wdCnt, wdEach,
      pcW, pcN, hours, tier: Number(state.tier) || 2, house,
      diaDay, diaMonth, gross, exFee, brFee, wdFee, kwh, elec, net,
      perDay, perHour, cost, costRate, bepElec_dia, bepAll_dia
    };
  }

  /* ---------- 렌더: 입력 상태 ---------- */
  function renderChips() {
    const gt = $('#gameTabs');
    gt.innerHTML = GAMES.map((g) =>
      `<button type="button" role="tab" data-game="${g.id}" aria-selected="${g.id === state.game}">${g.full}</button>`
    ).join('');
    gt.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.game === state.game);
      b.addEventListener('click', () => selectGame(b.dataset.game));
    });

    const bt = $('#brokerTabs');
    bt.innerHTML = BROKERS.map((b) =>
      `<button type="button" data-broker="${b.id}">${b.name}${b.fee ? ' ' + b.fee + '%' : ''}</button>`
    ).join('');
    bt.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.broker === state.broker);
      b.addEventListener('click', () => selectBroker(b.dataset.broker));
    });

    const dt = $('#deviceTabs');
    dt.innerHTML = DEVICES.map((d) =>
      `<button type="button" data-device="${d.id}">${d.name}${d.w ? ' ' + d.w + 'W' : ''}</button>`
    ).join('');
    dt.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.device === state.device);
      b.addEventListener('click', () => selectDevice(b.dataset.device));
    });

    $('#unitToggle').querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.unit) === Number(state.unit));
    });
    $('#accQuick').querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.acc) === Number(state.accounts));
    });
    $('#hoursQuick').querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.h) === Number(state.hours));
    });
  }

  function syncInputs() {
    $('#accOut').textContent = state.accounts;
    $('#hours').value = state.hours;
    $('#hoursOut').textContent = state.hours + '시간';
    $('#tier').value = String(state.tier);
    $('#customCurrencyWrap').hidden = state.game !== 'custom';
    $('#currencyName').value = state.currency || '다이아';
    formatInput($('#dailyDia'), state.dailyDia);
    formatInput($('#unitPrice'), state.price);
    formatInput($('#exchangeFee'), state.exchangeFee, true);
    formatInput($('#brokerFee'), state.brokerFee, true);
    formatInput($('#withdrawFee'), state.withdrawFee);
    formatInput($('#withdrawCount'), state.withdrawCount);
    formatInput($('#pcW'), state.pcW);
    formatInput($('#pcCount'), state.pcCount);
    formatInput($('#houseKwh'), state.houseKwh);
  }

  function formatInput(el, val, isDecimal) {
    if (!el) return;
    if (val === '' || val === null || val === undefined) { el.value = ''; return; }
    const n = Number(val);
    el.value = isDecimal ? String(n) : nf(n);
  }

  /* ---------- 렌더: 결과 ---------- */
  const ded = (v) => (Math.round(v) > 0 ? '−' + nf(Math.round(v)) + '원' : '0원');

  function bepSub(dia, bep) {
    if (!isFinite(bep) || !(dia > 0)) return '시세·수수료를 입력하세요';
    if (dia < bep) return '현재 ' + nf(dia) + ' · 부족 ' + Math.round((1 - dia / bep) * 100) + '%';
    const ratio = dia / bep;
    if (ratio >= 5) return '현재 ' + nf(dia) + ' · 필요량의 ' + (ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)) + '배';
    return '현재 ' + nf(dia) + ' · 여유 +' + Math.round((ratio - 1) * 100) + '%';
  }

  function render() {
    const r = calc();
    const cur = r.currency;

    $('#unitDia').textContent = '(' + cur + ')';
    $('#unitPriceLabel').textContent = nf(r.unit) + cur + '당 (원)';

    /* 단위 혼동 방지 — 현재 입력을 1,000개·1만 개 기준으로 동시에 보여준다 */
    const per1000 = r.unit > 0 ? (r.price / r.unit) * 1000 : 0;
    const per10000 = r.unit > 0 ? (r.price / r.unit) * 10000 : 0;
    const mirror = $('#priceMirror');
    if (mirror) mirror.textContent = '→ 1,000' + cur + ' ' + nf(Math.round(per1000)) + '원 = 1만 ' + cur + ' ' + nf(Math.round(per10000)) + '원';
    const basisEl = $('#priceBasis');
    if (basisEl) basisEl.textContent = (r.game.approx ? '추정 · ' : '') + (r.game.basis || '');
    $('#diaDay').textContent = nf(r.diaDay) + ' ' + cur;
    $('#diaMonth').textContent = '월 ' + nf(r.diaMonth) + ' ' + cur;
    $('#withdrawTotal').textContent = won(r.wdFee);
    $('#kwhOut').textContent = nf(Math.round(r.kwh * 10) / 10, 1) + ' kWh';
    $('#exactOut').textContent = r.house > 0 ? '누진 전체 계산' : '구간 단가 방식';

    const netEl = $('#netMonth');
    netEl.textContent = signed(r.net);
    netEl.classList.toggle('neg', r.net < 0);

    $('#netDay').textContent = signed(r.perDay);
    $('#netAcc').textContent = signed(r.net / r.acc);
    $('#netHour').textContent = signed(r.perHour);

    const wpct = (r.perHour / MIN_WAGE_2026) * 100;
    $('#minwage').textContent = r.perHour <= 0 ? '0%' : (wpct >= 999 ? '999%↑' : wpct.toFixed(1) + '%');
    $('#costRate').textContent = r.costRate.toFixed(1) + '%';

    $('#bGross').textContent = nf(Math.round(r.gross)) + '원';
    $('#bEx').textContent = ded(r.exFee);
    $('#bBr').textContent = ded(r.brFee);
    $('#bWd').textContent = ded(r.wdFee);
    $('#bEl').textContent = ded(r.elec);
    $('#bNet').textContent = signed(r.net);

    const dia = r.diaDay;
    const bepE = Math.round(r.bepElec_dia);
    const bepA = Math.round(r.bepAll_dia);
    $('#bepDia').textContent = isFinite(bepE) ? nf(bepE) + ' ' + cur : '—';
    $('#bepAll').textContent = isFinite(bepA) ? nf(bepA) + ' ' + cur : '—';
    $('#bepDiaSub').textContent = bepSub(dia, bepE);
    $('#bepAllSub').textContent = bepSub(dia, bepA);

    $('#stickyNet').textContent = signed(r.net);
    window.__lastResult = r;
    save();
  }

  /* ---------- 이벤트 ---------- */
  function selectGame(id) {
    const g = GAMES.find((x) => x.id === id);
    if (!g) return;
    state.game = id;
    state.unit = g.unit;
    state.price = g.price;
    state.exchangeFee = g.fee;
    if (g.daily) state.dailyDia = g.daily;
    if (g.custom) state.currency = state.currency || '다이아';
    renderChips();
    syncInputs();
    render();
  }

  function selectBroker(id) {
    const b = BROKERS.find((x) => x.id === id);
    if (!b) return;
    state.broker = id;
    state.brokerFee = b.fee;
    state.withdrawFee = b.wf;
    if (b.wf === 0 && Number(state.withdrawCount) > 0 && id === 'direct') state.withdrawCount = 0;
    if (id !== 'direct' && !Number(state.withdrawCount)) state.withdrawCount = 4;
    renderChips();
    syncInputs();
    render();
  }

  function selectDevice(id) {
    const d = DEVICES.find((x) => x.id === id);
    if (!d) return;
    state.device = id;
    if (d.w) state.pcW = d.w;
    renderChips();
    syncInputs();
    render();
  }

  function bindNum(sel, key, opts) {
    const el = $(sel);
    if (!el) return;
    const decimal = !!(opts && opts.decimal);
    el.addEventListener('focus', () => {
      el.value = (state[key] === '' || state[key] === null) ? '' : String(state[key]);
      try { el.select(); } catch (e) {}
    });
    el.addEventListener('input', () => {
      let v = el.value.replace(/[^\d.]/g, '');
      if (decimal) {
        const i = v.indexOf('.');
        if (i > -1) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '');
      } else {
        v = v.replace(/\./g, '');
      }
      el.value = v;
      state[key] = v === '' ? '' : (decimal ? parseFloat(v) : parseInt(v, 10));
      if (decimal && isNaN(state[key])) state[key] = '';
      if (!decimal && isNaN(state[key])) state[key] = '';
      if (key === 'pcW' && state.device !== 'custom') {
        const d = DEVICES.find((x) => x.id === state.device);
        if (d && d.w && Number(state.pcW) !== d.w) {
          state.device = 'custom';
          document.querySelectorAll('#deviceTabs button').forEach((b) => b.classList.toggle('on', b.dataset.device === 'custom'));
        }
      }
      render();
    });
    el.addEventListener('blur', () => {
      if (state[key] === '' || isNaN(state[key])) {
        state[key] = opts && opts.min !== undefined ? opts.min : '';
      }
      if (state[key] !== '' && opts && opts.min !== undefined && Number(state[key]) < opts.min) state[key] = opts.min;
      formatInput(el, state[key], decimal);
      render();
    });
  }

  function bindEvents() {
    bindNum('#dailyDia', 'dailyDia', { min: 0 });
    bindNum('#unitPrice', 'price', { min: 0 });
    bindNum('#exchangeFee', 'exchangeFee', { decimal: true, min: 0 });
    bindNum('#brokerFee', 'brokerFee', { decimal: true, min: 0 });
    bindNum('#withdrawFee', 'withdrawFee', { min: 0 });
    bindNum('#withdrawCount', 'withdrawCount', { min: 0 });
    bindNum('#pcW', 'pcW', { min: 0 });
    bindNum('#pcCount', 'pcCount', { min: 1 });
    bindNum('#houseKwh', 'houseKwh', {});

    $('#currencyName').addEventListener('input', (e) => {
      state.currency = e.target.value || '다이아';
      render();
    });

    $('#accMinus').addEventListener('click', () => {
      state.accounts = clamp(Number(state.accounts) - 1, 1, 10);
      renderChips(); syncInputs(); render();
    });
    $('#accPlus').addEventListener('click', () => {
      state.accounts = clamp(Number(state.accounts) + 1, 1, 10);
      renderChips(); syncInputs(); render();
    });
    $('#accQuick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-acc]');
      if (!b) return;
      state.accounts = Number(b.dataset.acc);
      renderChips(); syncInputs(); render();
    });

    $('#unitToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-unit]');
      if (!b) return;
      const oldUnit = Number(state.unit) || 1000;
      const newUnit = Number(b.dataset.unit);
      /* 단위만 바꿔서 결과가 10배 틀어지는 일을 막기 위해, 금액도 같은 의미로 환산한다 */
      if (newUnit > 0 && oldUnit > 0 && newUnit !== oldUnit) {
        const p = Number(state.price);
        if (isFinite(p) && p > 0) state.price = Math.round((p / oldUnit) * newUnit);
      }
      state.unit = newUnit;
      renderChips();
      syncInputs();
      render();
    });

    $('#hours').addEventListener('input', (e) => {
      state.hours = clamp(Number(e.target.value) || 1, 1, 24);
      $('#hoursOut').textContent = state.hours + '시간';
      renderChips(); render();
    });
    $('#hoursQuick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-h]');
      if (!b) return;
      state.hours = Number(b.dataset.h);
      renderChips(); syncInputs(); render();
    });

    $('#tier').addEventListener('change', (e) => {
      state.tier = Number(e.target.value);
      render();
    });

    $('#copyBtn').addEventListener('click', copySummary);
    $('#resetBtn').addEventListener('click', reset);
    $('#stickyGo').addEventListener('click', () => {
      $('#sec-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ---------- 요약 복사 ---------- */
  function summaryText() {
    const r = window.__lastResult || calc();
    const cur = r.currency;
    const t = TIER[r.tier] || TIER[2];
    const lines = [
      '[쌀먹 순수익 계산 · ' + r.game.full + ']',
      '· 계정 ' + r.acc + '개 × ' + nf(r.dailyDia) + cur + '/일 = ' + nf(r.diaDay) + cur + '/일 (월 ' + nf(r.diaMonth) + cur + ')',
      '· 시세 ' + nf(r.price) + '원 / ' + nf(r.unit) + cur + ' (1만 ' + cur + ' ' + nf(Math.round(r.unit > 0 ? (r.price / r.unit) * 10000 : 0)) + '원)',
      '',
      '월 총매출        ' + nf(Math.round(r.gross)) + '원',
      '게임 거래소 ' + r.exPct + '%  ' + ded(r.exFee),
      '중개 ' + brokerName() + ' ' + r.brPct + '%  ' + ded(r.brFee),
      '출금 수수료 ' + r.wdCnt + '회  ' + ded(r.wdFee),
      'PC 전기세 (' + r.pcW + 'W × ' + r.hours + 'h × ' + r.pcN + '대, ' + t.label + ')  ' + ded(r.elec),
      '────────────────────',
      '월 순수익        ' + signed(r.net),
      '· 일 ' + signed(r.perDay) + ' · 가동 1시간당 ' + signed(r.perHour),
      '· 손익분기: 전기세 본전 ' + (isFinite(r.bepElec_dia) ? nf(Math.round(r.bepElec_dia)) : '-') + cur + '/일, 전체 ' + (isFinite(r.bepAll_dia) ? nf(Math.round(r.bepAll_dia)) : '-') + cur + '/일',
      '',
      'https://looda0608-art.github.io/ssalmuk-calc/'
    ];
    return lines.join('\n');
  }

  function brokerName() {
    const b = BROKERS.find((x) => x.id === state.broker);
    return b ? b.name : '중개';
  }

  function copySummary() {
    const text = summaryText();
    const done = () => toast('결과 요약을 복사했어요');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => legacyCopy(text, done));
    } else {
      legacyCopy(text, done);
    }
  }

  function legacyCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사에 실패했어요'); }
    document.body.removeChild(ta);
  }

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
  }

  /* ---------- 저장/초기화 ---------- */
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return;
      Object.keys(DEFAULTS).forEach((k) => {
        if (saved[k] !== undefined) state[k] = saved[k];
      });
      if (!GAMES.some((g) => g.id === state.game)) state.game = DEFAULTS.game;
      if (!BROKERS.some((b) => b.id === state.broker)) state.broker = DEFAULTS.broker;
      if (!DEVICES.some((d) => d.id === state.device)) state.device = DEFAULTS.device;
      state.accounts = clamp(Number(state.accounts) || 1, 1, 10);
      state.hours = clamp(Number(state.hours) || 24, 1, 24);
      state.tier = [1, 2, 3].indexOf(Number(state.tier)) > -1 ? Number(state.tier) : 2;
    } catch (e) {}
  }

  function reset() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    state = Object.assign({}, DEFAULTS);
    renderChips();
    syncInputs();
    render();
    toast('기본값으로 되돌렸어요');
  }

  /* ---------- 모바일 하단바 ---------- */
  function initSticky() {
    const bar = $('#stickyBar');
    const target = $('#sec-result');
    bar.hidden = false;
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        bar.style.transform = en.isIntersecting ? 'translateY(120%)' : 'translateY(0)';
        bar.style.transition = 'transform .22s ease';
      });
    }, { threshold: 0.18 });
    io.observe(target);
  }

  /* ---------- 시작 ---------- */
  function init() {
    load();
    renderChips();
    syncInputs();
    bindEvents();
    render();
    initSticky();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
