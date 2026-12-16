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

  /* videos in the order they appear on the home screen: by branch, then orphans */
  var order = [];
  D.branches.forEach(function (b) {
    D.videos.forEach(function (v) { if (v.b === b.id) order.push(v.id); });
  });
  D.videos.forEach(function (v) { if (order.indexOf(v.id) < 0) order.push(v.id); });

  var cameFromList = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function videoById(id) {
    for (var i = 0; i < D.videos.length; i++) if (D.videos[i].id === id) return D.videos[i];
    return null;
  }

  function neighbour(id, step) {
    var i = order.indexOf(id);
    if (i < 0 || !order.length) return null;
    return videoById(order[(i + step + order.length) % order.length]);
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
      limiter = actx.createDynamicsCompressor();   /* keeps the boost from clipping */
      limiter.threshold.value = -1;      /* only the peaks are caught */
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
    if (v) {
      /* the element stays at full volume; the gain node does the work */
      v.volume = 1;
    }
    if (gain) gain.gain.value = g;
    var out = document.getElementById("volout");
    if (out) out.textContent = Math.round(vol) + "%";
    var tag = document.getElementById("voltag");
    if (tag) tag.style.display = vol > 100 ? "inline-block" : "none";
    var sl = document.getElementById("vol");
    if (sl && Math.round(parseFloat(sl.value)) !== Math.round(vol)) sl.value = String(vol);
  }

  /* measured output level, for checking the boost is real */
  window.__emLevel = function () {
    if (!analyser) return null;
    analyser.getFloatTimeDomainData(buf);
    var sum = 0;
    for (var i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.sqrt(sum / buf.length);
  };

  /* ---------- home ---------- */
  function screenHome() {
    document.title = "Easy Medicine";
    if (!D.videos.length) {
      view.innerHTML = '<p class="empty">لا توجد فيديوهات بعد.</p>';
      return;
    }
    var h = "";
    D.branches.forEach(function (b) {
      var list = D.videos.filter(function (v) { return v.b === b.id; });
      if (!list.length) return;
      h += '<div class="branch">' + esc(b.name) + "</div><div class=\"rows\">";
      list.forEach(function (v) {
        h += '<button class="row" data-id="' + esc(v.id) + '">'
          + '<span class="play" aria-hidden="true"></span>'
          + '<span class="txt"><span class="title">' + esc(v.title) + "</span>"
          + '<span class="meta">' + esc(v.dur || "") + "</span></span>"
          + "</button>";
      });
      h += "</div>";
    });
    var known = {};
    D.branches.forEach(function (b) { known[b.id] = 1; });
    var orphans = D.videos.filter(function (v) { return !known[v.b]; });
    if (orphans.length) {
      h += '<div class="branch">Videos</div><div class="rows">';
      orphans.forEach(function (v) {
        h += '<button class="row" data-id="' + esc(v.id) + '">'
          + '<span class="play" aria-hidden="true"></span>'
          + '<span class="txt"><span class="title">' + esc(v.title) + "</span>"
          + '<span class="meta">' + esc(v.dur || "") + "</span></span></button>";
      });
      h += "</div>";
    }
    view.innerHTML = h;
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
    document.getElementById("backbtn").addEventListener("click", leavePlayer);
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

  function leavePlayer() {
    if (cameFromList && history.length > 1) history.back();
    else { cameFromList = false; go("#/"); }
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
      if (s.edge) { leavePlayer(); return; }
      if (s.bar) return;

      var next = neighbour(current.id, dx < 0 ? 1 : -1);
      if (next) showVideo(next.id);
    }

    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: false });
    root.addEventListener("touchend", onEnd, { passive: true });
  }

  /* change video without stacking history entries, so back still goes to the list */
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

  function render() {
    var m = /^#\/v\/(.+)$/.exec(location.hash || "");
    if (m) {
      var v = videoById(decodeURIComponent(m[1]));
      if (v) { screenPlayer(v); window.scrollTo(0, 0); return; }
    }
    screenHome();
    window.scrollTo(0, 0);
  }

  view.addEventListener("click", function (e) {
    var el = e.target.closest("[data-id]");
    if (!el) return;
    cameFromList = true;
    go("#/v/" + encodeURIComponent(el.getAttribute("data-id")));
  });

  window.addEventListener("hashchange", render);
  render();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
