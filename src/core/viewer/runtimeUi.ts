/** Bagian DOM runtime viewer (dibenamkan ke HTML). Tanpa backtick dan tanpa ${ di dalam teks. */
export const VIEWER_CSS = String.raw`
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#111827;color:#e5e7eb;font:14px system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
#app{display:flex;flex-direction:column;height:100%}
header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;padding:8px 12px;background:#1f2937;border-bottom:1px solid #374151}
header h1{font-size:15px;margin:0;font-weight:600}
header .info{font-size:13px;color:#9ca3af}
#main{flex:1;display:flex;min-height:0}
#stage{flex:1;position:relative;min-width:0}
canvas{width:100%;height:100%;display:block}
aside{width:230px;overflow:auto;border-left:1px solid #374151;background:#1f2937;padding:8px;font-size:13px}
aside h2{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#9ca3af;margin:10px 0 4px}
aside button.set{display:block;width:100%;text-align:left;margin:2px 0;padding:5px 8px;border:0;border-radius:5px;background:#111827;color:#e5e7eb;cursor:pointer}
aside button.set.on{background:#2563eb}
#bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:8px 12px;background:#1f2937;border-top:1px solid #374151}
#bar input[type=range]{flex:1;min-width:160px}
button,select,input[type=search]{font:inherit;color:#e5e7eb;background:#374151;border:0;border-radius:6px;padding:6px 10px}
button{cursor:pointer}button:hover{background:#4b5563}
#play{background:#2563eb;min-width:72px}
#notes{padding:6px 12px;font-size:13px;color:#d1d5db;background:#1f2937;border-top:1px solid #374151;display:none}
#sel{font-size:13px;line-height:1.5}
label.chk{display:flex;gap:4px;align-items:center;font-size:13px}
@media (max-width:700px){aside{display:none}}
`;

export const VIEWER_UI_JS = String.raw`
(function () {
  var D = JSON.parse(document.getElementById('dd-data').textContent);
  var S = ddSorted(D), T = ddTempo(D), END = ddEnd(S), ENDSEC = T.countToSeconds(END);
  var cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  var playBtn = document.getElementById('play'), seek = document.getElementById('seek'), speedSel = document.getElementById('speed');
  var info = document.getElementById('info'), notes = document.getElementById('notes'), setList = document.getElementById('sets');
  var search = document.getElementById('search'), labelsChk = document.getElementById('labels'), loopChk = document.getElementById('loop'), sel = document.getElementById('sel');
  var audio = D.audio ? new Audio(D.audio.src) : null;
  var state = { playing: false, sec: 0, wall: 0, speed: 1, selected: null };
  var view = { k: 1, ox: 0, oy: 0, r: 6 };
  var byId = {}, i;
  for (i = 0; i < D.performers.length; i++) byId[D.performers[i].id] = D.performers[i];
  var groups = {};
  for (i = 0; i < D.groups.length; i++) groups[D.groups[i].id] = D.groups[i];

  function resize() {
    var r = cv.parentNode.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(10, Math.floor(r.width * dpr)); cv.height = Math.max(10, Math.floor(r.height * dpr));
    var pad = 16 * dpr, k = Math.min((cv.width - 2 * pad) / D.bg.w, (cv.height - 2 * pad) / D.bg.h);
    view.k = k; view.ox = (cv.width - D.bg.w * k) / 2; view.oy = (cv.height - D.bg.h * k) / 2;
    view.r = Math.max(4 * dpr, Math.min(9 * dpr, D.bg.scale * k * 0.55));
    draw();
  }
  function px(p) { return [view.ox + p[0] * D.bg.scale * view.k, view.oy + (D.field.h - p[1]) * D.bg.scale * view.k]; }
  function drawItem(it) {
    var k = view.k, ox = view.ox, oy = view.oy;
    ctx.globalAlpha = it.opacity == null ? 1 : it.opacity;
    if (it.kind === 'rect') {
      if (it.fill) { ctx.fillStyle = it.fill; ctx.fillRect(ox + it.x * k, oy + it.y * k, it.w * k, it.h * k); }
      if (it.stroke) { ctx.strokeStyle = it.stroke; ctx.lineWidth = Math.max(1, (it.strokeWidth || 1) * k); ctx.strokeRect(ox + it.x * k, oy + it.y * k, it.w * k, it.h * k); }
    } else if (it.kind === 'line') {
      ctx.strokeStyle = it.color; ctx.lineWidth = Math.max(0.5, it.width * k); ctx.setLineDash(it.dash ? it.dash.map(function (d) { return d * k; }) : []);
      ctx.beginPath(); ctx.moveTo(ox + it.x1 * k, oy + it.y1 * k); ctx.lineTo(ox + it.x2 * k, oy + it.y2 * k); ctx.stroke(); ctx.setLineDash([]);
    } else if (it.kind === 'text') {
      ctx.fillStyle = it.color; ctx.textAlign = it.align || 'left'; ctx.font = (it.bold ? 'bold ' : '') + Math.max(7, it.size * k * 1.1) + 'px system-ui,sans-serif';
      ctx.fillText(it.text, ox + it.x * k, oy + it.y * k);
    } else if (it.kind === 'circle') {
      ctx.beginPath(); ctx.arc(ox + it.cx * k, oy + it.cy * k, it.r * k, 0, 6.2832);
      if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(); }
      if (it.stroke) { ctx.strokeStyle = it.stroke; ctx.lineWidth = Math.max(1, (it.strokeWidth || 1) * k); ctx.stroke(); }
    } else if (it.kind === 'polygon') {
      ctx.beginPath();
      for (var j = 0; j < it.points.length; j++) { var q = it.points[j]; if (j) ctx.lineTo(ox + q.x * k, oy + q.y * k); else ctx.moveTo(ox + q.x * k, oy + q.y * k); }
      ctx.closePath();
      if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(); }
      if (it.stroke) { ctx.strokeStyle = it.stroke; ctx.lineWidth = Math.max(1, (it.strokeWidth || 1) * k); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  function matches(p, q) { return (p.label + ' ' + (p.name || '') + ' ' + (p.instrument || '')).toLowerCase().indexOf(q) >= 0; }
  function draw() {
    var count = Math.min(END, Math.max(0, T.secondsToCount(state.sec)));
    ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (var a = 0; a < D.bg.items.length; a++) drawItem(D.bg.items[a]);
    var pl = ddPropsAt(S, count), id;
    for (var b = 0; b < D.props.length; b++) {
      var pr = D.props[b], at = pl[pr.id];
      if (!at) continue;
      var c = px(at), col = pr.color;
      ctx.globalAlpha = 0.45; ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      if (pr.shape === 'circle') { ctx.beginPath(); ctx.arc(c[0], c[1], pr.width / 2 * D.bg.scale * view.k, 0, 6.2832); ctx.fill(); ctx.stroke(); }
      else {
        var w = pr.width, h = pr.shape === 'rect' ? pr.height : pr.width, rad = at[2] * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
        var cr = [[-w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2]];
        ctx.beginPath();
        for (var e = 0; e < 4; e++) { var q = px([at[0] + cr[e][0] * cs - cr[e][1] * sn, at[1] + cr[e][0] * sn + cr[e][1] * cs]); if (e) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.font = 'bold ' + Math.max(9, view.r * 1.1) + 'px system-ui,sans-serif'; ctx.fillText(pr.label, c[0], c[1] + 4);
    }
    var pos = ddPositionsAt(S, count), q = (search.value || '').trim().toLowerCase(), showLabels = labelsChk.checked;
    for (id in pos) {
      var p = byId[id]; if (!p) continue;
      var xy = px(pos[id]), dim = q && !matches(p, q);
      ctx.globalAlpha = dim ? 0.18 : 1;
      ctx.beginPath();
      var ol = p.shape && p.shape !== 'circle' ? ddOutline(p.shape, view.r) : [];
      if (ol.length) { for (var oi = 0; oi < ol.length; oi++) { if (oi) ctx.lineTo(xy[0] + ol[oi][0], xy[1] + ol[oi][1]); else ctx.moveTo(xy[0] + ol[oi][0], xy[1] + ol[oi][1]); } ctx.closePath(); }
      else ctx.arc(xy[0], xy[1], view.r, 0, 6.2832);
      ctx.fillStyle = p.color; ctx.fill();
      ctx.lineWidth = state.selected === id ? 3 : 1; ctx.strokeStyle = state.selected === id ? '#111827' : 'rgba(0,0,0,.6)'; ctx.stroke();
      if (state.selected === id || (q && !dim)) { ctx.beginPath(); ctx.arc(xy[0], xy[1], view.r + 4, 0, 6.2832); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.stroke(); }
      if (showLabels) { ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold ' + Math.max(7, view.r * 0.95) + 'px system-ui,sans-serif'; ctx.fillText(p.label, xy[0], xy[1] + view.r * 0.33); }
    }
    ctx.globalAlpha = 1;
    updateInfo(count, pos);
  }
  var lastSet = -1;
  function updateInfo(count, pos) {
    var idx = 0, n;
    for (n = 0; n < S.length; n++) if (S[n].start <= count + 1e-9) idx = n;
    var bb = T.barBeat(count), disp = Math.min(Math.max(1, Math.floor(ddSnap(count)) + 1), Math.max(1, END));
    info.textContent = (S[idx] ? S[idx].name : '') + '  |  Count ' + disp + ' / ' + END + '  |  Birama ' + bb.bar + ', ketukan ' + bb.beat + '  |  ' + (Math.round(state.sec * 10) / 10) + ' s';
    if (idx !== lastSet) {
      lastSet = idx;
      var btns = setList.children;
      for (n = 0; n < btns.length; n++) btns[n].className = 'set' + (n === idx ? ' on' : '');
      var nt = S[idx] && S[idx].notes; notes.style.display = nt ? 'block' : 'none'; notes.textContent = nt ? 'Catatan: ' + nt : '';
    }
    if (state.selected && byId[state.selected]) {
      var p = byId[state.selected], g = p.group && groups[p.group], ps = pos[state.selected];
      sel.textContent = p.label + (p.name ? ' - ' + p.name : '') + (p.instrument ? ' (' + p.instrument + ')' : '') + (g ? ' | ' + g.name : '') + (ps ? ' | x ' + ps[0].toFixed(1) + ' yd, y ' + ps[1].toFixed(1) + ' yd' : '');
    } else sel.textContent = 'Klik performer untuk detail.';
    seek.value = String(Math.round(state.sec * 1000));
  }
  function setPlaying(on) {
    if (on && state.sec >= ENDSEC - 0.01) state.sec = 0;
    state.playing = on; state.wall = performance.now(); playBtn.textContent = on ? 'Jeda' : 'Putar';
    if (audio) { if (on) syncAudio(true); else audio.pause(); }
  }
  function syncAudio(force) {
    if (!audio) return;
    var want = state.sec + D.audio.offset, audible = state.speed >= 0.5 && state.speed <= 1.5;
    audio.playbackRate = Math.min(4, Math.max(0.25, state.speed)); audio.muted = !audible;
    if (want < 0 || want >= (audio.duration || 1e9)) { if (!audio.paused) audio.pause(); return; }
    if (force || Math.abs(audio.currentTime - want) > 0.15) audio.currentTime = want;
    if (state.playing && audio.paused) audio.play().catch(function () {});
  }
  function frame(now) {
    if (state.playing) {
      state.sec += (now - state.wall) / 1000 * state.speed; state.wall = now;
      if (state.sec >= ENDSEC) { if (loopChk.checked) { state.sec = 0; syncAudio(true); } else { state.sec = ENDSEC; setPlaying(false); } }
      syncAudio(false);
    }
    draw(); requestAnimationFrame(frame);
  }
  function seekTo(sec) { state.sec = Math.min(ENDSEC, Math.max(0, sec)); state.wall = performance.now(); if (audio) syncAudio(true); }
  playBtn.onclick = function () { setPlaying(!state.playing); };
  seek.max = String(Math.round(ENDSEC * 1000)); seek.oninput = function () { seekTo(Number(seek.value) / 1000); };
  speedSel.onchange = function () { state.speed = Number(speedSel.value); syncAudio(true); };
  document.getElementById('prev').onclick = function () { var c = Math.floor(T.secondsToCount(state.sec) + 1e-6); seekTo(T.countToSeconds(c - 1)); };
  document.getElementById('next').onclick = function () { var c = Math.floor(T.secondsToCount(state.sec) + 1e-6); seekTo(T.countToSeconds(c + 1)); };
  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'search') return;
    if (e.code === 'Space') { e.preventDefault(); setPlaying(!state.playing); }
    if (e.code === 'ArrowLeft') document.getElementById('prev').click();
    if (e.code === 'ArrowRight') document.getElementById('next').click();
  });
  cv.addEventListener('click', function (e) {
    var r = cv.getBoundingClientRect(), dpr = cv.width / r.width, x = (e.clientX - r.left) * dpr, y = (e.clientY - r.top) * dpr;
    var pos = ddPositionsAt(S, Math.min(END, Math.max(0, T.secondsToCount(state.sec)))), best = null, bd = (view.r + 6 * dpr) * (view.r + 6 * dpr), id;
    for (id in pos) { var xy = px(pos[id]), d = (xy[0] - x) * (xy[0] - x) + (xy[1] - y) * (xy[1] - y); if (d <= bd) { bd = d; best = id; } }
    state.selected = best;
  });
  for (i = 0; i < S.length; i++) (function (k) {
    var b = document.createElement('button'); b.className = 'set'; b.textContent = S[k].name; b.onclick = function () { seekTo(T.countToSeconds(S[k].start)); };
    setList.appendChild(b);
  })(i);
  window.addEventListener('resize', resize);
  resize(); requestAnimationFrame(frame);
})();
`;
