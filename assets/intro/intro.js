/* =========================================================
   FEI · HEL — cinematic 3×3 grid intro overlay + ambient BGM
   - Overlay only: never touches the page content or SEO markup.
   - sessionStorage "fei-intro-seen" keeps a visit from being
     blocked twice; the dock's INTRO button replays it on demand.
   ========================================================= */

(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var overlay = doc.getElementById("intro");
  if (!overlay) return;

  var grid = doc.getElementById("introGrid");
  var btnSound = doc.getElementById("introSound");
  var btnEnter = doc.getElementById("introEnter");
  var dock = doc.getElementById("siteFx");
  var btnToggle = doc.getElementById("soundToggle");
  var btnReplay = doc.getElementById("introReplay");
  var audio = doc.getElementById("introAudio");

  var PHOTOS = [
    "assets/intro/photos/01-trang-an.webp",
    "assets/intro/photos/02-cape-coastline.webp",
    "assets/intro/photos/03-suncheonbay-reed-sunset.webp",
    "assets/intro/photos/04-boulders-shore.webp",
    "assets/intro/photos/05-suncheonbay-reed-autumn-mountain.webp",
    "assets/intro/photos/06-peak-city.webp",
    "assets/intro/photos/07-suncheonbay-sunset-channel.webp",
    "assets/intro/photos/08-table-mountain-atlantic-view.webp"
  ];

  var SEEN_KEY = "fei-intro-seen";
  var SLIDE_MS = 3000;
  var VOLUME = 0.82;
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var tiles = [];
  var slideIndex = 0;
  var timer = null;
  var leaving = false;
  var soundOn = false;
  var fadeRaf = null;

  /* ---------- storage helpers ---------- */

  function seen() {
    try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch (e) { return false; }
  }
  function markSeen() {
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch (e) {}
  }

  /* ---------- build 3×3 grid ---------- */

  function buildGrid() {
    if (!grid) return;
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        var tile = doc.createElement("div");
        tile.className = "intro-tile";
        tile.style.setProperty("--bx", c * 50 + "%");
        tile.style.setProperty("--by", r * 50 + "%");
        var dir = c % 2 === 0 ? 1 : -1;

        var layers = [];
        for (var k = 0; k < 2; k++) {
          var layer = doc.createElement("div");
          layer.className = "intro-layer";
          var pic = doc.createElement("span");
          pic.className = "intro-pic";
          layer.appendChild(pic);
          tile.appendChild(layer);
          layers.push(layer);
        }
        grid.appendChild(tile);
        tiles.push({ el: tile, layers: layers, front: 0, dir: dir, delay: c * 70 + r * 48 });
      }
    }
  }

  function setPhoto(layer, src) {
    layer.firstChild.style.backgroundImage = 'url("' + src + '")';
  }

  function preload() {
    for (var i = 0; i < PHOTOS.length; i++) {
      var im = new Image();
      im.src = PHOTOS[i];
    }
  }

  /* ---------- paint first frame, then stagger reveal ---------- */

  function paintFirst() {
    slideIndex = 0;
    tiles.forEach(function (t) {
      var front = t.layers[t.front];
      var back = t.layers[1 - t.front];
      back.style.transition = "none";
      back.style.transitionDelay = "0ms";
      back.style.zIndex = "1";
      back.style.opacity = "0";
      back.style.transform = "none";
      front.firstChild.style.animation = "none";
      setPhoto(front, PHOTOS[slideIndex]);
      front.style.transition = "none";
      front.style.transitionDelay = "0ms";
      front.style.zIndex = "5";
      if (reduceMotion) {
        front.style.opacity = "1";
        front.style.transform = "none";
      } else {
        front.style.opacity = "0";
        front.style.transform = "translate3d(0," + t.dir * 16 + "%,0) scale(1.06)";
      }
    });
  }

  function reveal() {
    if (reduceMotion) return;
    void grid.offsetWidth;
    tiles.forEach(function (t) {
      var front = t.layers[t.front];
      front.style.transition = "transform 1.35s cubic-bezier(0.16, 0.84, 0.24, 1), opacity 1s ease";
      front.style.transitionDelay = t.delay + "ms";
      front.style.opacity = "1";
      front.style.transform = "translate3d(0,0,0) scale(1)";
      var pic = front.firstChild;
      pic.style.animation = "none";
      void pic.offsetWidth;
      pic.style.animation = "introKen 8s linear forwards";
    });
    window.setTimeout(function () {
      tiles.forEach(function (t) {
        t.layers[t.front].style.transitionDelay = "0ms";
      });
    }, 2300);
  }

  /* ---------- slide to the next landscape (per-tile stagger) ---------- */

  function advance() {
    if (leaving || !isOpen()) return;
    slideIndex = (slideIndex + 1) % PHOTOS.length;
    var src = PHOTOS[slideIndex];
    var maxDelay = 0;

    tiles.forEach(function (t) {
      var cur = t.layers[t.front];
      var nxt = t.layers[1 - t.front];
      var pic = nxt.firstChild;

      nxt.style.transition = "none";
      nxt.style.transitionDelay = "0ms";
      pic.style.animation = "none";
      setPhoto(nxt, src);
      nxt.style.zIndex = "6";
      nxt.style.opacity = "0";
      nxt.style.transform = "translate3d(0," + t.dir * 26 + "%,0) scale(1.07)";
      void nxt.offsetWidth;

      nxt.style.transition = "transform 1.3s cubic-bezier(0.16, 0.84, 0.24, 1), opacity 0.9s ease";
      nxt.style.transitionDelay = t.delay + "ms";
      nxt.style.opacity = "1";
      nxt.style.transform = "translate3d(0,0,0) scale(1)";
      void pic.offsetWidth;
      pic.style.animation = "introKen 7.4s linear forwards";

      cur.style.transition = "transform 1.5s cubic-bezier(0.16, 0.84, 0.24, 1), opacity 1.1s ease";
      cur.style.transitionDelay = t.delay * 0.5 + "ms";
      cur.style.transform = "translate3d(0," + -t.dir * 8 + "%,0) scale(1.03)";
      cur.style.opacity = "0";

      if (t.delay > maxDelay) maxDelay = t.delay;
      t.front = 1 - t.front;
    });

    window.setTimeout(function () {
      tiles.forEach(function (t) {
        var back = t.layers[1 - t.front];
        back.style.transition = "none";
        back.style.transitionDelay = "0ms";
        back.style.zIndex = "1";
        back.style.opacity = "0";
        back.style.transform = "none";
        t.layers[t.front].style.transitionDelay = "0ms";
      });
    }, 2000 + maxDelay);
  }

  /* ---------- timer ---------- */

  function startTimer() {
    stopTimer();
    if (reduceMotion) return;
    timer = window.setInterval(advance, SLIDE_MS);
  }
  function stopTimer() {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  /* ---------- open / enter ---------- */

  function isOpen() {
    return overlay.classList.contains("is-open");
  }

  function setInert(on) {
    var kids = doc.body.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el === overlay || el.tagName === "SCRIPT" || el.tagName === "NOSCRIPT") continue;
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    }
  }

  function openIntro() {
    if (isOpen()) return;
    leaving = false;
    overlay.classList.remove("is-leaving");
    overlay.classList.add("is-open");
    root.classList.add("intro-lock");
    setInert(true);
    if (dock) {
      dock.classList.remove("is-ready");
    }
    paintFirst();
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(reveal);
    });
    startTimer();
    updateToggle();
    window.setTimeout(function () {
      if (btnSound) {
        try { btnSound.focus({ preventScroll: true }); } catch (e) { btnSound.focus(); }
      }
    }, 80);
  }

  function enter(withSound) {
    if (!isOpen() || leaving) return;
    leaving = true;
    stopTimer();
    markSeen();
    if (withSound) startSound();
    overlay.classList.add("is-leaving");

    window.setTimeout(function () {
      overlay.classList.remove("is-open", "is-leaving");
      root.classList.remove("intro-lock", "intro-armed");
      setInert(false);
      leaving = false;
      if (dock) {
        dock.classList.add("is-ready");
      }
      updateToggle();
      var main = doc.getElementById("main");
      if (main) {
        main.setAttribute("tabindex", "-1");
        try { main.focus({ preventScroll: true }); } catch (e) {}
      }
    }, reduceMotion ? 80 : 1220);
  }

  /* ---------- ambient sound ---------- */

  function fadeTo(target, ms, done) {
    if (!audio) return;
    if (fadeRaf) window.cancelAnimationFrame(fadeRaf);
    var start = audio.volume;
    var t0 = window.performance && performance.now ? performance.now() : Date.now();
    function step(now) {
      var p = Math.min(1, (now - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, start + (target - start) * p));
      if (p < 1) {
        fadeRaf = window.requestAnimationFrame(step);
      } else {
        fadeRaf = null;
        if (done) done();
      }
    }
    fadeRaf = window.requestAnimationFrame(step);
  }

  function startSound() {
    if (!audio) return;
    soundOn = true;
    if (audio.paused) {
      audio.volume = 0;
      var p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(function () {
          soundOn = false;
          updateToggle();
        });
      }
    }
    fadeTo(VOLUME, 2400);
    updateToggle();
  }

  function stopSound() {
    soundOn = false;
    if (audio && !audio.paused) {
      fadeTo(0, 480, function () {
        audio.pause();
        updateToggle();
      });
    }
    updateToggle();
  }

  function toggleSound() {
    if (soundOn) stopSound();
    else startSound();
  }

  function updateToggle() {
    if (!btnToggle) return;
    var playing = !!(soundOn && audio && !audio.paused);
    btnToggle.classList.toggle("is-on", playing);
    btnToggle.setAttribute("aria-pressed", playing ? "true" : "false");
    var label = btnToggle.querySelector(".fx-label");
    if (label) label.textContent = playing ? "SOUND ON" : "SOUND OFF";
  }

  /* ---------- wire up ---------- */

  buildGrid();
  preload();

  if (btnSound) btnSound.addEventListener("click", function () { enter(true); });
  if (btnEnter) btnEnter.addEventListener("click", function () { enter(false); });
  if (btnToggle) btnToggle.addEventListener("click", toggleSound);
  if (btnReplay) btnReplay.addEventListener("click", openIntro);

  doc.addEventListener("keydown", function (e) {
    if ((e.key === "Escape" || e.key === "Esc") && isOpen() && !leaving) {
      enter(false);
    }
  });

  if (audio) {
    audio.addEventListener("play", updateToggle);
    audio.addEventListener("pause", updateToggle);
  }

  doc.addEventListener("visibilitychange", function () {
    if (!isOpen() || leaving) return;
    if (doc.hidden) stopTimer();
    else startTimer();
  });

  var armed = root.classList.contains("intro-armed");
  if (armed) {
    openIntro();
  } else {
    // Already seen in this session (or deep link): show only the dock.
    if (dock) dock.classList.add("is-ready");
    updateToggle();
  }
})();
