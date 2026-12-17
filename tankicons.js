/* Ảnh xe tăng đứng bên trái tên xe trong màn hình Tặng quà / Trao đổi (và cửa sổ trao đổi trực tiếp) */
(function () {
  'use strict';
  const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
  const byName = {};
  const index = () => Object.keys(S).forEach(k => { const s = S[k]; if (s && s.name) byName[s.name + ' [' + s.tier + ']'] = k });
  function paint(cn) {
    try {
      const s = S[cn.dataset.ik]; if (!s) return; const w = cn.width, h = cn.height, c = cn.getContext('2d');
      c.clearRect(0, 0, w, h); drawTank(c, w / 2, h / 2 + 1, .55 * w / 90, s.color, s.ring, -Math.PI / 2, s.bar, s.ram, s.shape); cn.dataset.done = '1';
    } catch (e) { }
  }
  const html = (k, w, h) => '<canvas class="twIcon" data-ik="' + esc(k) + '" width="' + (w || 46) + '" height="' + (h || 36) + '" style="vertical-align:middle;margin-right:5px"></canvas>';
  window.TWE_ICON = { html };
  const mkCanvas = k => { const c = document.createElement('canvas'); c.className = 'twIcon'; c.dataset.ik = k; c.width = 46; c.height = 36; c.style.cssText = 'vertical-align:middle;margin-right:5px'; return c };
  // chữ "🚗 Tên [TIER]" (hộp thư, đề nghị trao đổi, quà) -> ảnh xe + tên
  function textWalk(root) {
    const re = /🚗 ([^\[\]]+?) \[([A-Z]+)\]/g, nodes = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.includes('🚗 ') && !/^(SCRIPT|STYLE|OPTION|TEXTAREA|BUTTON)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => {
      const t = n.nodeValue, frag = document.createDocumentFragment(); let m, last = 0, hit = false; re.lastIndex = 0;
      while ((m = re.exec(t))) {
        const k = byName[m[1] + ' [' + m[2] + ']']; if (!k) continue; hit = true;
        frag.appendChild(document.createTextNode(t.slice(last, m.index))); frag.appendChild(mkCanvas(k)); frag.appendChild(document.createTextNode(m[1] + ' [' + m[2] + ']')); last = m.index + m[0].length;
      }
      if (hit) { frag.appendChild(document.createTextNode(t.slice(last))); n.parentNode.replaceChild(frag, n) }
    });
  }
  // ô chọn xe: thay <select> bằng danh sách có ảnh xe bên trái tên (giữ select gốc để code cũ vẫn đọc được giá trị)
  const SELS = ['acTank', 'tOt', 'tWt', 'olTk']; // olTk = chọn xe trong phòng online
  function enhance(sel) {
    if (sel.dataset.pk) return; sel.dataset.pk = '1';
    const box = document.createElement('div'), cur = document.createElement('div'), list = document.createElement('div');
    box.style.cssText = 'position:relative;margin:3px 0'; cur.style.cssText = 'display:flex;align-items:center;background:#1e293b;border:1px solid #475569;border-radius:6px;padding:3px 6px;cursor:pointer;min-height:40px;color:#fff';
    list.style.cssText = 'display:none;position:absolute;left:0;right:0;z-index:60;max-height:240px;overflow:auto;background:#0f172a;border:1px solid #38bdf8;border-radius:6px;color:#fff';
    const label = (k, t) => (k && S[k] ? html(k) : '<span style="display:inline-block;width:51px"></span>') + '<span>' + esc(t) + '</span>';
    const sync = () => { const o = sel.options[sel.selectedIndex]; cur.innerHTML = label(o ? o.value : '', o ? o.textContent : '') + '<span style="margin-left:auto">▾</span>' };
    let built = false; // chỉ dựng danh sách (kèm ảnh) khi mở lần đầu, để không nặng khi có hàng trăm xe
    const build = () => {
      built = true;
      [...sel.options].forEach(o => {
        const r = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;padding:3px 6px;cursor:pointer' + (o.selected ? ';background:#14365d' : ''); r.innerHTML = label(o.value, o.textContent);
        r.onmouseenter = () => r.style.background = '#1e3a5f'; r.onmouseleave = () => r.style.background = o.selected ? '#14365d' : '';
        r.onclick = () => { sel.value = o.value; sel.dispatchEvent(new Event('change')); list.style.display = 'none'; sync() }; list.appendChild(r);
      });
    };
    cur.onclick = () => { if (!built) build(); list.style.display = list.style.display === 'none' ? 'block' : 'none'; const s = [...list.children].find((r, i) => sel.options[i] && sel.options[i].selected); if (s && list.style.display === 'block') list.scrollTop = s.offsetTop - 60 };
    box.appendChild(cur); box.appendChild(list); sel.parentNode.insertBefore(box, sel);
    const vis = () => { box.style.display = sel.style.display === 'none' ? 'none' : 'block' };
    new MutationObserver(vis).observe(sel, { attributes: true, attributeFilter: ['style'] });
    sel.style.cssText += ';position:absolute;visibility:hidden;width:0;height:0'; vis(); sync();
  }
  let busy = false, tm = 0;
  function run(root) { if (busy) return; busy = true; try { index(); SELS.forEach(id => { const s = document.getElementById(id); if (s) enhance(s) }); textWalk(root); document.querySelectorAll('canvas.twIcon:not([data-done])').forEach(paint) } finally { busy = false } }
  const seen = new WeakSet();
  setInterval(() => ['acOv', 'twTR', 'ol'].forEach(id => { const r = document.getElementById(id); if (r && !seen.has(r)) { seen.add(r); new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(() => run(r), 30) }).observe(r, { childList: true, subtree: true }) } }), 800);
})();
