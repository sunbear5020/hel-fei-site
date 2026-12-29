/* =========================================================
   FEI · HEL — cinematic 3×3 grid intro overlay + ambient BGM
   - Overlay only: never touches the page content or SEO markup.
   - Sound is on by default: the opening play() runs at once, and if
     the browser blocks it, the first gesture starts the music.
   - Eight real recordings (Kevin MacLeod, CC BY 3.0, incompetech.com,
     hosted on Wikimedia Commons; Jason Shaw, CC BY 4.0,
     audionautix.com): a random one
     opens the visit, `ended` rotates to the next, and the dock's
     track button switches at any time.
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
  var btnTrack = doc.getElementById("trackSwitch");
  var trackNumEl = doc.getElementById("trackNum");
  var trackNameEl = doc.getElementById("trackName");
  var audio = doc.getElementById("introAudio");

  // Real jazz recordings — Kevin MacLeod (incompetech.com), CC BY 3.0,
  // streamed from Wikimedia Commons (upload.wikimedia.org);
  // Big Swing Band by Jason Shaw (audionautix.com), CC BY 4.0.
  var TRACKS = [
    { num: "01", title: "Apero Hour", src: "https://upload.wikimedia.org/wikipedia/commons/9/94/Apero_Hour_%28ISRC_USUAN1700070%29.mp3" },
    { num: "02", title: "George Street Shuffle", src: "https://upload.wikimedia.org/wikipedia/commons/d/df/George_Street_Shuffle_%28ISRC_USUAN1300035%29.mp3" },
    { num: "03", title: "Bossa Antigua", src: "https://upload.wikimedia.org/wikipedia/commons/6/60/Bossa_Antigua_%28ISRC_USUAN1700069%29.mp3" },
    { num: "04", title: "Acid Jazz", src: "https://upload.wikimedia.org/wikipedia/commons/transcoded/2/26/Kevin_MacLeod_-_AcidJazz.ogg/Kevin_MacLeod_-_AcidJazz.ogg.mp3" },
    // Jazz hip-hop beats (boom-bap groove, 80 bpm).
    { num: "05", title: "Too Cool", src: "https://upload.wikimedia.org/wikipedia/commons/e/e9/Too_Cool_%28ISRC_USUAN1600068%29.mp3" },
    // Fast big-band bebop (210 bpm, trumpet/trombone/piano/drums).
    { num: "06", title: "Rollin at 5", src: "https://upload.wikimedia.org/wikipedia/commons/b/ba/Rollin_at_5_%28ISRC_USUAN1400029%29.mp3" },
    // Fast big-band swing (144 bpm, saxes/clarinet/trombone/trumpet).
    { num: "07", title: "Hot Swing", src: "https://upload.wikimedia.org/wikipedia/commons/f/f6/Hot_Swing_%28ISRC_USUAN1100202%29.mp3" },
    // Fast big-band swing — Jason Shaw (audionautix.com), CC BY 4.0.
    { num: "08", title: "Big Swing Band", src: "https://audionautix.com/Music/BigSwingBand.mp3" }
  ];
  // Random opening track; `ended` and the dock track button rotate through all eight.
  var trackIndex = Math.floor(Math.random() * TRACKS.length);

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
  var SLIDE_MS = 2000;
  var VOLUME = 0.82;
  // 2초 주기: 모든 타임아웃(정리·딜레이 초기화)이 다음 전환(2000ms)보다 먼저 끝나도록 맞춤.
  // '동작 줄이기' 설정과 무관하게 데스크톱 웹과 같은 타일 슬라이드·켄번즈 모션을 실행한다.

  var tiles = [];
  var slideIndex = 0;
  var timer = null;
  var leaving = false;
  var soundOn = false;
  var userMuted = false;
  var unlockBound = false;
  var fadeRaf = null;
  var UNLOCK_EVENTS = ["pointerdown", "touchstart", "keydown"];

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
      // Warm the decode cache where the engine supports it (iOS 11.3+);
      // failures are harmless — the background-image loads on demand anyway.
      if (im.decode) {
        try { im.decode().catch(function () {}); } catch (e) {}
      }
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
      front.style.opacity = "0";
      front.style.transform = "translate3d(0," + t.dir * 16 + "%,0) scale(1.06)";
    });
  }

  function reveal() {
    void grid.offsetWidth;
    tiles.forEach(function (t) {
      var front = t.layers[t.front];
      front.style.transition = "transform 0.95s cubic-bezier(0.16, 0.84, 0.24, 1), opacity 0.7s ease";
      front.style.transitionDelay = t.delay + "ms";
      front.style.opacity = "1";
      front.style.transform = "translate3d(0,0,0) scale(1)";
      var pic = front.firstChild;
      pic.style.animation = "none";
      void pic.offsetWidth;
      pic.style.animation = "introKen 5.2s linear forwards";
    });
    window.setTimeout(function () {
      tiles.forEach(function (t) {
        t.layers[t.front].style.transitionDelay = "0ms";
      });
    }, 1300);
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

      // Same per-tile slide + zoom as the desktop web, at any motion setting.
      nxt.style.transform = "translate3d(0," + t.dir * 26 + "%,0) scale(1.07)";
      void nxt.offsetWidth;

      nxt.style.transition = "transform 0.9s cubic-bezier(0.16, 0.84, 0.24, 1), opacity 0.65s ease";
      nxt.style.transitionDelay = t.delay + "ms";
      nxt.style.opacity = "1";
      nxt.style.transform = "translate3d(0,0,0) scale(1)";
      void pic.offsetWidth;
      pic.style.animation = "introKen 5s linear forwards";

      cur.style.transition = "transform 1s cubic-bezier(0.16, 0.84, 0.24, 1), opacity 0.75s ease";
      cur.style.transitionDelay = t.delay * 0.5 + "ms";
      cur.style.transform = "translate3d(0," + -t.dir * 8 + "%,0) scale(1.03)";
      cur.style.opacity = "0";

      if (t.delay > maxDelay) maxDelay = t.delay;
      t.front = 1 - t.front;
    });

    // 정리 시각(1150 + 최대 236 = 1386ms)은 가장 긴 전환(1136ms) 뒤이자
    // 다음 전환(2000ms) 앞이라, 2초 주기에서 겹치지 않는다.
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
    }, 1150 + maxDelay);
  }

  /* ---------- timer ---------- */
  // A self-rescheduling timeout chain instead of setInterval: it keeps going
  // after iOS throttles or suspends timers in a backgrounded in-app browser.
  // Every SLIDE_MS (2s) the grid advances with the full web motion.

  function startTimer() {
    stopTimer();
    if (leaving || !isOpen()) return;
    scheduleNext(SLIDE_MS);
  }
  function scheduleNext(ms) {
    stopTimer();
    timer = window.setTimeout(tick, ms);
  }
  function tick() {
    timer = null;
    if (!isOpen() || leaving) return;
    try {
      advance();
    } catch (e) {
      // One bad frame must never stop the rotation.
    }
    if (isOpen() && !leaving) scheduleNext(SLIDE_MS);
  }
  function stopTimer() {
    if (timer) {
      window.clearTimeout(timer);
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
    overlay.classList.add("is-open", "is-autofocus");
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
    // Sound is on by default: try to autoplay right away. If the browser
    // blocks it (no user activation yet), the first gesture starts it.
    userMuted = false;
    unbindUnlock();
    startSound(2400, true);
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
    unbindUnlock();
    if (withSound) {
      userMuted = false;
      startSound(900, false);
    } else {
      // Quiet Enter (or Escape): the visitor chose silence; never auto-start again.
      userMuted = true;
      if (soundOn || (audio && !audio.paused)) stopSound();
    }
    overlay.classList.add("is-leaving");

    window.setTimeout(function () {
      overlay.classList.remove("is-open", "is-leaving", "is-autofocus");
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
    }, 1220);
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

  function onPlayBlocked(retryOnBlock) {
    soundOn = false;
    updateToggle();
    if (retryOnBlock && !userMuted && isOpen() && !leaving) bindUnlock();
  }

  function startSound(fadeMs, retryOnBlock) {
    if (!audio) return;
    var ms = fadeMs || 2400;
    if (!audio.paused) {
      soundOn = true;
      fadeTo(VOLUME, Math.min(ms, 600));
      updateToggle();
      return;
    }
    soundOn = true;
    audio.volume = 0;
    var p = null;
    try { p = audio.play(); } catch (e) { p = null; }
    if (p && typeof p.then === "function") {
      p.then(function () {
        if (!soundOn || userMuted) {
          try { audio.pause(); audio.volume = 0; } catch (e) {}
          updateToggle();
          return;
        }
        fadeTo(VOLUME, ms);
        updateToggle();
      }).catch(function () {
        onPlayBlocked(retryOnBlock);
      });
    } else if (p === undefined) {
      // Older engines play synchronously and return undefined.
      fadeTo(VOLUME, ms);
    } else {
      onPlayBlocked(retryOnBlock);
    }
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
    if (soundOn) {
      userMuted = true;
      unbindUnlock();
      stopSound();
    } else {
      userMuted = false;
      startSound(900, false);
    }
  }

  /* ---------- autoplay unlock (first gesture after a blocked play()) ---------- */

  function bindUnlock() {
    if (unlockBound) return;
    unlockBound = true;
    UNLOCK_EVENTS.forEach(function (evt) {
      doc.addEventListener(evt, onFirstGesture, { once: true, capture: true });
    });
  }

  function unbindUnlock() {
    if (!unlockBound) return;
    unlockBound = false;
    UNLOCK_EVENTS.forEach(function (evt) {
      doc.removeEventListener(evt, onFirstGesture, true);
    });
  }

  function onFirstGesture(e) {
    if (!e) { unbindUnlock(); return; }
    // Escape and the quiet Enter button mean "enter silently": let them win
    // without starting a sound that would only fade out right away.
    if (e.type === "keydown") {
      if (e.key === "Escape" || e.key === "Esc") { unbindUnlock(); return; }
      if (btnEnter && doc.activeElement === btnEnter && (e.key === "Enter" || e.key === " " || e.key === "Spacebar")) {
        unbindUnlock();
        return;
      }
    } else if (btnEnter && btnEnter.contains && e.target && btnEnter.contains(e.target)) {
      unbindUnlock();
      return;
    }
    unbindUnlock();
    if (userMuted || !isOpen() || leaving) return;
    startSound(1600, false);
  }

  function releaseAutofocus() {
    if (overlay.classList.contains("is-autofocus")) overlay.classList.remove("is-autofocus");
  }

  function updateToggle() {
    if (!btnToggle) return;
    var playing = !!(soundOn && audio && !audio.paused);
    btnToggle.classList.toggle("is-on", playing);
    btnToggle.setAttribute("aria-pressed", playing ? "true" : "false");
    var label = btnToggle.querySelector(".fx-label");
    if (label) label.textContent = playing ? "SOUND ON" : "SOUND OFF";
  }

  /* ---------- track rotation ---------- */

  function updateTrackUI() {
    var t = TRACKS[trackIndex];
    if (trackNumEl) trackNumEl.textContent = t.num;
    if (trackNameEl) trackNameEl.textContent = t.title;
    if (btnTrack) btnTrack.setAttribute("aria-label", "트랙 전환 (현재 " + t.num + " · " + t.title + ")");
    if (dock) dock.setAttribute("data-track", t.num);
  }

  function applyTrack(i) {
    trackIndex = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    if (audio) {
      audio.pause();
      audio.src = TRACKS[trackIndex].src;
      audio.load();
    }
    updateTrackUI();
  }

  function switchTrack() {
    // Dock button: switch at once to the other track and play it.
    userMuted = false;
    unbindUnlock();
    applyTrack(trackIndex + 1);
    startSound(900, false);
  }

  /* ---------- wire up ---------- */

  buildGrid();
  preload();
  if (audio) applyTrack(trackIndex);

  if (btnSound) btnSound.addEventListener("click", function () { enter(true); });
  if (btnEnter) btnEnter.addEventListener("click", function () { enter(false); });
  if (btnToggle) btnToggle.addEventListener("click", toggleSound);
  if (btnTrack) btnTrack.addEventListener("click", switchTrack);
  if (btnReplay) btnReplay.addEventListener("click", openIntro);

  doc.addEventListener("keydown", function (e) {
    if ((e.key === "Escape" || e.key === "Esc") && isOpen() && !leaving) {
      enter(false);
    }
  });

  // The script-placed focus on open should not paint a focus ring;
  // it returns the moment the visitor touches the keyboard.
  doc.addEventListener("keydown", releaseAutofocus, true);
  doc.addEventListener("pointerdown", releaseAutofocus, true);
  doc.addEventListener("touchstart", releaseAutofocus, true);

  if (audio) {
    audio.addEventListener("play", updateToggle);
    audio.addEventListener("pause", updateToggle);
    audio.addEventListener("ended", function () {
      // Rotate to the other track and keep the music flowing.
      applyTrack(trackIndex + 1);
      if (soundOn && !userMuted) startSound(1200, false);
    });
  }

  doc.addEventListener("visibilitychange", function () {
    if (!isOpen() || leaving) return;
    // Coming back to the page (or an in-app browser resuming from hidden):
    // give the visitor a fresh SLIDE_MS on the current photo, and make sure
    // the chain restarts even if the engine dropped the pending timeout.
    if (!doc.hidden) startTimer();
  });

  window.addEventListener("pageshow", function () {
    if (isOpen() && !leaving && !timer) startTimer();
  });
  window.addEventListener("focus", function () {
    if (isOpen() && !leaving && !timer) startTimer();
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
