/* Easy Medicine — engine */
(function () {
  "use strict";

  var D = window.EM || { branches: [], videos: [] };
  var view = document.getElementById("view");
  var branchName = {};
  D.branches.forEach(function (b) { branchName[b.id] = b.name; });

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function videoById(id) {
    for (var i = 0; i < D.videos.length; i++) if (D.videos[i].id === id) return D.videos[i];
    return null;
  }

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
    /* any video whose branch has no entry still shows, so nothing is lost */
    var known = {};
    D.branches.forEach(function (b) { known[b.id] = 1; });
    var orphans = D.videos.filter(function (v) { return !known[v.b]; });
    if (orphans.length) {
      h += '<div class="branch">فيديوهات</div><div class="rows">';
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
    var h = '<div class="player">'
      + '<button class="back" id="backbtn">رجوع</button>'
      + '<div class="ptitle">' + esc(v.title) + "</div>"
      + '<p class="pmeta">' + esc(branchName[v.b] || "") + (v.dur ? " · " + esc(v.dur) : "") + "</p>"
      + '<div class="frame"><video id="vid" controls playsinline preload="metadata" poster="">'
      + '<source src="' + esc(v.src) + '" type="video/mp4">'
      + "المتصفح لا يدعم تشغيل الفيديو.</video></div>"
      + '<p class="hint">يحتاج الفيديو اتصالاً بالإنترنت أثناء المشاهدة.</p>'
      + "</div>";
    view.innerHTML = h;
    document.getElementById("backbtn").addEventListener("click", function () {
      if (history.length > 1) history.back(); else go("#/");
    });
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
