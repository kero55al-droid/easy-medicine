/* Easy Medicine — engine */
(function () {
  "use strict";

  var D = window.EM || { branches: [], videos: [] };
  var view = document.getElementById("view");
  var branchName = {};
  D.branches.forEach(function (b) { branchName[b.id] = b.name; });

  var SPEEDS = [1, 1.25, 1.5, 1.7, 2];
  var LS_SPEED = "em.speed", LS_VOL = "em.vol";
  var speed = readNum(LS_SPEED, 1);
  var vol = readNum(LS_VOL, 100);            /* percent, 0 to 200 */

  function readNum(k, d) {
    try { var v = parseFloat(localStorage.getItem(k)); return isFinite(v) ? v : d; } catch (e) { return d; }
  }
  function saveNum(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function videoById(id) {
    for (var i = 0; i < D.videos.length; i++) if (D.videos[i].id === id) return D.videos[i];
    return null;
  }

  /* the branches that actually hold videos, in the order the data lists them,
     with any video whose branch is not declared collected under "Videos" */
  function groups() {
    var out = [];
    D.branches.forEach(function (b) {
      var list = D.videos.filter(function (v) { return v.b === b.id; });
      out.push({ id: b.id, name: b.name, videos: list });
    });
    var known = {};
    D.branches.forEach(function (b) { known[b.id] = 1; });
    var orphans = D.videos.filter(function (v) { return !known[v.b]; });
    if (orphans.length) out.push({ id: "_", name: "Videos", videos: orphans });
    return out;
  }

  function groupById(id) {
    var g = groups();
    for (var i = 0; i < g.length; i++) if (g[i].id === id) return g[i];
    return null;
  }

  function neighbour(current, step) {
    var g = groupById(current.b) || groups()[0];
    if (!g || !g.videos.length) return null;
    var i = -1;
    g.videos.forEach(function (v, k) { if (v.id === current.id) i = k; });
    if (i < 0) return null;
    return g.videos[(i + step + g.videos.length) % g.videos.length];
  }

  /* ---------- audio: element volume plus a boost above 100% ---------- */
  var actx = null, gain = null, limiter = null, analyser = null, buf = null;

  function audioGraph(video) {
    if (actx) { try { actx.resume(); } catch (e) {} return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      actx = new AC();
      var src = actx.createMediaElementSource(video);
      gain = actx.createGain();
      limiter = actx.createDynamicsCompressor();
      limiter.threshold.value = -1;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.1;
      analyser = actx.createAnalyser();
      analyser.fftSize = 2048;
      buf = new Float32Array(analyser.fftSize);
      src.connect(gain);
      gain.connect(limiter);
      limiter.connect(analyser);
      analyser.connect(actx.destination);
      if (actx.state === "suspended") actx.resume();
    } catch (e) { actx = null; }
  }

  function applyVolume() {
    var v = document.getElementById("vid");
    var g = Math.max(0, Math.min(200, vol)) / 100;
    if (v) v.volume = 1;
    if (gain) gain.gain.value = g;
    var out = document.getElementById("volout");
    if (out) out.textContent = Math.round(vol) + "%";
    var tag = document.getElementById("voltag");
    if (tag) tag.style.display = vol > 100 ? "inline-block" : "none";
    var sl = document.getElementById("vol");
    if (sl && Math.round(parseFloat(sl.value)) !== Math.round(vol)) sl.value = String(vol);
  }

  window.__emLevel = function () {
    if (!analyser) return null;
    analyser.getFloatTimeDomainData(buf);
    var sum = 0;
    for (var i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.sqrt(sum / buf.length);
  };

  /* ---------- home: branches only ---------- */
  function screenHome() {
    document.title = "Easy Medicine";
    var g = groups();
    if (!g.length) {
      view.innerHTML = '<p class="empty">لا توجد فيديوهات بعد.</p>';
      return;
    }
    var h = '<div class="rows" style="margin-top:6px">';
    g.forEach(function (b) {
      h += '<button class="row" data-branch="' + esc(b.id) + '">'
        + '<span class="chev" aria-hidden="true" dir="ltr">&#8592;</span>'
        + '<span class="txt"><span class="title">' + esc(b.name) + "</span>"
        + '<span class="meta" dir="ltr">' + b.videos.length + (b.videos.length === 1 ? " video" : " videos") + "</span></span>"
        + "</button>";
    });
    h += "</div>";
    view.innerHTML = h;
  }

  /* ---------- branch: its videos ---------- */
  function screenBranch(g) {
    document.title = g.name + " — Easy Medicine";
    var h = '<div class="player">'
      + '<button class="back" id="backbtn">رجوع</button>'
      + '<div class="bhead">' + esc(g.name) + "</div>";
    if (!g.videos.length) {
      h += '<p class="empty">لا توجد فيديوهات في هذا القسم بعد.</p>';
    } else {
      h += '<div class="rows">';
      g.videos.forEach(function (v) {
        h += '<button class="row" data-id="' + esc(v.id) + '">'
          + '<span class="play" aria-hidden="true"></span>'
          + '<span class="txt"><span class="title">' + esc(v.title) + "</span>"
          + '<span class="meta">' + esc(v.dur || "") + "</span></span>"
          + "</button>";
      });
      h += "</div>";
    }
    h += "</div>";
    view.innerHTML = h;
    document.getElementById("backbtn").addEventListener("click", leaveTo);
  }

  /* ---------- player ---------- */
  function screenPlayer(v) {
    document.title = v.title + " — Easy Medicine";
    var speedChips = SPEEDS.map(function (s) {
      return '<button class="chip' + (Math.abs(s - speed) < 0.001 ? " on" : "") + '" data-speed="' + s + '" dir="ltr">'
        + (s === 1 ? "1×" : String(s) + "×") + "</button>";
    }).join("");

    var h = '<div class="player" id="player">'
      + '<button class="back" id="backbtn">رجوع</button>'
      + '<div class="ptitle">' + esc(v.title) + "</div>"
      + '<p class="pmeta">' + esc(branchName[v.b] || "") + (v.dur ? " · " + esc(v.dur) : "") + "</p>"
      + '<div class="frame"><video id="vid" controls playsinline preload="metadata">'
      + '<source src="' + esc(v.src) + '" type="video/mp4">'
      + "المتصفح لا يدعم تشغيل الفيديو.</video></div>"
      + '<div class="ctrls">'
      + '<div class="ctrlrow"><span class="clabel">السرعة <b class="cval" id="speedout" dir="ltr">' + fmtSpeed(speed) + "</b></span>"
      + '<div class="chips" dir="ltr">' + speedChips + "</div></div>"
      + '<div class="ctrlrow"><span class="clabel">الصوت</span>'
      + '<input type="range" id="vol" min="0" max="200" step="5" value="' + Math.round(vol) + '" aria-label="مستوى الصوت">'
      + '<span class="cval" id="volout" dir="ltr">' + Math.round(vol) + "%</span></div>"
      + '<div class="volnote"><span class="tag" id="voltag"' + (vol > 100 ? "" : ' style="display:none"') + ">أعلى من الطبيعي</span>"
      + '<span class="volhint">حتى 200% للفيديوهات الهادية</span></div>'
      + "</div>"
      + '<p class="hint">يحتاج الفيديو اتصالاً بالإنترنت أثناء المشاهدة · اسحب يميناً أو يساراً للفيديو التالي</p>'
      + "</div>";
    view.innerHTML = h;

    var vid = document.getElementById("vid");
    vid.playbackRate = speed;
    document.getElementById("backbtn").addEventListener("click", leaveTo);
    vid.addEventListener("play", function () { audioGraph(vid); applyVolume(); });
    document.getElementById("vol").addEventListener("input", function (e) {
      vol = parseFloat(e.target.value);
      saveNum(LS_VOL, vol);
      if (!actx) audioGraph(vid);
      applyVolume();
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-speed]"), function (b) {
      b.addEventListener("click", function () {
        speed = parseFloat(b.getAttribute("data-speed"));
        saveNum(LS_SPEED, speed);
        vid.playbackRate = speed;
        Array.prototype.forEach.call(document.querySelectorAll("[data-speed]"), function (x) {
          x.classList.toggle("on", Math.abs(parseFloat(x.getAttribute("data-speed")) - speed) < 0.001);
        });
        document.getElementById("speedout").textContent = fmtSpeed(speed);
      });
    });
    applyVolume();
    bindGestures(document.getElementById("player"), vid, v);
  }

  function fmtSpeed(s) { return (s === 1 ? "1" : String(s)) + "×"; }

  /* back: the phone's back button if we came through the app, else the parent screen */
  function leaveTo() {
    if (history.length > 1) { history.back(); return; }
    var r = currentRoute();
    if (r.n === "player") go("#/b/" + encodeURIComponent(r.video.b));
    else go("#/");
  }

  /* ---------- gestures ---------- */
  function bindGestures(root, vid, current) {
    var EDGE = 26;
    var SWIPE = 70;
    var start = null, lastTap = 0;

    function inControlBar(y) {
      var r = vid.getBoundingClientRect();
      return y > r.bottom - 56 && y > r.top;
    }

    function onStart(e) {
      if (e.touches.length !== 1) { start = null; return; }
      var t = e.touches[0];
      start = {
        x: t.clientX, y: t.clientY, t: Date.now(),
        edge: (t.clientX <= EDGE || t.clientX >= window.innerWidth - EDGE),
        onVideo: !!(e.target && e.target.closest && e.target.closest("video")),
        bar: inControlBar(t.clientY)
      };
    }

    function onMove(e) {
      if (!start || e.touches.length !== 1) return;
      var t = e.touches[0];
      var dx = t.clientX - start.x, dy = t.clientY - start.y;
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (start.edge || !start.bar) {
          if (e.cancelable) e.preventDefault();
        }
      }
    }

    function onEnd(e) {
      if (!start) return;
      var t = e.changedTouches && e.changedTouches[0];
      var dx = t ? t.clientX - start.x : 0;
      var dy = t ? t.clientY - start.y : 0;
      var dt = Date.now() - start.t;
      var s = start;
      start = null;

      if (s.onVideo && Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 300) {
        var now = Date.now();
        if (now - lastTap < 320) {
          lastTap = 0;
          if (vid.paused) vid.play().catch(function () {}); else vid.pause();
          return;
        }
        lastTap = now;
        return;
      }
      lastTap = 0;

      if (Math.abs(dy) > Math.abs(dx) * 1.4) return;
      if (Math.abs(dx) < SWIPE) return;
      if (s.edge) { leaveTo(); return; }
      if (s.bar) return;

      var next = neighbour(current, dx < 0 ? 1 : -1);
      if (next) showVideo(next.id);
    }

    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: false });
    root.addEventListener("touchend", onEnd, { passive: true });
  }

  /* change video without stacking history, so back still returns to the branch */
  function showVideo(id) {
    var target = "#/v/" + encodeURIComponent(id);
    if (history.replaceState) { history.replaceState(null, "", target); render(); }
    else { location.hash = target; }
  }

  /* ---------- routing ---------- */
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function currentRoute() {
    var h = location.hash || "";
    var mv = /^#\/v\/(.+)$/.exec(h);
    if (mv) {
      var v = videoById(decodeURIComponent(mv[1]));
      if (v) return { n: "player", video: v };
    }
    var mb = /^#\/b\/(.+)$/.exec(h);
    if (mb) {
      var g = groupById(decodeURIComponent(mb[1]));
      if (g) return { n: "branch", group: g };
    }
    return { n: "home" };
  }

  function render() {
    var r = currentRoute();
    if (r.n === "player") screenPlayer(r.video);
    else if (r.n === "branch") screenBranch(r.group);
    else screenHome();
    window.scrollTo(0, 0);
  }

  view.addEventListener("click", function (e) {
    var br = e.target.closest("[data-branch]");
    if (br) { go("#/b/" + encodeURIComponent(br.getAttribute("data-branch"))); return; }
    var vd = e.target.closest("[data-id]");
    if (vd) { go("#/v/" + encodeURIComponent(vd.getAttribute("data-id"))); }
  });

  window.addEventListener("hashchange", render);
  render();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
