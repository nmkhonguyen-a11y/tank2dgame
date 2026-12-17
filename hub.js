/* Tank Warfare: Evolution - HUB PHÒNG/TRẬN (logic dùng chung)
   Chạy được ở 2 nơi:
   - Node.js (server.js)  : máy chủ riêng, kết nối WebSocket.
   - Trình duyệt (online.js, chế độ P2P): chủ phòng tự làm máy chủ, người khác nối vào qua PeerJS -> KHÔNG cần máy chủ.
   Hub không biết gì về mạng: mỗi kết nối chỉ cần một hàm tx(obj) để gửi tin cho người đó.

   Chế độ (cfg.mode):
     team : Chiến đấu theo TEAM 2-10 đội (căn cứ, vùng an toàn, cờ) - thắng khi đủ số hạ gục
     koth : VUA ĐỒI - đội đứng một mình trong vùng giữa bản đồ được 1 điểm/giây
     br   : SINH TỒN THU HẸP - mỗi người một đội, 1 mạng, vòng bo thu nhỏ, người cuối cùng thắng
     pve  : SINH TỒN PvE - cùng một thế giới NPC/shape như offline
   "Chủ phòng" (room.host) là máy điều khiển thế giới (bot, NPC, shape, cờ) và phát cho mọi người qua tin 'w'. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TWE_HUB = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COUNTDOWN_MS = 5000, RESET_MS = 12000;
  const TEAMALL = ['b', 'g', 'r', 'y', 'c', 'p', 'o', 'm', 't', 'w']; // trùng với TEAMALL của game
  const MODE_DEF = {
    team: { teams: 2, kills: 50, time: 600, bots: 5 },
    koth: { teams: 2, kills: 100, time: 600, bots: 5, hills: 1 },
    br: { teams: 0, kills: 0, time: 600, bots: 0 },
    pve: { teams: 0, kills: 0, time: 1800, bots: 0 }
  };
  const clamp = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d; };
  const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const cleanName = s => String(s || 'Player').replace(/[<>&"'\u0000-\u001f]/g, '').trim().slice(0, 16) || 'Player';

  function cleanCfg(o, base) {
    o = o || {}; const has = !!base; base = base || {};
    const ctf = o.mode === 'ctf' || (!o.mode && !!base.ctf); // CƯỚP CỜ = chế độ Team + luật cờ
    if (o.mode === 'ctf') o = Object.assign({ kills: 3 }, o, { mode: 'team' });
    const god = o.mode === 'god' || (!o.mode && !!base.god); // THE GOD = PvE co-op + luật riêng
    if (o.mode === 'god') o = Object.assign({}, o, { mode: 'pve' });
    const mode = MODE_DEF[o.mode] ? o.mode : (MODE_DEF[base.mode] ? base.mode : 'team');
    const changed = has && o.mode && o.mode !== base.mode;
    const cur = Object.assign({ lv: 11, max: 10, pub: true, fair: false },
      has ? { lv: base.lv, max: base.max, pub: base.pub, fair: base.fair } : {},
      MODE_DEF[mode], (!changed && has) ? { teams: base.teams, kills: base.kills, time: base.time, bots: base.bots, hills: base.hills, ch: base.ch } : {});
    if (o.mode === 'team' && ctf && o.kills === undefined && !(has && base.ctf)) cur.kills = 3;
    ['lv', 'teams', 'kills', 'time', 'bots', 'max', 'pub', 'fair', 'hills', 'ch'].forEach(k => { if (o[k] !== undefined) cur[k] = o[k]; });
    const team = mode === 'team' || mode === 'koth';
    return {
      mode, god: god && mode === 'pve', ctf: ctf && mode === 'team',
      theme: ['pre', 'xmas', 'classic'].includes(o.theme || base.theme) ? (o.theme || base.theme) : '',
      lv: clamp(cur.lv, 1, 11, 11),
      teams: team ? clamp(cur.teams, 2, 10, 2) : 0,
      kills: team ? (ctf && mode === 'team' ? clamp(cur.kills, 1, 20, 3) : clamp(cur.kills, 5, 600, MODE_DEF[mode].kills)) : 0,
      time: (mode === 'pve' && +cur.time === 0) ? 0 : clamp(cur.time, 60, mode === 'pve' ? 7200 : 1800, MODE_DEF[mode].time),
      bots: team ? clamp(cur.bots, 0, 20, 5) : 0,
      hills: mode === 'koth' ? clamp(cur.hills, 1, 5, 1) : 0,
      ch: mode !== 'br' ? clamp(cur.ch, 0, 10, 0) : 0, // >0: server chung (mọi chế độ)
      max: clamp(cur.max, mode === 'pve' ? 1 : 2, 10, 10),
      pub: !!cur.pub, fair: !!cur.fair
    };
  }

  function createHub(opt) {
    opt = opt || {};
    const rooms = new Map(), conns = new Map(), aidIdx = new Map(), presIdx = new Map(), ghist = []; // aidIdx: ID tài khoản -> kết nối đang online
    let nextId = 1;
    function send(c, obj) { try { c.tx(obj); } catch (e) { } }

    /** Thêm một kết nối mới. tx(obj) = cách gửi tin cho người này. Trả về đối tượng kết nối. */
    function addConn(tx) {
      const c = { tx, id: (nextId++).toString(36), name: 'Player', room: null, tokens: 0, win: Date.now(), team: 'b', ready: false, tk: 'basic', kills: 0, deaths: 0, lastDie: 0, alive: true, place: 0, inz: false, aid: '', uadmin: false, lastG: 0 };
      conns.set(c.id, c);
      send(c, { t: 'welcome', id: c.id }); send(c, { t: 'pvech', n: pveCh() });
      return c;
    }
    const onlineOf = aid => presIdx.get(String(aid || '')) || aidIdx.get(String(aid || ''));
    const trades = new Map(); let tidN = 1;
    const tOf = c => { for (const t of trades.values()) if (t.a === c || t.b === c) return t; return null; };
    function tEnd(t, why) { trades.delete(t.id); [t.a, t.b].forEach(p => send(p, { t: 'tend', tid: t.id, why })); }
    function tPush(t) { [['a', t.a, 'b'], ['b', t.b, 'a']].forEach(([s, p, o]) => send(p, { t: 'tstate', tid: t.id, mine: t.off[s], theirs: t.off[o], myok: t.ok[s], theirok: t.ok[o] })); }
    const cleanOffer = x => { x = x || {}; const list = a => [...new Set((Array.isArray(a) ? a : []).map(String).filter(k => /^[A-Za-z0-9_]{1,40}$/.test(k)))].slice(0, 5); const g = Math.floor(Number(x.gems) || 0); return { gems: g >= 0 && g <= 1e9 ? g : 0, tanks: list(x.tanks), guns: list(x.guns) }; };
    function drop(c) { const tr = tOf(c); if (tr) tEnd(tr, 'Đối phương đã thoát'); if (!conns.has(c.id)) return; conns.delete(c.id); if (c.aid && aidIdx.get(c.aid) === c) aidIdx.delete(c.aid); if (c.pres && presIdx.get(c.aid) === c) presIdx.delete(c.aid); leaveRoom(c); }
    function closeAll() { rooms.forEach(r => { clearInterval(r.timer); clearTimeout(r.resetT); clearTimeout(r.cdT); }); rooms.clear(); conns.clear(); }

    /* ---------------- Phòng ---------------- */
    function newCode() { if (opt.fixedCode) { const f = opt.fixedCode; opt.fixedCode = null; return f; } for (; ;) { let s = ''; for (let i = 0; i < 4; i++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; if (!rooms.has(s)) return s; } }
    const members = r => [...r.players.values()];
    const isTeamMode = r => r.cfg.mode === 'team' || r.cfg.mode === 'koth';
    const teamKeys = r => TEAMALL.slice(0, r.cfg.teams);
    const teamCount = (r, t) => members(r).filter(p => p.team === t).length;
    const teamCap = r => isTeamMode(r) ? Math.ceil(r.cfg.max / r.cfg.teams) : r.cfg.max;
    const needsAuth = r => r.cfg.mode === 'pve' || r.cfg.bots > 0;
    const humansAlive = r => members(r).filter(p => p.alive !== false);

    function assign(r, c) {
      const m = r.cfg.mode;
      if (m === 'br') c.team = 'f' + c.id;
      else if (m === 'pve') c.team = 'b';
      else { const ks = teamKeys(r); let best = ks[0]; ks.forEach(k => { if (teamCount(r, k) < teamCount(r, best)) best = k; }); c.team = best; }
    }
    function reassignAll(r) { members(r).forEach(p => { p.team = null; }); members(r).forEach(p => { assign(r, p); p.ready = false; }); }
    function freshScore(r) { const s = {}; if (isTeamMode(r)) teamKeys(r).forEach(k => { s[k] = 0; }); return s; }

    function bcast(r, obj, exceptId) { members(r).forEach(p => { if (p.id !== exceptId) send(p, obj); }); if (r.watch) r.watch.forEach(w => { if (w.id !== exceptId) send(w, obj); }); }
    const fl = (r, t) => { r.ctf = r.ctf || {}; return (r.ctf[t] = r.ctf[t] || { c: null, home: true }); };
    function ctfDrop(r, c, x, y) { const f = r.carry && r.carry[c.id]; if (!f) return; delete r.carry[c.id]; r.ctf[f] = { c: null, home: false, x: +x || c.px || 0, y: +y || c.py || 0 }; bcast(r, { t: 'ctf', f, c: null, x: r.ctf[f].x, y: r.ctf[f].y }); }
    function roomInfo(r) {
      return {
        t: 'room', code: r.code, host: r.host, state: r.state, cfg: r.cfg, score: r.score,
        players: members(r).map(p => ({ id: p.id, aid: p.aid || '', adm: !!p.uadmin, name: p.name, team: p.team, ready: p.ready, tk: p.tk, kills: p.kills, deaths: p.deaths, alive: p.alive !== false }))
      };
    }
    const pushRoom = r => bcast(r, roomInfo(r));

    function createRoom(host, cfg) {
      const r = { code: newCode(), host: host.id, players: new Map(), state: 'lobby', cfg: cleanCfg(cfg), score: {}, startAt: 0, endAt: 0, timer: null, resetT: null, cdT: null, hz: {} };
      rooms.set(r.code, r);
      joinRoom(host, r);
      return r;
    }
    function isFull(r) {
      if (r.players.size >= r.cfg.max) return true;
      return isTeamMode(r) && Math.min(...teamKeys(r).map(k => teamCount(r, k))) >= teamCap(r);
    }
    function joinRoom(c, r) {
      if (c.room) leaveRoom(c);
      c.room = r; assign(r, c);
      c.ready = false; c.kills = 0; c.deaths = 0; c.alive = true; c.place = 0;
      r.players.set(c.id, c);
      pushRoom(r);
      if (r.state === 'countdown' || r.state === 'playing') { sendStart(c, r); if (r.cfg.ctf) send(c, { t: 'ctf', all: r.ctf || {} }); }
    }
    function leaveRoom(c) {
      if (c.watching) { c.watching.watch.delete(c.id); c.watching = null; }
      const r = c.room; if (!r) return;
      ctfDrop(r, c);
      r.players.delete(c.id); c.room = null;
      if (!r.players.size) { clearInterval(r.timer); clearTimeout(r.resetT); clearTimeout(r.cdT); rooms.delete(r.code); return; }
      const wasHost = r.host === c.id;
      if (wasHost) r.host = members(r)[0].id;
      bcast(r, { t: 'left', id: c.id });
      pushRoom(r);
      if (r.state === 'playing' || r.state === 'countdown') {
        if (wasHost && needsAuth(r)) return endMatch(r, 'draw', 'host');
        if (r.cfg.mode === 'br') { checkBR(r); return; }
        if (r.cfg.mode === 'team' && r.cfg.bots === 0) {
          const ne = teamKeys(r).filter(k => teamCount(r, k) > 0);
          if (ne.length < 2) endMatch(r, ne[0] || 'draw');
        }
      }
    }
    const slotOf = (r, p) => r.cfg.mode === 'br' ? members(r).findIndex(q => q.id === p.id) : members(r).filter(q => q.team === p.team).findIndex(q => q.id === p.id);
    function startPayload(r) { return members(r).map(p => ({ id: p.id, name: p.name, team: p.team, tk: p.tk, slot: slotOf(r, p), alive: p.alive !== false })); }
    function sendStart(c, r) {
      const now = Date.now();
      send(c, { t: 'start', cfg: r.cfg, you: c.id, host: r.host, players: startPayload(r), spec: !!c.watching, in: Math.max(0, r.startAt - now), left: r.cfg.time === 0 ? 0 : (r.state === 'playing' ? Math.max(0, r.endAt - now) : r.cfg.time * 1000), score: r.score, late: r.state === 'playing' });
    }
    function startMatch(r) {
      r.state = 'countdown'; r.score = freshScore(r); r.startAt = Date.now() + COUNTDOWN_MS; r.hz = {}; r.ctf = {}; r.carry = {};
      members(r).forEach(p => { p.kills = 0; p.deaths = 0; p.lastDie = 0; p.ready = false; p.alive = true; p.place = 0; p.inz = false; });
      members(r).forEach(p => sendStart(p, r));
      clearInterval(r.timer); clearTimeout(r.cdT);
      r.cdT = setTimeout(() => {
        if (r.state !== 'countdown' || !rooms.has(r.code)) return;
        r.state = 'playing'; r.endAt = r.cfg.time ? Date.now() + r.cfg.time * 1000 : 0;
        r.timer = setInterval(() => {
          if (r.state !== 'playing') return;
          if (r.cfg.mode === 'koth') kothTick(r);
          if (r.state !== 'playing') return;
          const left = r.endAt ? r.endAt - Date.now() : 0;
          if (r.endAt && left <= 0) return timeEnd(r);
          bcast(r, { t: 'tick', left, score: r.score, alive: humansAlive(r).length });
        }, 1000);
      }, COUNTDOWN_MS);
    }
    function kothTick(r) {
      let sc = false;
      for (let h = 1; h <= (r.cfg.hills || 1); h++) { // mỗi đồi: đội đứng một mình được 1 điểm/giây
        const pres = {};
        members(r).forEach(p => { if (p.inz === h && p.alive !== false) pres[p.team] = (pres[p.team] || 0) + 1; });
        const z = (r.hz && r.hz[h]) || {};
        Object.keys(z).forEach(t => { if (z[t] > 0) pres[t] = (pres[t] || 0) + z[t]; });
        const ts = Object.keys(pres).filter(t => pres[t] > 0);
        if (ts.length === 1 && r.score[ts[0]] !== undefined) { r.score[ts[0]]++; sc = true; if (opt.weeklyAdd) members(r).forEach(p => { if (p.inz === h && p.team === ts[0] && p.aid) opt.weeklyAdd(p.aid, 'koth', 1); }); }
      }
      if (sc) checkWin(r);
    }
    function checkWin(r) {
      if (!isTeamMode(r)) return;
      const k = Object.keys(r.score).find(t => r.score[t] >= r.cfg.kills);
      if (k) endMatch(r, k);
    }
    function checkBR(r) {
      if (r.cfg.mode !== 'br' || (r.state !== 'playing' && r.state !== 'countdown')) return;
      const al = humansAlive(r);
      if (al.length <= 1) endMatch(r, al[0] ? al[0].id : 'draw');
    }
    function timeEnd(r) {
      const md = r.cfg.mode;
      if (md === 'pve') return endMatch(r, 'done', 'time');
      if (md === 'br') {
        const al = humansAlive(r).sort((a, b) => b.kills - a.kills);
        return endMatch(r, al.length > 1 && al[0].kills === al[1].kills ? 'draw' : (al[0] ? al[0].id : 'draw'), 'time');
      }
      const top = Object.keys(r.score).sort((a, b) => r.score[b] - r.score[a]);
      endMatch(r, top.length > 1 && r.score[top[0]] === r.score[top[1]] ? 'draw' : top[0], 'time');
    }
    function endMatch(r, winner, reason) {
      if (r.state === 'ended' || r.state === 'lobby') return;
      r.state = 'ended'; clearInterval(r.timer); clearTimeout(r.cdT);
      if (r.cfg.mode === 'br') members(r).forEach(p => { if (p.alive !== false) p.place = p.id === winner ? 1 : (p.place || 2); });
      bcast(r, { t: 'end', mode: r.cfg.mode, winner, reason: reason || '', score: r.score, board: members(r).map(p => ({ id: p.id, name: p.name, team: p.team, tk: p.tk, kills: p.kills, deaths: p.deaths, place: p.place })) });
      clearTimeout(r.resetT);
      r.resetT = setTimeout(() => {
        if (!rooms.has(r.code)) return;
        r.state = 'lobby'; r.score = {}; r.hz = {};
        members(r).forEach(p => { p.ready = false; p.alive = true; });
        pushRoom(r);
      }, RESET_MS);
    }

    const pveCh = () => clamp(opt.pveCh, 1, 10, 3);
    function findQuick() {
      let best = null;
      for (const r of rooms.values()) {
        if (!r.cfg.pub || r.state === 'ended' || isFull(r) || (r.cfg.mode === 'br' && r.state !== 'lobby')) continue;
        if (!best || r.players.size > best.players.size) best = r;
      }
      return best;
    }

    /* ---------------- Xử lý tin nhắn ---------------- */
    const setName = (c, n) => { if (!c.aid) c.name = cleanName(n || c.name); };
    function joinChecked(c, t) { // trả về thông báo lỗi hoặc '' nếu vào được
      if (isFull(t)) return 'Phòng đã đầy';
      if (t.state === 'ended') return 'Phòng đang tổng kết, thử lại sau vài giây';
      if (t.cfg.mode === 'br' && t.state !== 'lobby') return 'Trận sinh tồn đã bắt đầu, không vào muộn được';
      joinRoom(c, t); return '';
    }
    function handle(c, m) {
      const now = Date.now();
      if (now - c.win > 1000) { c.win = now; c.tokens = 0; }
      if (++c.tokens > 600) return; // chống spam
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      const r = c.room, isHost = !!r && r.host === c.id;
      switch (m.t) {
        case 'hello': setName(c, m.name); send(c, { t: 'welcome', id: c.id }); if (r) pushRoom(r); break; // gửi lại welcome phòng khi tin đầu bị lỡ
        case 'ping': send(c, { t: 'pong', ts: m.ts }); break;
        case 'rooms': send(c, { t: 'rooms', list: [...rooms.values()].filter(x => x.cfg.pub && x.state !== 'ended').map(x => ({ code: x.code, host: (x.players.get(x.host) || {}).name, n: x.players.size, max: x.cfg.max, state: x.state, lv: x.cfg.lv, kills: x.cfg.kills, mode: x.cfg.god ? 'god' : x.cfg.ctf ? 'ctf' : x.cfg.mode })).slice(0, 30) }); break;
        case 'create': setName(c, m.name); if (m.tk) c.tk = String(m.tk).slice(0, 40); createRoom(c, m.cfg); break;
        case 'join': {
          setName(c, m.name); if (m.tk) c.tk = String(m.tk).slice(0, 40);
          const t = rooms.get(String(m.code || '').toUpperCase().trim());
          if (!t) return send(c, { t: 'err', m: 'Không tìm thấy phòng ' + (m.code || '') });
          const e = joinChecked(c, t); if (e) send(c, { t: 'err', m: e });
          break;
        }
        case 'auth': { // gắn tài khoản (token đăng nhập) vào kết nối: tên theo tài khoản, có ID để bạn bè tìm
          const u = opt.verify ? opt.verify(m.token) : null;
          if (!u) { send(c, { t: 'authfail' }); break; }
          if (m.pres) { c.pres = true; c.aid = u.id; c.uadmin = !!u.admin; c.name = cleanName(u.username); presIdx.set(u.id, c); send(c, { t: 'authed', aid: u.id, admin: c.uadmin, pres: true }); break; } // kết nối thông báo: không đụng tới kết nối chơi game
          if (c.aid && aidIdx.get(c.aid) === c) aidIdx.delete(c.aid);
          const old = aidIdx.get(u.id); if (old && old !== c) { old.aid = ''; send(old, { t: 'forced', m: 'Tài khoản vừa đăng nhập ở nơi khác' }); }
          c.aid = u.id; c.uadmin = !!u.admin; c.name = cleanName(u.username); aidIdx.set(u.id, c);
          send(c, { t: 'authed', aid: u.id, admin: c.uadmin }); send(c, { t: 'ghist', list: ghist });
          if (r) pushRoom(r); break;
        }
        case 'gchat': { // phòng chat chung cho mọi người đang online
          const txt = String(m.m || '').trim().slice(0, 160);
          if (!txt || now - c.lastG < 700) break;
          if (c.aid && opt.isMuted && opt.isMuted(c.aid)) { send(c, { t: 'gerr', m: 'Bạn đang bị cấm chat' }); break; }
          c.lastG = now;
          const o = { t: 'gchat', name: c.name, aid: c.aid || '', admin: c.uadmin, m: txt, ts: now };
          ghist.push(o); if (ghist.length > 40) ghist.shift();
          conns.forEach(x => send(x, o)); break;
        }
        case 'joinid': { // dán ID bạn bè để vào đúng phòng của họ
          setName(c, m.name); if (m.tk) c.tk = String(m.tk).slice(0, 40);
          const t = aidIdx.get(String(m.aid || '').trim());
          if (!t) return send(c, { t: 'err', m: 'ID này hiện không online' });
          if (t === c) return send(c, { t: 'err', m: 'Đó là ID của chính bạn' });
          if (!t.room) return send(c, { t: 'err', m: 'Bạn này chưa ở trong phòng nào' });
          if (t.room === c.room) return send(c, { t: 'err', m: 'Bạn đã ở cùng phòng' });
          const e = joinChecked(c, t.room); if (e) send(c, { t: 'err', m: e });
          break;
        }
        case 'quickch': case 'quickpve': { // vào server chung: rơi ngẫu nhiên vào 1 trong N server của chế độ đó
          const md = ['pve', 'god', 'ctf', 'team', 'koth'].includes(m.mode) ? m.mode : 'pve';
          setName(c, m.name); if (m.tk) c.tk = String(m.tk).slice(0, 40);
          const ch = 1 + Math.floor(Math.random() * pveCh()); let t = null;
          for (const x of rooms.values()) if ((x.cfg.god ? 'god' : x.cfg.ctf ? 'ctf' : x.cfg.mode) === md && x.cfg.ch === ch && x.cfg.pub && x.state !== 'ended' && !isFull(x) && (!t || x.players.size > t.players.size)) t = x;
          if (t) { const e = joinChecked(c, t); if (e) send(c, { t: 'err', m: e }); else joinRoom(c, t); }
          else createRoom(c, { mode: md, ch, pub: true, max: 10, theme: m.theme });
          break;
        }
        case 'setch': if (c.uadmin) { opt.pveCh = clamp(m.n, 1, 10, 3); send(c, { t: 'pvech', n: pveCh() }); } break;
        case 'quick': {
          setName(c, m.name); if (m.tk) c.tk = String(m.tk).slice(0, 40);
          const t = findQuick();
          if (t) joinRoom(c, t); else createRoom(c, { pub: true });
          break;
        }
        case 'leave': leaveRoom(c); send(c, { t: 'left', id: c.id, self: true }); break;
        case 'ready': if (r && r.state === 'lobby') { c.ready = !!m.v; pushRoom(r); } break;
        case 'pick': if (r && r.state === 'lobby') { c.tk = String(m.tk || 'basic').slice(0, 40); pushRoom(r); } break;
        case 'team': {
          if (!r || r.state !== 'lobby' || !isTeamMode(r)) break;
          const t = String(m.team);
          if (teamKeys(r).includes(t) && t !== c.team && teamCount(r, t) < teamCap(r)) { c.team = t; c.ready = false; pushRoom(r); }
          break;
        }
        case 'cfg': if (isHost && r.state === 'lobby') {
          const old = r.cfg; r.cfg = cleanCfg(m.cfg, old);
          if (r.cfg.mode !== old.mode || r.cfg.teams !== old.teams) reassignAll(r);
          pushRoom(r);
        } break;
        case 'kick': if (isHost && r.state === 'lobby') { const v = r.players.get(String(m.id)); if (v && v !== c) { send(v, { t: 'kicked' }); leaveRoom(v); } } break;
        case 'start': {
          if (!isHost || r.state !== 'lobby') break;
          const md = r.cfg.mode, n = r.players.size;
          if (md === 'br' && n < 2) return send(c, { t: 'err', m: 'Sinh tồn thu hẹp cần ít nhất 2 người chơi' });
          if (isTeamMode(r) && r.cfg.bots === 0) {
            if (n < 2) return send(c, { t: 'err', m: 'Cần ít nhất 2 người chơi (hoặc thêm bot cho mỗi đội)' });
            if (teamKeys(r).filter(k => teamCount(r, k) > 0).length < 2) return send(c, { t: 'err', m: 'Cần ít nhất 2 đội có người' });
          }
          if (members(r).some(p => p.id !== r.host && !p.ready)) return send(c, { t: 'err', m: 'Còn người chưa sẵn sàng' });
          startMatch(r); break;
        }
        case 'rejoin': if (r && (r.state === 'playing' || r.state === 'countdown') && r.cfg.mode !== 'br') sendStart(c, r); break;
        case 'endgame': if (isHost && r.state === 'playing') endMatch(r, 'done', 'host'); break;
        case 'st': { // trạng thái xe: chuyển tiếp cho người khác trong phòng
          if (!r || r.state !== 'playing') break;
          m.id = c.id; c.px = +m.x || 0; c.py = +m.y || 0; if (m.tk) c.tk = String(m.tk).slice(0, 40); c.inz = +m.z || 0;
          bcast(r, m, c.id); break;
        }
        case 'fire': {
          if (!r || r.state !== 'playing') break;
          m.id = c.id; bcast(r, m, c.id); break;
        }
        case 'w': { // chủ phòng phát trạng thái thế giới (NPC, bot, shape, cờ...)
          if (!isHost || r.state !== 'playing') break;
          const d = m.d || {};
          if (d.k === 'hz') { r.hz = d.z || {}; break; }
          if (d.k === 'join') members(r).forEach(p => { if (p.team === d.f) p.team = d.to; });
          m.id = c.id; bcast(r, m, c.id); break;
        }
        case 'h': { // người chơi báo sát thương lên NPC/bot/shape -> chuyển cho chủ phòng
          if (!r || r.state !== 'playing' || isHost) break;
          const host = r.players.get(r.host); if (host) send(host, { t: 'h', from: c.id, d: m.d }); break;
        }
        case 'to': { // chủ phòng gửi riêng cho một người (phần thưởng...)
          if (!isHost) break;
          const v = r.players.get(String(m.id)); if (v) send(v, { t: 'to', d: m.d }); break;
        }
        case 'sc': { // chủ phòng báo bot/NPC bị hạ -> tính điểm đội
          if (!isHost || r.state !== 'playing' || r.cfg.mode !== 'team' || r.cfg.ctf) break;
          if (r.score[m.team] === undefined) break;
          const k = m.by ? r.players.get(String(m.by)) : null;
          if (k) k.kills++;
          r.score[m.team]++;
          bcast(r, { t: 'kill', v: null, vn: String(m.vn || 'Bot').slice(0, 20), by: k ? k.id : null, bt: m.team, score: r.score });
          checkWin(r); break;
        }
        case 'die': {
          if (!r || r.state !== 'playing' || c.alive === false || now - c.lastDie < 1200) break;
          c.lastDie = now; c.deaths++;
          const md = r.cfg.mode, k = m.by ? r.players.get(String(m.by)) : null, foe = !!k && k.id !== c.id && k.team !== c.team;
          let by = null;
          if (foe) { k.kills++; by = k.id; if (k.aid && opt.weeklyAdd) opt.weeklyAdd(k.aid, 'kills', 1); }
          ctfDrop(r, c, m.x, m.y);
          if (md === 'team' && !r.cfg.ctf) {
            if (foe) r.score[k.team]++;
            else if (!k && m.bt && m.bt !== c.team && r.score[m.bt] !== undefined) r.score[m.bt]++;
          }
          if (md === 'br') {
            c.alive = false; c.place = humansAlive(r).length + 1;
            bcast(r, { t: 'kill', v: c.id, by, score: r.score, alive: humansAlive(r).length, place: c.place });
            checkBR(r); break;
          }
          bcast(r, { t: 'kill', v: c.id, by, bt: m.bt || null, score: r.score });
          checkWin(r);
          break;
        }
        case 'tinv': { if (!c.aid) { send(c, { t: 'err', m: 'Cần đăng nhập tài khoản để trao đổi' }); break; } const o = onlineOf(m.to); if (!o || o === c) { send(c, { t: 'err', m: 'Người này không online' }); break; } if (tOf(c) || tOf(o)) { send(c, { t: 'err', m: 'Một trong hai người đang trong giao dịch khác' }); break; } const t = { id: 't' + (tidN++), a: c, b: o, st: 'wait', off: { a: cleanOffer(), b: cleanOffer() }, ok: { a: false, b: false } }; trades.set(t.id, t); send(o, { t: 'tinv', tid: t.id, from: c.aid, name: c.name }); send(c, { t: 'tmsg', m: 'Đã gửi lời mời trao đổi tới ' + o.name }); setTimeout(() => { if (t.st === 'wait' && trades.has(t.id)) tEnd(t, 'Lời mời hết hạn'); }, 60000); break; }
        case 'tres': { const t = trades.get(String(m.tid)); if (!t || t.b !== c || t.st !== 'wait') break; if (!m.ok) { tEnd(t, 'Đối phương đã từ chối'); break; } t.st = 'open'; send(t.a, { t: 'topen', tid: t.id, who: { aid: t.b.aid, name: t.b.name } }); send(t.b, { t: 'topen', tid: t.id, who: { aid: t.a.aid, name: t.a.name } }); break; }
        case 'toffer': { const t = trades.get(String(m.tid)); if (!t || t.st !== 'open' || (t.a !== c && t.b !== c)) break; t.off[t.a === c ? 'a' : 'b'] = cleanOffer(m.offer); t.ok = { a: false, b: false }; tPush(t); break; }
        case 'tok': { const t = trades.get(String(m.tid)); if (!t || t.st !== 'open' || (t.a !== c && t.b !== c)) break; t.ok[t.a === c ? 'a' : 'b'] = !!m.v; tPush(t); if (t.ok.a && t.ok.b) { const R = opt.liveTrade ? opt.liveTrade(t.a.aid, t.b.aid, t.off.a, t.off.b) : { ok: false, err: 'Máy chủ chưa hỗ trợ' }; if (!R.ok) { t.ok = { a: false, b: false }; tPush(t); [t.a, t.b].forEach(p => send(p, { t: 'tmsg', m: '❌ ' + R.err })); } else { trades.delete(t.id); send(t.a, { t: 'tdone', tid: t.id, rev: R.a.rev, gave: t.off.a, got: t.off.b }); send(t.b, { t: 'tdone', tid: t.id, rev: R.b.rev, gave: t.off.b, got: t.off.a }); } } break; }
        case 'tchat': { const t = trades.get(String(m.tid)); if (!t || (t.a !== c && t.b !== c) || (c.aid && opt.isMuted && opt.isMuted(c.aid))) break; const msg = { t: 'tchat', tid: t.id, from: c.name, m: String(m.m || '').slice(0, 200) }; send(t.a, msg); send(t.b, msg); break; }
        case 'tcancel': { const t = trades.get(String(m.tid)); if (t && (t.a === c || t.b === c)) tEnd(t, 'Giao dịch đã bị hủy'); break; }
        case 'fg': { if (!r || r.state !== 'playing' || !r.cfg.ctf || c.alive === false) break; const f = String(m.f), s = fl(r, f); if (!teamKeys(r).includes(f) || f === c.team || s.c || (r.carry && r.carry[c.id])) break; s.c = c.id; s.home = false; (r.carry = r.carry || {})[c.id] = f; bcast(r, { t: 'ctf', f, c: c.id }); break; }
        case 'fd': if (r) ctfDrop(r, c, m.x, m.y); break;
        case 'fc': { if (!r || r.state !== 'playing' || !r.cfg.ctf) break; const f = r.carry && r.carry[c.id]; if (!f) break; const own = fl(r, c.team); if (own.c || !own.home) break; r.score[c.team] = (r.score[c.team] || 0) + 1; delete r.carry[c.id]; r.ctf[f] = { c: null, home: true }; bcast(r, { t: 'ctf', f, c: null, home: true, score: r.score }); checkWin(r); break; }
        case 'fr': { if (!r || !r.cfg.ctf) break; const s = fl(r, c.team); if (s.home || s.c) break; r.ctf[c.team] = { c: null, home: true }; bcast(r, { t: 'ctf', f: c.team, c: null, home: true }); break; }
        case 'weekly': send(c, Object.assign({ t: 'weekly' }, opt.weeklyTop ? opt.weeklyTop(c.aid) : { kills: [], lv: [], gems: [], left: 0 })); break;
        case 'dm': if (c.aid && !(opt.isMuted && opt.isMuted(c.aid))) { const o = onlineOf(m.to); if (o) send(o, { t: 'dm', from: c.aid, name: c.name, m: String(m.m || '').slice(0, 200) }); } break;
        case 'invite': if (c.aid && c.room) { const o = onlineOf(m.to); if (o) send(o, { t: 'invite', from: c.aid, name: c.name, code: c.room.code }); } break;
        case 'fonline': { const list = (Array.isArray(m.aids) ? m.aids : []).slice(0, 100).map(String); send(c, { t: 'fon', on: list.filter(a => aidIdx.has(a) || presIdx.has(a)).map(a => { const x = aidIdx.get(a) || presIdx.get(a), rr = x.room; return { a, name: x.name, room: rr && rr.cfg.pub ? rr.code : '', st: rr ? rr.state : '' }; }) }); break; }
        case 'watch': { const t = rooms.get(String(m.code || '').toUpperCase()); if (!t || t.state !== 'playing' || (!t.cfg.pub && !c.uadmin)) { send(c, { t: 'err', m: 'Không xem được phòng này (cần phòng công khai đang chơi)' }); break; } if (c.room) leaveRoom(c); setName(c, m.name); (t.watch = t.watch || new Map()).set(c.id, c); c.watching = t; sendStart(c, t); send(c, Object.assign({}, roomInfo(t))); if (t.cfg.ctf) send(c, { t: 'ctf', all: t.ctf || {} }); break; }
        case 'chat': if (r && !(c.aid && opt.isMuted && opt.isMuted(c.aid))) bcast(r, { t: 'chat', id: c.id, name: c.name, team: c.team, m: String(m.m || '').slice(0, 120) }); break;
      }
    }

    /* ---- cho server.js / quản trị viên ---- */
    function kickAid(aid) { const pc = presIdx.get(String(aid)); if (pc) { send(pc, { t: 'forced', m: 'Bạn đã bị đăng xuất khỏi máy chủ' }); try { pc.close && pc.close(); } catch (e) { } } const c = aidIdx.get(String(aid)); if (!c) return !!pc; send(c, { t: 'forced', m: 'Bạn đã bị đăng xuất khỏi máy chủ' }); leaveRoom(c); try { c.close && c.close(); } catch (e) { } return true; }
    function sendToAid(aid, obj) { const c = aidIdx.get(String(aid)); if (!c) return false; send(c, obj); return true; }
    function broadcastAll(obj) { conns.forEach(c => send(c, obj)); }
    return { rooms, conns, addConn, handle, drop, closeAll, kickAid, sendToAid, broadcastAll };
  }
  return { createHub, cleanCfg, TEAMALL, MODE_DEF };
});
