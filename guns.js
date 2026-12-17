/* 4 súng mới: s = Pháo quả cầu tuyết (chỉ từ rương Giáng Sinh), j = Móc kéo, o = Hố đen, w = Nảy tường */
(function () {
  'use strict';
  // v: tốc độ, d: sát thương, r: cỡ đạn, cd: số khung hình chờ giữa 2 phát, life: thời gian bay
  const GN = {
    s: { v: .7, d: 1.2, r: 1.3, cd: 30, c: '#f8fafc' },
    j: { v: 1.4, d: .4, r: 1, cd: 90, c: '#a3e635', life: 60 },
    o: { v: .35, d: 2, r: 2.2, cd: 150, c: '#7c3aed', life: 90 },
    w: { v: 1, d: 1, r: 1, cd: 0, c: '#fb923c', life: 240 }
  };
  const PULL_R = 260, BOOM_R = 170, live = [], cds = new WeakMap();
  const _fire = fireB;
  fireB = function (own, x, y, a, sp, dmg, r, col, spc) {
    const k = GB && GB.k, g = GN[k];
    if (!g) return _fire.apply(this, arguments);
    const t = cds.get(own) || {}; cds.set(own, t);
    if (t[k] > frame) return null; // cả chùm nòng cùng khung hình vẫn được bắn
    const p = _fire(own, x, y, a, sp * g.v, dmg * g.d, r * g.r, g.c, spc);
    if (p) { p.nk = k; if (g.life) p.life = g.life; if (g.cd) setTimeout(() => { t[k] = frame + g.cd }, 0) }
    return p;
  };
  const foe = (p, e) => !e.dead && e !== p.own && foeOf(p.own, e);
  const hostile = p => p.own !== player && !ff(p.own, player) && p.dmg > 0;
  const near = (p, o, r) => Math.hypot(o.x - p.x, o.y - p.y) < r;
  const move = (o, x, y, step) => { const d = Math.hypot(x - o.x, y - o.y); if (d > 1) { o.x += (x - o.x) / d * step; o.y += (y - o.y) / d * step } };
  const hooked = new Map(); // nạn nhân -> {xe bắn, số khung còn kéo}
  function step() {
    proj.forEach(p => { if (GN[p.nk] && !p.seen) { p.seen = 1; p.base = p.dmg; live.push(p) } });
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i], end = p.dead || p.life <= 1;
      if (p.nk === 's' && !end) { p.r = Math.min(38, p.r + .35); p.dmg = Math.min(p.base * 3, p.dmg * 1.012); p.hp = Math.max(p.hp, p.dmg) }
      if (p.nk === 'w' && !end && hitWall(p.x + p.vx, p.y + p.vy, p.r + 2) && (p.bn || 0) < 3) {
        const bx = hitWall(p.x + p.vx, p.y, p.r + 2), by = hitWall(p.x, p.y + p.vy, p.r + 2);
        if (bx || !by) p.vx = -p.vx;
        if (by || !bx) p.vy = -p.vy;
        p.bn = (p.bn || 0) + 1; p.dmg *= 1.25;
      }
      if (p.nk === 'o') {
        enemies.forEach(e => { if (!e.net && foe(p, e) && near(p, e, PULL_R)) move(e, p.x, p.y, 2.5) });
        if (hostile(p) && near(p, player, PULL_R)) move(player, p.x, p.y, 2.5);
        if (frame % 8 === 0) nRing(p.x, p.y, p.col);
        if (end) {
          boom(p.x, p.y); nRing(p.x, p.y, p.col);
          if (!p._ns) {
            enemies.forEach(e => { if (foe(p, e) && near(p, e, BOOM_R)) hurtEnemy(e, p.dmg, p.own) });
            shapes.forEach(s => { if (!s.dead && near(p, s, BOOM_R)) hurtShape(s, p.dmg, p.own) });
          }
          if (hostile(p) && near(p, player, BOOM_R)) hurtPlayer(p.dmg, p.own);
        }
      }
      if (p.nk === 'j' && p.dead) {
        enemies.forEach(e => { if (!e.net && foe(p, e) && near(p, e, e.r + p.r + 25)) hooked.set(e, { to: p.own, n: 18 }) });
        if (hostile(p) && near(p, player, p.r + 50)) hooked.set(player, { to: p.own, n: 18 });
      }
      if (end) live.splice(i, 1);
    }
    hooked.forEach((h, v) => {
      if (Math.hypot(h.to.x - v.x, h.to.y - v.y) > 100) move(v, h.to.x, h.to.y, 16);
      if (--h.n <= 0 || v.dead) hooked.delete(v);
    });
  }
  const _bm = bmHit;
  bmHit = function () { if (running) step(); return _bm.apply(this, arguments) };
  // Giá xe: mỗi xe một giá riêng (đắt hơn, xếp theo sức mạnh trong cùng bậc); Hacker là xe đắt nhất: 50 triệu gems; các xe khác rẻ hơn nhiều
  const by = {};
  Object.keys(S).forEach(k => { const s = S[k]; if (k === 'basic' || s.price != null || /^shop_/.test(k) || !PRICE[s.tier]) return; (by[s.tier] = by[s.tier] || []).push(k) });
  Object.keys(by).forEach(t => {
    const pw = k => (S[k].hp || 1) * (S[k].dmg || 1) * (S[k].speed || 1) / (S[k].reload || 10), ks = by[t].sort((a, b) => pw(a) - pw(b));
    ks.forEach((k, i) => { S[k].price = Math.round(PRICE[t] * 1.5 * (.8 + .9 * i / Math.max(1, ks.length - 1)) / 100) * 100 });
  });
  if (S.hacker) S.hacker.price = 5e7;
})();
