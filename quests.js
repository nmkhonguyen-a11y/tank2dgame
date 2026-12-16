/* Nhiệm vụ hằng ngày · Giờ vàng nhân đôi gems · Biểu cảm nhanh */
(function () {
  'use strict';
  const day = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // theo giờ Việt Nam
  const QS = [
    { id: 'kill10', t: 'Hạ 10 xe tăng', k: 'kill', n: 10, g: 5000 },
    { id: 'kill25', t: 'Hạ 25 xe tăng', k: 'kill', n: 25, g: 15000 },
    { id: 'chest1', t: 'Mở 1 rương', k: 'chest', n: 1, g: 8000 }
  ];
  function dq() {
    if (!D.dq || D.dq.day !== day()) D.dq = { day: day(), kill: 0, chest: 0, done: [] };
    if (!Array.isArray(D.dq.done)) D.dq.done = [];
    return D.dq;
  }
  const api = window.TWE_Q = {
    add(k, n) { try { const q = dq(); q[k] = (q[k] || 0) + (n || 1); render() } catch (e) { } },
    claim(id) {
      const q = dq(), d = QS.find(x => x.id === id);
      if (!d || q.done.includes(id) || (q[d.k] || 0) < d.n) return;
      q.done.push(id); D.gems += d.g; try { save() } catch (e) { }
      try { text(player.x, player.y - 60, '+' + d.g.toLocaleString('vi-VN') + ' 💎', '#fbbf24') } catch (e) { }
      render();
    }
  };
  // đếm xe bị bạn hạ (chủ phòng tính trực tiếp; người chơi khác nhận qua tin thưởng 'rw')
  const _he = hurtEnemy;
  hurtEnemy = function (e, a, s, c) {
    const was = e && !e.dead, r = _he.apply(this, arguments);
    if (was && e.dead && s === player) api.add('kill');
    return r;
  };
  // giờ vàng: 5 phút đầu của mỗi 30 phút, mọi người cùng lúc (theo đồng hồ)
  const gold = () => { const d = new Date(), m = d.getMinutes() % 30; return m < 5 ? (5 - m) * 60 - d.getSeconds() : 0 };
  let lastD = null, lastG = 0;
  setInterval(() => {
    try {
      if (!window.D) return;
      if (gold() > 0 && D === lastD && D.gems > lastG && D.gems - lastG < 500000) D.gems += D.gems - lastG;
      lastD = D; lastG = D.gems;
      const b = el('twGold', 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:70;background:#92400e;color:#fde68a;border:2px solid #fbbf24;border-radius:20px;padding:3px 14px;font:bold 13px sans-serif');
      const s = gold(); b.style.display = s ? 'block' : 'none'; if (s) b.textContent = '⭐ GIỜ VÀNG: gems ×2 · còn ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    } catch (e) { }
  }, 500);
  function el(id, css) { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.style.cssText = css; document.body.appendChild(e) } return e }
  // bảng nhiệm vụ
  const btn = el('twQBtn', 'position:fixed;left:8px;bottom:8px;z-index:70');
  btn.innerHTML = '<button style="background:#1e293b;color:#fbbf24;border:1px solid #fbbf24;border-radius:8px;padding:5px 9px;cursor:pointer">📅 Nhiệm vụ</button>';
  const pan = el('twQ', 'position:fixed;left:8px;bottom:44px;z-index:70;width:250px;background:#0b1220ee;border:1px solid #fbbf24;border-radius:10px;padding:8px;color:#fff;font:13px sans-serif;display:none');
  btn.onclick = () => { pan.style.display = pan.style.display === 'none' ? 'block' : 'none'; render() };
  function render() {
    if (pan.style.display === 'none') return;
    let q; try { q = dq() } catch (e) { return }
    pan.innerHTML = '<b style="color:#fbbf24">📅 Nhiệm vụ hôm nay</b>' + QS.map(d => {
      const v = Math.min(q[d.k] || 0, d.n), ok = v >= d.n, got = q.done.includes(d.id);
      return '<div style="margin-top:6px">' + d.t + ' <span style="color:#94a3b8">(' + v + '/' + d.n + ')</span> · 💎 ' + d.g.toLocaleString('vi-VN') + ' ' + (got ? '✅' : ok ? '<button onclick="TWE_Q.claim(\'' + d.id + '\')" style="background:#16a34a;color:#fff;border:0;border-radius:6px;padding:2px 8px;cursor:pointer">NHẬN</button>' : '') + '</div>';
    }).join('');
  }
  // biểu cảm nhanh khi đang trong trận online: , . / ;
  const EM = { Comma: '🆘 Giúp tôi!', Period: '⚠️ Cẩn thận!', Slash: '👍 Tốt lắm!', Semicolon: '📍 Tập trung ở đây!' };
  addEventListener('keydown', e => {
    const m = EM[e.code], hud = document.getElementById('olHud');
    if (!m || e.repeat || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || !hud || hud.classList.contains('hidden')) return;
    try { TWE_ONLINE.chat(m); text(player.x, player.y - 50, m, '#fde68a') } catch (x) { }
  });
})();
