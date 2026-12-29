/* =========================================================
   FEI · HEL — cinematic 3×3 grid intro overlay + ambient BGM
   - Overlay only: never touches the page content or SEO markup.
   - Sound is on by default: the opening play() runs at once, and if
     the browser blocks it, the first gesture starts the music.
   - Four original jazz tracks synthesized live with the
     WebAudio API (Rhodes-style chords, syncopated bass, light
     drums, soft melody — no audio files): a random one opens the
     visit, each track rotates to the next after a few loops, and
     the dock's track button switches at any time.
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

  // Original smooth-jazz pieces in the bright ~95 BPM soul-jazz vein:
  // Rhodes-style 9th chords, syncopated bass, light drums, soft melody.
  // chords: [bassRootMidi, [voicing midi...]] per bar; melody: [step16, midi, lenSteps]
  var TRACKS = [
    { num: "01", title: "Morning Light Groove", bpm: 98, bars: [
      [41,[53,57,60,64,67]], [38,[50,53,57,60,64]], [43,[55,58,62,65,69]], [36,[48,52,55,58,62]],
      [45,[57,60,64,67,71]], [38,[50,54,57,60,64]], [43,[55,58,62,65,69]], [36,[48,52,55,58,62]]],
      melody: [[0,72,3],[4,69,2],[7,67,1],[8,65,4],[14,67,2],[16,69,3],[20,65,2],[24,62,3],[28,64,2],[31,65,1],
               [32,67,3],[36,69,2],[40,72,4],[46,74,2],[48,72,3],[52,69,2],[56,67,3],[60,65,4]] },
    { num: "02", title: "Slow Soul Breeze", bpm: 86, bars: [
      [39,[51,55,58,62,65]], [36,[48,51,55,58,62]], [41,[53,56,60,63,67]], [34,[46,50,53,56,60]],
      [43,[55,58,62,65,69]], [36,[48,52,55,58,62]], [41,[53,56,60,63,67]], [34,[46,50,53,56,60]]],
      melody: [[0,70,4],[6,67,2],[8,65,4],[14,63,2],[16,65,3],[20,62,2],[24,60,4],[30,62,2],
               [32,63,4],[38,65,2],[40,67,4],[46,70,2],[48,67,3],[52,65,2],[56,63,6]] },
    { num: "03", title: "Funky Forest Walk", bpm: 104, bars: [
      [43,[55,59,62,66,69]], [40,[52,55,59,62,66]], [45,[57,60,64,67,71]], [38,[50,54,57,60,64]],
      [47,[59,62,66,69,73]], [40,[52,56,59,62,66]], [45,[57,60,64,67,71]], [38,[50,54,57,60,64]]],
      melody: [[0,74,2],[3,71,1],[4,69,2],[7,71,1],[8,72,3],[12,69,2],[14,67,2],[16,69,2],[19,66,1],[20,64,2],[24,62,3],[28,64,2],[30,66,2],
               [32,67,2],[35,69,1],[36,71,2],[40,74,3],[44,72,2],[46,71,2],[48,69,3],[52,67,2],[56,64,4],[62,66,2]] },
    { num: "04", title: "Falling Leaves in G Minor", bpm: 92, bars: [
      [45,[57,60,63,67,71]], [38,[54,57,60,63,66]], [43,[55,58,62,65,69]], [43,[55,58,62,65,69]],
      [36,[48,51,55,58,62]], [41,[53,57,60,63,67]], [46,[58,62,65,69,72]], [39,[51,55,58,62,65]]],
      melody: [[0,74,3],[4,70,2],[7,69,1],[8,66,4],[14,65,2],[16,67,3],[20,63,2],[24,62,3],[28,65,2],[30,67,2],
               [32,70,3],[36,67,2],[40,65,3],[44,63,2],[46,62,2],[48,63,3],[52,65,2],[56,62,6]] }
  ];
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
      if (soundOn) stopSound();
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

  /* WebAudio smooth-jazz synth engine (no audio files needed). */
  var actx = null, master = null, musicGain = null, noiseBuf = null;
  var schedTimer = null, nextStepTime = 0, step = 0, loopsDone = 0;
  var LOOPS_PER_TRACK = 4;

  function ensureCtx() {
    if (actx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    actx = new AC();
    var comp = actx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    comp.connect(actx.destination);
    master = actx.createGain(); master.gain.value = 0;
    // gentle generated-impulse reverb send
    var verb = actx.createConvolver();
    var len = Math.floor(actx.sampleRate * 1.6);
    var imp = actx.createBuffer(2, len, actx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = imp.getChannelData(ch);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    verb.buffer = imp;
    var verbGain = actx.createGain(); verbGain.gain.value = 0.22;
    musicGain = actx.createGain(); musicGain.gain.value = 0.9;
    musicGain.connect(master);
    musicGain.connect(verb); verb.connect(verbGain); verbGain.connect(master);
    master.connect(comp);
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    var nd = noiseBuf.getChannelData(0);
    for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    return true;
  }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function tone(freq, t, dur, type, vol, dest, glideTo) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function rhodes(midi, t, dur, vol) {
    tone(mf(midi), t, dur, "sine", vol);
    tone(mf(midi) * 2, t, dur * 0.45, "sine", vol * 0.28);
    tone(mf(midi) * 3.01, t, dur * 0.18, "triangle", vol * 0.07);
  }
  function noiseHit(t, dur, vol, filterType, freq) {
    var src = actx.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    var f = actx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
    var g = actx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(musicGain);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }
  function scheduleStep(st, t) {
    var track = TRACKS[trackIndex];
    var spb = 60 / track.bpm, s16 = spb / 4;
    var bar = Math.floor(st / 16) % track.bars.length;
    var beat16 = st % 16;
    var chord = track.bars[bar], root = chord[0], voicing = chord[1];
    // Rhodes comping: syncopated stabs on 1, the "and" of 2, and 4 (bar 2 of pair adds push)
    if (beat16 === 0 || beat16 === 6 || beat16 === 12 || (bar % 2 === 1 && beat16 === 14)) {
      var dur = beat16 === 0 ? spb * 1.6 : spb * 0.9;
      for (var i = 0; i < voicing.length; i++) rhodes(voicing[i], t + i * 0.008, dur, 0.055);
    }
    // Syncopated soul bass: root, octave pops, fifth approach
    var bassHits = {0:0, 3:12, 6:0, 8:7, 11:12, 14:10};
    if (bassHits.hasOwnProperty(beat16)) {
      var bm = root + 12 + bassHits[beat16];
      tone(mf(bm), t, s16 * 2.6, "triangle", 0.20);
      tone(mf(bm) / 2, t, s16 * 2.6, "sine", 0.12);
    }
    // Light drums: kick 1 & 3(+push), snare 2 & 4, 8th-note hats with accents
    if (beat16 === 0 || beat16 === 8 || beat16 === 10) tone(120, t, 0.16, "sine", 0.5, musicGain, 46);
    if (beat16 === 4 || beat16 === 12) { noiseHit(t, 0.14, 0.16, "bandpass", 1800); tone(190, t, 0.07, "triangle", 0.06); }
    if (beat16 % 2 === 0) noiseHit(t, beat16 % 4 === 2 ? 0.09 : 0.045, beat16 % 4 === 0 ? 0.045 : 0.075, "highpass", 7500);
    if (beat16 === 14) noiseHit(t, 0.16, 0.05, "highpass", 6500);
    // Melody (original phrases defined per track, 64 steps = 4 bars, repeats)
    var mstep = st % 64;
    for (var k = 0; k < track.melody.length; k++) {
      var n = track.melody[k];
      if (n[0] === mstep) {
        var mdur = n[2] * s16 * 1.15;
        tone(mf(n[1]), t, mdur, "triangle", 0.11);
        tone(mf(n[1]) * 2, t, mdur * 0.6, "sine", 0.03);
      }
    }
  }
  function scheduler() {
    var track = TRACKS[trackIndex];
    var s16 = 60 / track.bpm / 4;
    while (nextStepTime < actx.currentTime + 0.14) {
      scheduleStep(step, nextStepTime);
      step++; nextStepTime += s16;
      if (step >= track.bars.length * 16) {
        step = 0; loopsDone++;
        if (loopsDone >= LOOPS_PER_TRACK) {
          loopsDone = 0;
          trackIndex = (trackIndex + 1) % TRACKS.length;
          updateTrackUI();
        }
      }
    }
  }
  function fadeMaster(target, ms) {
    if (!actx || !master) return;
    var now = actx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + ms / 1000);
  }
  function onPlayBlocked(retryOnBlock) {
    soundOn = false;
    updateToggle();
    if (retryOnBlock && !userMuted && isOpen() && !leaving) bindUnlock();
  }
  function startSound(fadeMs, retryOnBlock) {
    if (!ensureCtx()) { onPlayBlocked(false); return; }
    var ms = fadeMs || 2400;
    if (schedTimer) {
      soundOn = true;
      if (actx.state === "suspended") actx.resume();
      fadeMaster(VOLUME * 0.55, Math.min(ms, 600));
      updateToggle();
      return;
    }
    soundOn = true;
    var begin = function () {
      if (!soundOn || userMuted) { updateToggle(); return; }
      step = 0; loopsDone = 0;
      nextStepTime = actx.currentTime + 0.06;
      schedTimer = window.setInterval(scheduler, 27);
      scheduler();
      fadeMaster(VOLUME * 0.55, ms);
      updateToggle();
    };
    if (actx.state === "running") begin();
    else actx.resume().then(function () {
      if (actx.state === "running") begin(); else onPlayBlocked(retryOnBlock);
    }).catch(function () { onPlayBlocked(retryOnBlock); });
    updateToggle();
  }
  function stopSound() {
    soundOn = false;
    if (actx && schedTimer) {
      fadeMaster(0, 480);
      var timer = schedTimer; schedTimer = null;
      window.setTimeout(function () { window.clearInterval(timer); }, 520);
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
    var playing = !!soundOn;
    btnToggle.classList.toggle("is-on", playing);
    btnToggle.setAttribute("aria-pressed", playing ? "true" : "false");
    var label = btnToggle.querySelector(".fx-label");
    if (label) label.textContent = playing ? "SOUND ON" : "SOUND OFF";
  }

  /* ---------- two-track rotation ---------- */

  function updateTrackUI() {
    var t = TRACKS[trackIndex];
    if (trackNumEl) trackNumEl.textContent = t.num;
    if (trackNameEl) trackNameEl.textContent = t.title;
    if (btnTrack) btnTrack.setAttribute("aria-label", "트랙 전환 (현재 " + t.num + " · " + t.title + ")");
    if (dock) dock.setAttribute("data-track", t.num);
  }

  function applyTrack(i) {
    trackIndex = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    step = 0; loopsDone = 0;
    if (actx) nextStepTime = Math.max(nextStepTime, actx.currentTime + 0.05);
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
  applyTrack(trackIndex);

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
