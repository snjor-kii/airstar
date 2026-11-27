(() => {
  // 三个点位。x / y 是星星在插画上的位置（占宽高的百分比），已避开人物；
  // key 写进 NFC 标签和二维码的网址：?spot=1&k=3046db
  const SPOTS = [
    { id: '1', name: '第一站', place: '应援点位 A · 地点待定', key: '3046db', x: 12, y: 28 },
    { id: '2', name: '第二站', place: '应援点位 B · 地点待定', key: '33996d', x: 86, y: 13 },
    { id: '3', name: '第三站', place: '应援点位 C · 地点待定', key: 'd27a88', x: 89, y: 58 }
  ];
  const BG = 'assets/bg.jpg';
  const STORE = 'airstar-v2';
  const STAR = 'M0-16C2-5 5-2 16 0C5 2 2 5 0 16C-2 5-5 2-16 0C-5-2-2-5 0-16Z';
  const SERIF = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif';
  const SANS = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  const $ = s => document.querySelector(s);
  const byId = Object.fromEntries(SPOTS.map(s => [s.id, s]));
  const params = new URLSearchParams(location.search);
  const DEMO = params.has('demo');

  // 「第几位」计数：Abacus 免费计数服务，每次 hit 加一并返回当前值；演示模式用单独的命名空间，不污染正式数据
  const COUNTER = `https://abacus.jasoncameron.dev/hit/${DEMO ? 'aircans-airstar-demo' : 'aircans-airstar'}/`;
  async function hit(key) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch(COUNTER + key, { signal: ctrl.signal, cache: 'no-store' });
      const v = (await r.json()).value;
      return Number.isFinite(v) ? v : null;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }

  // 预览窗口、无痕模式等环境里 localStorage 可能不可用，退回到内存存储
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} },
    clear() { try { localStorage.removeItem(STORE); } catch (e) {} }
  };
  // state = { stars: { '1': { t: 时间戳, n: 第几位 } }, all: 第几位集齐 }
  let state = Object.assign({ stars: {}, all: null }, store.get());
  const save = () => store.set(state);

  $('#stars').innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<radialGradient id="gold"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#FFF3CC"/><stop offset="1" stop-color="#F2C66D"/></radialGradient>' +
    '<radialGradient id="haloG"><stop offset="0" stop-color="#FFF6DA" stop-opacity=".9"/><stop offset=".45" stop-color="#FFE7A8" stop-opacity=".35"/><stop offset="1" stop-color="#FFE7A8" stop-opacity="0"/></radialGradient>' +
    '</defs></svg>' +
    SPOTS.map(s =>
      `<div class="star" data-id="${s.id}" style="--x:${s.x}%;--y:${s.y}%">` +
      `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle class="halo" r="34" fill="url(#haloG)"/><circle class="ring" r="9"/><path class="core" d="${STAR}"/></svg>` +
      `<span class="star-label">${s.name}</span></div>`).join('');

  const pad = n => String(n).padStart(2, '0');
  const fmt = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const litCount = () => SPOTS.filter(s => state.stars[s.id]).length;
  const rankText = n => (n ? `第 ${n.toLocaleString('zh-CN')} 位` : '');
  function render() {
    const n = litCount();
    $('#litNum').textContent = n;
    document.querySelectorAll('.star').forEach(g => {
      const r = state.stars[g.dataset.id];
      g.classList.toggle('lit', !!r);
      // 星星下方的标签：点亮后带上「No.几」，截图分享时一眼能看到
      g.querySelector('.star-label').innerHTML = byId[g.dataset.id].name + (r && r.n ? `<em>No.${r.n.toLocaleString('zh-CN')}</em>` : '');
    });
    $('#list').innerHTML = SPOTS.map((s, i) => {
      const r = state.stars[s.id];
      return `
      <div class="row${r ? ' lit' : ''}">
        <span class="no">0${i + 1}</span>
        <div><b>${s.name}</b><small>${s.place}</small></div>
        <span class="st">${r ? `✦ ${r.n ? rankText(r.n) + '点亮' : '已点亮'}<small>${fmt(r.t)}</small>` : '待点亮'}</span>
      </div>`;
    }).join('');
    $('#cta').hidden = n < SPOTS.length;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  async function light(id) {
    const spot = byId[id];
    if (!spot) return toast('没有找到这个应援点');
    if (state.stars[id]) return toast(`${spot.name}已经亮过啦`);
    state.stars[id] = { t: Date.now(), n: null };
    save();
    render();
    const g = document.querySelector(`.star[data-id="${id}"]`);
    g.classList.remove('pop');
    void g.getBoundingClientRect();
    g.classList.add('pop');
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}

    const done = litCount() === SPOTS.length;
    const [n, all] = await Promise.all([hit('spot-' + id), done ? hit('all') : null]);
    state.stars[id].n = n;
    if (done) state.all = all;
    save();
    render();

    const left = SPOTS.length - litCount();
    if (done) { toast(all ? `你是${rankText(all)}点亮三颗星的人` : '三颗星都亮了'); setTimeout(showDone, 1400); }
    else toast(`${n ? `你是${rankText(n)}点亮${spot.name}的人` : `已点亮${spot.name}`}，还差 ${left} 颗`);
  }

  // ---------- 结果图：用同一张插画做底，文字和星星都放在人物以外的留白处 ----------
  const loadImg = src => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });

  function glowText(ctx, text, x, y, { size, font = SERIF, italic = false, color = '#1d4657', spacing = 0, glow = 16 }) {
    ctx.font = `${italic ? 'italic ' : ''}${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(255,255,255,.95)';
    ctx.shadowBlur = glow;
    for (let k = 0; k < 2; k++) {
      let cx = x;
      if (!spacing) ctx.fillText(text, cx, y);
      else for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + spacing; }
    }
    ctx.shadowBlur = 0;
    let w = ctx.measureText(text).width;
    if (spacing) w += spacing * [...text].length;
    return w;
  }

  function wash(ctx, x, y, rx, ry, a) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(.6, `rgba(255,255,255,${a * .6})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, s) {
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 3.2);
    halo.addColorStop(0, 'rgba(255,246,218,.95)');
    halo.addColorStop(.4, 'rgba(255,231,168,.4)');
    halo.addColorStop(1, 'rgba(255,231,168,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, s * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(s / 16, s / 16);
    const p = new Path2D(STAR);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 16);
    fill.addColorStop(0, '#fff'); fill.addColorStop(.45, '#FFF3CC'); fill.addColorStop(1, '#F2C66D');
    ctx.shadowColor = 'rgba(255,210,122,.95)'; ctx.shadowBlur = 24;
    ctx.fillStyle = fill; ctx.fill(p);
    ctx.shadowBlur = 0; ctx.lineWidth = 1.2; ctx.strokeStyle = '#fffaf0'; ctx.stroke(p);
    ctx.restore();
  }

  async function makeResult() {
    const img = await loadImg(BG);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const W = 1080, H = Math.round(W * img.height / img.width);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    const L = W * .06;

    // 左上留白：标题（人物头部从画面 40% 宽度往右才开始）
    wash(ctx, W * .2, H * .1, W * .34, H * .1, .6);
    glowText(ctx, 'ALL LIT · 3 / 3', L, H * .05, { size: 22, font: 'Georgia,serif', italic: true, color: '#477F9A', spacing: 3 });
    glowText(ctx, '恭喜你，', L, H * .1, { size: 66, spacing: 6 });
    glowText(ctx, '打卡成功！', L, H * .148, { size: 66, spacing: 6 });

    // 三颗星，位置和星图页一致
    SPOTS.forEach(s => {
      const x = W * s.x / 100, y = H * s.y / 100;
      drawStar(ctx, x, y, W * .034);
      ctx.font = `24px ${SERIF}`;
      const w = ctx.measureText(s.name).width + 4 * [...s.name].length;
      glowText(ctx, s.name, x - w / 2, y + W * .075, { size: 24, color: '#8a5f12', spacing: 4 });
    });

    // 左下留白：第几位 + 打卡记录 + 寄语引导 + 署名
    wash(ctx, W * .22, H * .8, W * .4, H * .22, .62);
    let y = H * .64;
    if (state.all) {
      glowText(ctx, '你是', L, y, { size: 30, spacing: 4 });
      y += H * .062;
      const num = state.all.toLocaleString('zh-CN');
      const dw = glowText(ctx, '第', L, y, { size: 34, spacing: 2 });
      const nw = glowText(ctx, num, L + dw + 10, y, { size: 104, font: 'Georgia,serif', italic: true, color: '#b9862a', glow: 20 });
      glowText(ctx, '位', L + dw + nw + 24, y, { size: 34, spacing: 2 });
      y += H * .038;
      glowText(ctx, '点亮三颗星的人', L, y, { size: 30, spacing: 4 });
    } else {
      glowText(ctx, '三颗星都亮了。', L, y + H * .04, { size: 34, spacing: 3 });
      y += H * .07;
    }
    y += H * .022;
    ctx.fillStyle = 'rgba(41,79,98,.35)';
    ctx.fillRect(L, y, W * .3, 1.5);
    SPOTS.forEach((s, i) => {
      const r = state.stars[s.id] || {};
      const ry = y + H * .026 + i * H * .022;
      glowText(ctx, `0${i + 1}`, L, ry, { size: 20, font: 'Georgia,serif', italic: true, color: '#b9862a' });
      glowText(ctx, `${s.name}  ${fmt(r.t || Date.now())}${r.n ? '  · ' + rankText(r.n) : ''}`, L + 38, ry, { size: 19, font: SANS, color: '#294F62' });
    });
    y += H * .026 + SPOTS.length * H * .022 + H * .02;
    ['沿途的光已经收好，', '也想听听你想对他说的话。'].forEach((t, i) =>
      glowText(ctx, t, L, y + i * H * .024, { size: 25, spacing: 2 }));

    const last = new Date(Math.max(...SPOTS.map(s => (state.stars[s.id] || {}).t || 0)) || Date.now());
    glowText(ctx, '艾热 Air · 沿途的星', L, H * .948, { size: 23, spacing: 3 });
    glowText(ctx, `${last.getFullYear()}.${pad(last.getMonth() + 1)}.${pad(last.getDate())}  ·  aircans.top`, L, H * .948 + 32, { size: 17, font: 'Georgia,serif', color: '#477F9A', spacing: 1 });

    return c.toDataURL('image/jpeg', .9);
  }

  let resultUrl = '';
  async function showDone() {
    $('#done').classList.add('show');
    document.body.style.overflow = 'hidden';
    $('#doneRank').innerHTML = state.all ? `你是第 <b>${state.all.toLocaleString('zh-CN')}</b> 位点亮三颗星的人` : '三颗星都亮了';
    if (!resultUrl) {
      try {
        resultUrl = await makeResult();
        $('#resultImg').src = resultUrl;
        $('#resultLoading').hidden = true;
      } catch (e) {
        $('#resultLoading').textContent = '结果图生成失败，刷新试试';
      }
    }
  }
  function hideDone() { $('#done').classList.remove('show'); document.body.style.overflow = ''; }

  $('#closeDone').onclick = hideDone;
  $('#viewResult').onclick = showDone;
  $('#saveImg').onclick = () => {
    if (!resultUrl) return;
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = '沿途的星-打卡成功.jpg';
    document.body.appendChild(a); a.click(); a.remove();
    toast('如果没有自动下载，长按图片保存');
  };

  // 演示模式：网址加 ?demo=1 显示底部模拟按钮，计数走单独的演示命名空间
  if (DEMO) {
    $('#demo').hidden = false;
    document.querySelectorAll('#demo [data-spot]').forEach(b => b.onclick = () => light(b.dataset.spot));
    $('#reset').onclick = () => {
      state = { stars: {}, all: null }; resultUrl = '';
      $('#resultImg').removeAttribute('src'); $('#resultLoading').hidden = false; $('#resultLoading').textContent = '正在生成结果图…';
      store.clear(); hideDone(); render(); toast('已重置，可以重新体验');
    };
  }

  render();

  // NFC 标签 / 二维码打开 ?spot=1&k=xxxx 时自动点亮对应的星
  const spot = params.get('spot');
  if (spot) {
    const ok = byId[spot] && params.get('k') === byId[spot].key;
    try { history.replaceState(null, '', location.pathname + (DEMO ? '?demo=1' : '')); } catch (e) {}
    setTimeout(() => ok ? light(spot) : toast('这个链接无效，请在应援点现场碰标签或扫码'), 600);
  }
})();
