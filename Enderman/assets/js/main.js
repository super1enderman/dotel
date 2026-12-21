/* 暖灯小站 · 轻量交互（无依赖） */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lightScheme = window.matchMedia('(prefers-color-scheme: light)');
  var storage = {
    get: function (key) {
      try { return localStorage.getItem(key); } catch (error) { return null; }
    },
    set: function (key, value) {
      try { localStorage.setItem(key, value); } catch (error) { /* 静默降级，不阻断交互 */ }
    }
  };

  /* ----------------------------------------------------------------------
     随想：每次刷新随机换一条；同一次浏览用 sessionStorage 避开上一条，
     所以刷新一定能看到不一样的预设文案。不喜欢的句子改这里即可。
     ---------------------------------------------------------------------- */
  var quoteDecks = {
    about: [
      ['世界偶尔下雨，没关系。', '我们可以自己生一堆火。'],
      ['先把今天过好。', '明天的脑洞，明天再剪。'],
      ['认真整活，', '也是一种认真生活。'],
      ['灵感不来的时候，', '就先给自己泡杯热茶。'],
      ['慢一点没关系。', '灯不催人，我也不催你。'],
      ['不必每时每刻都发光，', '偶尔当个观众也很好。']
    ],
    motto: [
      { text: '更新随缘，但每次出现都认真。', sign: '—— 这是我和自己的约定。' },
      { text: '可以拖更，但不可以糊弄。', sign: '—— 至少尽量不糊弄。' },
      { text: '脑洞先记下来，总有一天会剪出来。', sign: '—— 记在备忘录里了。' },
      { text: '做喜欢的事，慢一点也算前进。', sign: '—— 给偶尔着急的自己。' },
      { text: '今天没灵感，就先认真生活。', sign: '—— 灵感会回来的。' },
      { text: '不赶进度的时候，也在为下一次发光充电。', sign: '—— 电量和灵感都要续上。' }
    ],
    letter: [
      '不用急着成为很厉害的大人。先喝口水，伸个懒腰，看看窗外。日子嘛，一件一件慢慢来。',
      '如果今天只完成了一件小事，那也算数。先把水喝完，把肩膀放松一点。',
      '不必把每一分钟都填满。发一会儿呆，听一首歌，也是在认真生活。',
      '你不需要一直元气满满。累了就靠一会儿，等电量回来，再继续往前走。',
      '不用向谁证明什么。按自己的节奏来，慢一点也会到。',
      '今天要是过得有点糙，也没关系。明天太阳照常升起，你也照常可爱。'
    ],
    footer: [
      '世界偶尔下雨，这里常备一盏灯。',
      '灯亮着，就是欢迎。',
      '慢一点也没关系，这里不打烊。',
      '有脑洞就整，有热茶就喝。',
      '愿你的雨夜，也有一盏暖灯。'
    ]
  };

  function pickFreshQuote(list, key) {
    var last = -1;
    try { last = parseInt(sessionStorage.getItem(key), 10); } catch (error) { last = -1; }
    var index;
    if (isNaN(last) || last < 0 || last >= list.length) {
      index = Math.floor(Math.random() * list.length);
    } else if (list.length > 1) {
      // 从「除上一条之外」的候选中均匀抽取，保证刷新后换一句
      index = (last + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    } else {
      index = last;
    }
    try { sessionStorage.setItem(key, String(index)); } catch (error) { /* 无存储也能随机 */ }
    return list[index];
  }

  function applyDailyQuotes() {
    var aboutQuote = document.getElementById('aboutQuote');
    if (aboutQuote) {
      var aboutLines = pickFreshQuote(quoteDecks.about, 'ender-lantern-quote-about');
      aboutQuote.textContent = '';
      aboutQuote.appendChild(document.createTextNode('“' + aboutLines[0]));
      aboutQuote.appendChild(document.createElement('br'));
      aboutQuote.appendChild(document.createTextNode(aboutLines[1] + '”'));
    }
    var motto = document.getElementById('now') ? pickFreshQuote(quoteDecks.motto, 'ender-lantern-quote-motto') : null;
    var mottoText = document.querySelector('.now-footnote-text');
    var mottoSign = document.querySelector('.now-footnote-sign');
    if (motto && mottoText && mottoSign) {
      mottoText.textContent = motto.text;
      mottoSign.textContent = motto.sign;
    }
    var letterQuote = document.getElementById('letterQuote');
    if (letterQuote) letterQuote.textContent = pickFreshQuote(quoteDecks.letter, 'ender-lantern-quote-letter');
    var footerQuote = document.querySelector('[data-quote="footer"]');
    if (footerQuote) footerQuote.textContent = pickFreshQuote(quoteDecks.footer, 'ender-lantern-quote-footer');
  }
  applyDailyQuotes();

  /* ----------------------------------------------------------------------
     主题：默认跟随系统；点一下按「自动 → 浅色 → 深色」循环，并记住选择。
     ---------------------------------------------------------------------- */
  var themeButtons = Array.prototype.slice.call(document.querySelectorAll('.theme-toggle'));
  var themeTexts = Array.prototype.slice.call(document.querySelectorAll('.theme-text'));
  var themeOrder = ['auto', 'light', 'dark'];
  var themeNames = { auto: '自动', light: '浅色', dark: '深色' };
  var theme = storage.get('ender-lantern-theme');
  if (themeOrder.indexOf(theme) === -1) theme = 'auto';

  function effectiveTheme() {
    if (theme === 'auto') return lightScheme.matches ? 'light' : 'dark';
    return theme;
  }

  function paintTheme() {
    var current = effectiveTheme();
    root.dataset.themeSetting = theme;
    root.dataset.theme = current;

    var visibleLabel = themeNames[theme];
    var description;
    if (theme === 'auto') {
      description = visibleLabel + '：主题跟随系统（当前' + (current === 'light' ? '浅色' : '深色') + '），点击切换';
    } else {
      description = visibleLabel + '：主题为' + themeNames[theme] + '，点击切换';
    }
    themeButtons.forEach(function (button) {
      button.setAttribute('aria-label', description);
      button.setAttribute('title', description);
      button.dataset.setting = theme;
    });
    themeTexts.forEach(function (text) { text.textContent = visibleLabel; });
    // 让浏览器界面颜色也跟上手动切换
    var themeColor = current === 'light' ? '#f8f1eb' : '#090a1b';
    Array.prototype.forEach.call(document.querySelectorAll('meta[name="theme-color"]'), function (meta) {
      meta.removeAttribute('media');
      meta.setAttribute('content', themeColor);
    });
  }

  if (themeButtons.length) {
    paintTheme();
    themeButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        theme = themeOrder[(themeOrder.indexOf(theme) + 1) % themeOrder.length];
        storage.set('ender-lantern-theme', theme);
        paintTheme();
      });
    });
  }

  function onSchemeChange() {
    if (theme === 'auto') paintTheme();
  }
  if (typeof lightScheme.addEventListener === 'function') lightScheme.addEventListener('change', onSchemeChange);
  else if (typeof lightScheme.addListener === 'function') lightScheme.addListener(onSchemeChange);

  /* ----------------------------------------------------------------------
     雨夜幕布：参考图默认作为模糊全页背景出现，也可以收起。
     ---------------------------------------------------------------------- */
  var sceneButton = document.getElementById('sceneToggle');
  var sceneHint = document.getElementById('sceneHint');

  function paintScene(isOn, persist) {
    root.dataset.scene = isOn ? 'on' : 'off';
    if (sceneButton) {
      sceneButton.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      sceneButton.setAttribute('title', isOn ? '关闭雨夜幕布：恢复纯色光晕背景' : '开启雨夜幕布：把参考图设为模糊背景');
    }
    if (sceneHint) sceneHint.textContent = isOn ? '已铺开 · 再点一下收起' : '已收起 · 点一下铺回雨夜';
    if (persist) storage.set('ender-lantern-scene-v2', isOn ? 'on' : 'off');
  }

  if (sceneButton) {
    paintScene(root.dataset.scene === 'on', false);
    sceneButton.addEventListener('click', function () {
      paintScene(root.dataset.scene !== 'on', true);
    });
  }

  /* ----------------------------------------------------------------------
     细雨：画在背景层的透明 canvas 上，很轻，不挡点击也不抢正文。
     默认开启；可收起并记住选择；减少动态偏好下只保留一帧静态雨丝。
     ---------------------------------------------------------------------- */
  var rainCanvas = document.getElementById('rainCanvas');
  var rainButton = document.getElementById('rainToggle');
  var rainHint = document.getElementById('rainHint');
  if (rainCanvas && rainButton) {
    var rainCtx = rainCanvas.getContext('2d');
    if (!rainCtx) {
      rainButton.hidden = true;
    } else {
      var rainEnabled = root.dataset.rain !== 'off';
      var rainDrops = [];
      var rainWidth = 0;
      var rainHeight = 0;
      var rainFrame = 0;
      var rainLast = 0;
      var rainColor = '189, 217, 255';

      function readRainColor() {
        var value = getComputedStyle(document.documentElement).getPropertyValue('--rain-rgb').trim();
        return value || '189, 217, 255';
      }

      function buildRainDrops() {
        var count = Math.max(24, Math.min(88, Math.round((rainWidth * rainHeight) / 21000)));
        rainDrops = [];
        for (var i = 0; i < count; i += 1) {
          var depth = Math.random();
          rainDrops.push({
            x: Math.random() * rainWidth,
            y: Math.random() * rainHeight,
            len: 6 + depth * 15 + Math.random() * 4,
            speed: 85 + depth * 135 + Math.random() * 50,
            drift: -(10 + depth * 16 + Math.random() * 8),
            alpha: 0.055 + depth * 0.105 + Math.random() * 0.03,
            width: depth > 0.72 ? 1.15 : 0.85
          });
        }
      }

      function sizeRainCanvas() {
        rainWidth = Math.max(1, window.innerWidth);
        rainHeight = Math.max(1, window.innerHeight);
        var ratio = Math.min(window.devicePixelRatio || 1, 2);
        rainCanvas.width = Math.round(rainWidth * ratio);
        rainCanvas.height = Math.round(rainHeight * ratio);
        rainCanvas.style.width = rainWidth + 'px';
        rainCanvas.style.height = rainHeight + 'px';
        rainCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        rainCtx.lineCap = 'round';
        buildRainDrops();
      }

      function drawRainFrame(dt) {
        if (!rainEnabled) return;
        rainColor = readRainColor();
        rainCtx.clearRect(0, 0, rainWidth, rainHeight);
        for (var i = 0; i < rainDrops.length; i += 1) {
          var drop = rainDrops[i];
          if (dt > 0) {
            drop.y += drop.speed * dt;
            drop.x += drop.drift * dt;
            if (drop.y - drop.len > rainHeight) {
              drop.y = -drop.len - Math.random() * 55;
              drop.x = Math.random() * (rainWidth + 60) - 10;
            }
            if (drop.x < -24) drop.x += rainWidth + 48;
            if (drop.x > rainWidth + 24) drop.x -= rainWidth + 48;
          }
          rainCtx.beginPath();
          rainCtx.moveTo(drop.x + drop.len * 0.17, drop.y - drop.len);
          rainCtx.lineTo(drop.x, drop.y);
          rainCtx.lineWidth = drop.width;
          rainCtx.strokeStyle = 'rgba(' + rainColor + ',' + drop.alpha.toFixed(3) + ')';
          rainCtx.stroke();
        }
      }

      function rainTick(now) {
        rainFrame = 0;
        if (!rainEnabled || reduceMotion.matches || document.hidden) return;
        var dt = Math.min(0.05, Math.max(0.001, (now - rainLast) / 1000 || 0.016));
        rainLast = now;
        drawRainFrame(dt);
        rainFrame = window.requestAnimationFrame(rainTick);
      }

      function startRain() {
        if (rainFrame) return;
        if (reduceMotion.matches) {
          drawRainFrame(0);
          return;
        }
        rainLast = window.performance.now();
        rainFrame = window.requestAnimationFrame(rainTick);
      }

      function stopRain() {
        if (rainFrame) window.cancelAnimationFrame(rainFrame);
        rainFrame = 0;
      }

      function paintRain(isOn, persist) {
        rainEnabled = isOn;
        root.dataset.rain = isOn ? 'on' : 'off';
        rainButton.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        rainButton.setAttribute('title', isOn ? '关闭细雨效果' : '开启细雨效果');
        if (rainHint) rainHint.textContent = isOn ? '若隐若现' : '已关闭';
        if (persist) storage.set('ender-lantern-rain-v1', isOn ? 'on' : 'off');
        if (isOn) {
          if (reduceMotion.matches) drawRainFrame(0);
          else if (!document.hidden) startRain();
        } else {
          stopRain();
        }
      }

      sizeRainCanvas();
      paintRain(rainEnabled, false);

      rainButton.addEventListener('click', function () {
        paintRain(root.dataset.rain !== 'on', true);
      });

      window.addEventListener('resize', function () {
        sizeRainCanvas();
        if (!rainEnabled) return;
        if (reduceMotion.matches) drawRainFrame(0);
        else if (!document.hidden && !rainFrame) startRain();
      });

      document.addEventListener('visibilitychange', function () {
        if (!rainEnabled) return;
        if (document.hidden) stopRain();
        else startRain();
      });

      function onRainMotionChange() {
        if (!rainEnabled) return;
        if (reduceMotion.matches) {
          stopRain();
          drawRainFrame(0);
        } else if (!document.hidden) {
          startRain();
        }
      }
      if (typeof reduceMotion.addEventListener === 'function') reduceMotion.addEventListener('change', onRainMotionChange);
      else if (typeof reduceMotion.addListener === 'function') reduceMotion.addListener(onRainMotionChange);
    }
  }

  /* ----------------------------------------------------------------------
     通知小纸条
     ---------------------------------------------------------------------- */
  var toast = document.getElementById('toast');
  var toastTimer = 0;
  function showToast(message, duration) {
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('is-visible');
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, duration || 2600);
  }

  /* ----------------------------------------------------------------------
     背景音乐：默认播放 Purrple Cat 的 The Midnight Diner 并循环；随时可关。
     没被浏览器拦截就直接响起；被拦截时提示点一下，并允许用第一次
     点击 / 按键（音乐按钮除外）来起播。用户关闭后会记住。
     ---------------------------------------------------------------------- */
  var bgm = document.getElementById('bgm');
  var musicButton = document.getElementById('musicToggle');
  var musicHint = document.getElementById('musicHint');
  var soundDock = document.getElementById('soundDock');
  if (bgm && musicButton) {
    var MUSIC_VOLUME = 0.38;
    var MUSIC_STORAGE_KEY = 'ender-lantern-music-v1';
    var MUSIC_TITLE = 'Purrple Cat - The Midnight Diner';
    var musicDesired = storage.get(MUSIC_STORAGE_KEY) !== 'off';
    var musicPending = false;
    var musicBlocked = false;
    var musicErrored = false;
    var musicGestureHooked = false;
    bgm.volume = MUSIC_VOLUME;

    function isMusicPlaying() {
      return !bgm.paused && !bgm.ended;
    }

    function paintMusic() {
      var playing = isMusicPlaying();
      var loading = musicDesired && musicPending && !playing && !musicErrored;
      musicButton.classList.toggle('is-loading', loading);
      musicButton.setAttribute('aria-pressed', playing ? 'true' : 'false');
      if (playing) {
        musicButton.setAttribute('title', '正在播放：' + MUSIC_TITLE + '（点一下关闭）');
        if (musicHint) musicHint.textContent = '播放中';
      } else if (musicErrored) {
        musicButton.setAttribute('title', '背景音乐加载失败，点一下重试');
        if (musicHint) musicHint.textContent = '加载失败';
      } else if (loading) {
        musicButton.setAttribute('title', '正在准备背景音乐：' + MUSIC_TITLE);
        if (musicHint) musicHint.textContent = '准备中…';
      } else if (musicDesired) {
        musicButton.setAttribute('title', '点击播放背景音乐：' + MUSIC_TITLE);
        if (musicHint) musicHint.textContent = '点一下';
      } else {
        musicButton.setAttribute('title', '点击开启背景音乐：' + MUSIC_TITLE);
        if (musicHint) musicHint.textContent = '已关闭';
      }
    }

    function removeMusicGestureListeners() {
      if (!musicGestureHooked) return;
      musicGestureHooked = false;
      document.removeEventListener('pointerdown', onMusicFirstGesture, true);
      document.removeEventListener('keydown', onMusicFirstGesture, true);
    }

    function onMusicFirstGesture(event) {
      if (soundDock && soundDock.contains(event.target)) return;
      if (!musicDesired || musicPending || isMusicPlaying()) return;
      attemptMusicPlay();
    }

    function hookMusicGesture() {
      if (musicGestureHooked) return;
      musicGestureHooked = true;
      document.addEventListener('pointerdown', onMusicFirstGesture, true);
      document.addEventListener('keydown', onMusicFirstGesture, true);
    }

    function attemptMusicPlay() {
      if (!musicDesired || isMusicPlaying() || musicPending) return;
      musicPending = true;
      musicBlocked = false;
      musicErrored = false;
      paintMusic();
      var playResult;
      try {
        playResult = bgm.play();
      } catch (error) {
        playResult = null;
      }
      if (playResult && typeof playResult.then === 'function') {
        playResult.then(function () {
          musicPending = false;
          musicBlocked = false;
          removeMusicGestureListeners();
          paintMusic();
        }).catch(function () {
          musicPending = false;
          if (musicDesired && !bgm.error) {
            musicBlocked = true;
            hookMusicGesture();
          }
          if (bgm.error) musicErrored = true;
          paintMusic();
        });
      } else if (bgm.error) {
        musicPending = false;
        musicErrored = true;
        paintMusic();
      }
    }

    bgm.addEventListener('playing', function () {
      musicPending = false;
      musicBlocked = false;
      musicErrored = false;
      removeMusicGestureListeners();
      paintMusic();
    });
    bgm.addEventListener('pause', function () {
      if (musicDesired && !musicPending) musicBlocked = true;
      paintMusic();
    });
    bgm.addEventListener('error', function () {
      musicPending = false;
      musicErrored = true;
      removeMusicGestureListeners();
      paintMusic();
    });

    musicButton.addEventListener('click', function () {
      var playing = isMusicPlaying();
      if (playing) {
        musicDesired = false;
        musicBlocked = false;
        musicPending = false;
        storage.set(MUSIC_STORAGE_KEY, 'off');
        removeMusicGestureListeners();
        bgm.pause();
        paintMusic();
      } else if (musicDesired) {
        if (musicPending) {
          musicDesired = false;
          musicPending = false;
          musicBlocked = false;
          storage.set(MUSIC_STORAGE_KEY, 'off');
          removeMusicGestureListeners();
          bgm.pause();
          paintMusic();
        } else {
          attemptMusicPlay();
        }
      } else {
        musicDesired = true;
        storage.set(MUSIC_STORAGE_KEY, 'on');
        attemptMusicPlay();
      }
    });

    paintMusic();
    if (musicDesired) attemptMusicPlay();
  }

  /* ----------------------------------------------------------------------
     雨声：默认与音乐一起播放的轻雨循环。
     普通 <audio loop> 回到开头时，用户会听到约一下的缝隙；这里把 AAC 雨声
     预先解码成 AudioBuffer，交给 AudioBufferSourceNode.loop 做样本级无缝循环。
     不支持 Web Audio 或解码失败时，再退回原来的 <audio loop>。
     ---------------------------------------------------------------------- */
  var rainAudio = document.getElementById('rainAudio');
  var rainSoundButton = document.getElementById('rainSoundToggle');
  var rainSoundHint = document.getElementById('rainSoundHint');
  if (rainAudio && rainSoundButton) {
    var RAIN_SOUND_VOLUME = 0.55;
    var RAIN_SOUND_STORAGE_KEY = 'ender-lantern-rain-sound-v1';
    var rainSoundDesired = storage.get(RAIN_SOUND_STORAGE_KEY) !== 'off';
    var rainSoundPending = false;
    var rainSoundErrored = false;
    var rainGestureHooked = false;
    var rainAudioConstructor = window.AudioContext || window.webkitAudioContext;
    var rainLoopData = window.__RAIN_LOOP_AUDIO__;
    var rainEngine = (rainAudioConstructor && rainLoopData && rainLoopData.base64) ? 'buffer' : 'element';
    var rainAudioCtx = null;
    var rainGain = null;
    var rainBuffer = null;
    var rainSource = null;
    var rainBufferLoading = false;
    var rainBufferDecoding = false;
    var rainElementEventsBound = false;

    function isRainSoundPlaying() {
      if (rainEngine === 'buffer') return !!rainSource && !!rainAudioCtx && rainAudioCtx.state === 'running';
      return !rainAudio.paused && !rainAudio.ended;
    }

    function paintRainSound() {
      var playing = isRainSoundPlaying();
      var loading = rainSoundDesired && !playing && !rainSoundErrored && (rainBufferLoading || rainSoundPending);
      rainSoundButton.classList.toggle('is-loading', loading);
      rainSoundButton.setAttribute('aria-pressed', playing ? 'true' : 'false');
      rainSoundButton.dataset.engine = rainEngine;
      // 只读引用，方便确认跨视图时还是同一个 AudioContext（也用于回归测试）
      rainSoundButton._rainContext = rainAudioCtx;
      rainSoundButton._rainSource = rainSource;
      rainSoundButton._rainBuffer = rainBuffer;
      rainSoundButton._rainGain = rainGain;
      if (playing) {
        rainSoundButton.setAttribute('title', '正在播放：雨声循环（点一下关闭）');
        if (rainSoundHint) rainSoundHint.textContent = '播放中';
      } else if (rainSoundErrored) {
        rainSoundButton.setAttribute('title', '雨声加载失败，点一下重试');
        if (rainSoundHint) rainSoundHint.textContent = '加载失败';
      } else if (loading) {
        rainSoundButton.setAttribute('title', '正在准备雨声：rain loop');
        if (rainSoundHint) rainSoundHint.textContent = '准备中…';
      } else if (rainSoundDesired) {
        rainSoundButton.setAttribute('title', '点击播放雨声：rain loop');
        if (rainSoundHint) rainSoundHint.textContent = '点一下';
      } else {
        rainSoundButton.setAttribute('title', '点击开启雨声：rain loop');
        if (rainSoundHint) rainSoundHint.textContent = '已关闭';
      }
    }

    function removeRainGestureListeners() {
      if (!rainGestureHooked) return;
      rainGestureHooked = false;
      document.removeEventListener('pointerdown', onRainFirstGesture, true);
      document.removeEventListener('keydown', onRainFirstGesture, true);
    }

    function onRainFirstGesture(event) {
      if (soundDock && soundDock.contains(event.target)) return;
      if (!rainSoundDesired || rainSoundPending || isRainSoundPlaying()) return;
      if (rainEngine === 'buffer' && !rainBuffer) return;
      attemptRainSoundPlay();
    }

    function hookRainGesture() {
      if (rainGestureHooked) return;
      rainGestureHooked = true;
      document.addEventListener('pointerdown', onRainFirstGesture, true);
      document.addEventListener('keydown', onRainFirstGesture, true);
    }

    function stopRainBufferSource() {
      if (!rainSource) return;
      var oldSource = rainSource;
      rainSource = null;
      oldSource.onended = null;
      try { oldSource.stop(); } catch (error) { /* 已经停止 */ }
      try { oldSource.disconnect(); } catch (error) { /* 已经断开 */ }
    }

    function stopRainPlayback() {
      if (rainEngine === 'buffer') stopRainBufferSource();
      else {
        try { rainAudio.pause(); } catch (error) { /* 没有可暂停的元素 */ }
      }
    }

    function startRainBufferPlayback() {
      if (!rainAudioCtx || !rainBuffer) return Promise.reject(new Error('rain buffer is not ready'));
      // 上下文曾被挂起时，丢掉旧 Source，在恢复上下文前新建一个，避免旧排程失效。
      if (rainSource && rainAudioCtx.state !== 'running') stopRainBufferSource();
      if (!rainSource) {
        var source = rainAudioCtx.createBufferSource();
        source.buffer = rainBuffer;
        source.loop = true;
        source.loopStart = 0;
        source.loopEnd = rainBuffer.duration;
        if (!rainGain) {
          rainGain = rainAudioCtx.createGain();
          rainGain.gain.value = RAIN_SOUND_VOLUME;
          rainGain.connect(rainAudioCtx.destination);
        }
        source.connect(rainGain);
        source.onended = function () {
          if (rainSource !== source) return;
          rainSource = null;
          rainSoundPending = false;
          if (rainSoundDesired) hookRainGesture();
          paintRainSound();
        };
        rainSource = source;
        source.start(0);
      }
      if (rainAudioCtx.state === 'running') return Promise.resolve();
      return rainAudioCtx.resume();
    }

    function bindRainElementEvents() {
      if (rainElementEventsBound) return;
      rainElementEventsBound = true;
      rainAudio.volume = RAIN_SOUND_VOLUME;
      rainAudio.addEventListener('playing', function () {
        rainSoundPending = false;
        rainSoundErrored = false;
        removeRainGestureListeners();
        paintRainSound();
      });
      rainAudio.addEventListener('pause', function () {
        if (rainSoundDesired && !rainSoundPending) hookRainGesture();
        paintRainSound();
      });
      rainAudio.addEventListener('error', function () {
        rainSoundPending = false;
        rainSoundErrored = true;
        removeRainGestureListeners();
        paintRainSound();
      });
    }

    function fallBackToRainElement() {
      stopRainBufferSource();
      if (rainAudioCtx) {
        try { rainAudioCtx.close(); } catch (error) { /* 上下文可能已关闭 */ }
      }
      rainAudioCtx = null;
      rainGain = null;
      rainBuffer = null;
      rainBufferLoading = false;
      rainBufferDecoding = false;
      rainEngine = 'element';
      bindRainElementEvents();
      paintRainSound();
      if (rainSoundDesired) attemptRainSoundPlay();
    }

    function makeRainLoopSeamless(buffer) {
      // 取开头和结尾各 40ms 做等功率重叠淡化，再少掉尾部这段：
      // 新结尾是原文件相邻的下一采样，循环回来不会有振幅台阶或静音凹陷。
      var overlap = Math.min(Math.round(buffer.sampleRate * 0.04), Math.floor(buffer.length / 4));
      if (overlap < 2) return buffer;
      var length = buffer.length - overlap;
      var result = rainAudioCtx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
      for (var channel = 0; channel < buffer.numberOfChannels; channel += 1) {
        var from = buffer.getChannelData(channel);
        var to = result.getChannelData(channel);
        for (var i = 0; i < overlap; i += 1) {
          var angle = (i / (overlap - 1)) * Math.PI / 2;
          to[i] = from[i] * Math.sin(angle) + from[length + i] * Math.cos(angle);
        }
        for (var j = overlap; j < length; j += 1) to[j] = from[j];
      }
      return result;
    }

    function onRainBufferDecoded(buffer) {
      if (rainEngine !== 'buffer') return;
      rainBufferDecoding = false;
      if (!buffer || !buffer.length) {
        fallBackToRainElement();
        return;
      }
      rainBuffer = makeRainLoopSeamless(buffer);
      rainBufferLoading = false;
      rainSoundPending = false;
      paintRainSound();
      if (rainSoundDesired) attemptRainSoundPlay();
    }

    function onRainBufferError() {
      if (rainEngine !== 'buffer') return;
      fallBackToRainElement();
    }

    function prepareRainBuffer() {
      if (rainEngine !== 'buffer' || rainBufferDecoding || rainBuffer) return;
      rainBufferLoading = true;
      rainBufferDecoding = true;
      paintRainSound();
      try {
        rainAudioCtx = new rainAudioConstructor();
        if (typeof rainAudioCtx.onstatechange !== 'undefined') {
          rainAudioCtx.onstatechange = function () {
            if (rainEngine !== 'buffer' || !rainAudioCtx) return;
            if (rainAudioCtx.state === 'running') {
              if (rainSource) {
                rainSoundPending = false;
                removeRainGestureListeners();
              }
            } else if (rainSoundDesired && rainSource && !rainSoundPending) {
              hookRainGesture();
            }
            paintRainSound();
          };
        }
        var binary = window.atob(rainLoopData.base64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        var audioBytes = bytes.buffer;
        var decodeSettled = false;
        var decoded = rainAudioCtx.decodeAudioData(
          audioBytes,
          function (buffer) { if (decodeSettled) return; decodeSettled = true; onRainBufferDecoded(buffer); },
          function () { if (decodeSettled) return; decodeSettled = true; onRainBufferError(); }
        );
        if (decoded && typeof decoded.then === 'function') {
          decoded.then(
            function (buffer) { if (decodeSettled) return; decodeSettled = true; onRainBufferDecoded(buffer); },
            function () { if (decodeSettled) return; decodeSettled = true; onRainBufferError(); }
          );
        }
      } catch (error) {
        rainBufferDecoding = false;
        fallBackToRainElement();
      }
    }

    function attemptRainSoundPlay() {
      if (!rainSoundDesired || isRainSoundPlaying() || rainSoundPending) return;
      if (rainEngine === 'buffer' && !rainBuffer) return;
      rainSoundPending = true;
      rainSoundErrored = false;
      paintRainSound();

      if (rainEngine === 'buffer') {
        var bufferPlayResult;
        try {
          bufferPlayResult = startRainBufferPlayback();
        } catch (error) {
          bufferPlayResult = Promise.reject(error);
        }
        if (bufferPlayResult && typeof bufferPlayResult.then === 'function') {
          bufferPlayResult.then(function () {
            rainSoundPending = false;
            if (isRainSoundPlaying()) removeRainGestureListeners();
            else if (rainSoundDesired) hookRainGesture();
            paintRainSound();
          }).catch(function () {
            rainSoundPending = false;
            if (rainSoundDesired) hookRainGesture();
            paintRainSound();
          });
        }
        // 有的浏览器会把被拦的 AudioContext.resume() Promise 一直挂着；短暂等待后
        // 仍没有 running 就当成「等待用户点一下」，而不是永远显示准备中。
        window.setTimeout(function () {
          if (rainSoundPending && rainSoundDesired && rainEngine === 'buffer' && rainAudioCtx && rainAudioCtx.state !== 'running') {
            rainSoundPending = false;
            hookRainGesture();
            paintRainSound();
          }
        }, 160);
        return;
      }

      var playResult;
      try {
        playResult = rainAudio.play();
      } catch (error) {
        playResult = null;
      }
      if (playResult && typeof playResult.then === 'function') {
        playResult.then(function () {
          rainSoundPending = false;
          removeRainGestureListeners();
          paintRainSound();
        }).catch(function () {
          rainSoundPending = false;
          if (rainSoundDesired && !rainAudio.error) hookRainGesture();
          if (rainAudio.error) rainSoundErrored = true;
          paintRainSound();
        });
      } else if (rainAudio.error) {
        rainSoundPending = false;
        rainSoundErrored = true;
        paintRainSound();
      }
    }

    function turnOffRainSound() {
      rainSoundDesired = false;
      rainSoundPending = false;
      storage.set(RAIN_SOUND_STORAGE_KEY, 'off');
      removeRainGestureListeners();
      stopRainPlayback();
      paintRainSound();
    }

    rainSoundButton.addEventListener('click', function () {
      if (isRainSoundPlaying()) {
        turnOffRainSound();
      } else if (rainSoundDesired) {
        if (rainSoundPending || rainBufferLoading) {
          turnOffRainSound();
        } else {
          attemptRainSoundPlay();
        }
      } else {
        rainSoundDesired = true;
        storage.set(RAIN_SOUND_STORAGE_KEY, 'on');
        if (rainEngine === 'buffer' && !rainBuffer && !rainBufferDecoding) prepareRainBuffer();
        attemptRainSoundPlay();
      }
    });

    paintRainSound();
    if (rainEngine === 'buffer') prepareRainBuffer();
    else bindRainElementEvents();
  }

  /* ----------------------------------------------------------------------
     导航：滚动状态、当前章节、移动端菜单
     ---------------------------------------------------------------------- */
  var header = document.getElementById('siteHeader');
  var toTop = document.getElementById('toTop');
  var menuToggle = document.getElementById('menuToggle');
  var mobileMenu = document.getElementById('mobileMenu');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-links a[data-nav]'));
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle('is-scrolled', y > 18);
      if (toTop) toTop.classList.toggle('is-visible', y > 620);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  }

  function setActiveNav(id) {
    navLinks.forEach(function (link) {
      var active = link.getAttribute('data-nav') === id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  var sections = navLinks.map(function (link) {
    return document.getElementById(link.getAttribute('data-nav'));
  }).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActiveNav(entry.target.id);
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    sections.forEach(function (section) { navObserver.observe(section); });
  }

  function setMenu(open, restoreFocus) {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (!open && restoreFocus) menuToggle.focus();
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', function () {
      setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    Array.prototype.forEach.call(mobileMenu.querySelectorAll('a'), function (link) {
      link.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') setMenu(false, true);
    });
    document.addEventListener('pointerdown', function (event) {
      if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
      if (!header.contains(event.target)) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1000) setMenu(false);
    });
  }

  /* ----------------------------------------------------------------------
     滚动显现：逐段进入，不抢戏
     ---------------------------------------------------------------------- */
  var revealItems = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    revealItems.forEach(function (item) { item.classList.add('is-visible'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealItems.forEach(function (item) { revealObserver.observe(item); });
  }

  /* ----------------------------------------------------------------------
     液态玻璃：鼠标在玻璃上移动时，让高光跟着走
     ---------------------------------------------------------------------- */
  Array.prototype.forEach.call(document.querySelectorAll('.glass'), function (glass) {
    glass.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') return;
      var rect = glass.getBoundingClientRect();
      glass.style.setProperty('--gx', (event.clientX - rect.left).toFixed(1) + 'px');
      glass.style.setProperty('--gy', (event.clientY - rect.top).toFixed(1) + 'px');
    });
  });

  /* 玻璃球随鼠标轻轻偏转；没有鼠标或开启减少动态时保持静止 */
  var heroVisual = document.getElementById('heroVisual');
  if (heroVisual) {
    heroVisual.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch' || reduceMotion.matches) return;
      var rect = heroVisual.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width - 0.5;
      var y = (event.clientY - rect.top) / rect.height - 0.5;
      heroVisual.style.setProperty('--tilt-x', Math.max(-1, Math.min(1, x * 2)).toFixed(3));
      heroVisual.style.setProperty('--tilt-y', Math.max(-1, Math.min(1, y * 2)).toFixed(3));
    });
    heroVisual.addEventListener('pointerleave', function () {
      heroVisual.style.setProperty('--tilt-x', '0');
      heroVisual.style.setProperty('--tilt-y', '0');
    });
  }

  /* ----------------------------------------------------------------------
     小篝火：可以添三根柴，暖意从火苗一直长到文字里
     ---------------------------------------------------------------------- */
  var hearth = document.getElementById('hearth');
  var feedFire = document.getElementById('feedFire');
  var feedLabel = document.getElementById('feedLabel');
  var fireMessage = document.getElementById('fireMessage');
  var hearthState = hearth ? hearth.querySelector('.hearth-state') : null;
  var heatPips = hearth ? Array.prototype.slice.call(hearth.querySelectorAll('.heat-meter i')) : [];
  var warmth = 0;
  var fireStates = [
    {
      message: '今晚的篝火，分你一半。',
      label: '添一根柴',
      state: '适合靠近'
    },
    {
      message: '火苗窜高了一点，房间好像更亮了。',
      label: '再添一根',
      state: '暖了一点'
    },
    {
      message: '暖和一些了吗？慢慢坐，不用急着走。',
      label: '再暖一点',
      state: '刚刚好暖'
    },
    {
      message: '好啦，再添就要变成烤红薯了。今晚祝你做个暖和的梦。',
      label: '已经暖烘烘',
      state: '暖烘烘的'
    }
  ];

  function paintFire() {
    if (!hearth) return;
    var state = fireStates[warmth];
    hearth.dataset.warmth = String(warmth);
    hearth.style.setProperty('--heat', String(warmth));
    if (fireMessage) fireMessage.textContent = state.message;
    if (feedLabel) feedLabel.textContent = state.label;
    if (hearthState) hearthState.textContent = state.state;
    heatPips.forEach(function (pip, index) {
      pip.classList.toggle('is-on', index < warmth);
    });
    if (feedFire) {
      if (warmth >= fireStates.length - 1) {
        feedFire.disabled = true;
      } else {
        feedFire.disabled = false;
      }
    }
  }

  if (feedFire && hearth) {
    paintFire();
    feedFire.addEventListener('click', function () {
      if (warmth >= fireStates.length - 1) return;
      warmth += 1;
      paintFire();
    });
  }

  /* ----------------------------------------------------------------------
     虚拟形象：九张表情 + 摸头 / 夸夸 / 聊天 / 挂机
     ---------------------------------------------------------------------- */
  var buddyPanel = document.getElementById('buddyPanel');
  if (buddyPanel) {
    var buddySticker = document.getElementById('buddySticker');
    var buddyFrame = document.getElementById('buddyFrame');
    var buddyMessage = document.getElementById('buddyMessage');
    var buddyMoodName = document.getElementById('buddyMoodName');
    var buddyState = document.getElementById('buddyState');
    var buddyLive = document.getElementById('buddyLive');
    var awayButton = document.getElementById('awayButton');
    var awayLabel = document.getElementById('awayLabel');
    var buddyActions = Array.prototype.slice.call(document.querySelectorAll('.buddy-action'));
    var stickerButtons = Array.prototype.slice.call(document.querySelectorAll('.sticker-btn'));
    var currentMood = 3;
    var buddyAway = false;
    var buddyAwayStart = 0;
    var buddyAwayTimer = 0;
    var lastPat = -1;
    var lastPraise = -1;
    var lastFeed = -1;
    var lastPoke = -1;
    var lastChat = -1;

    var stickerInfo = {
      1: {
        file: 'sticker-01-love.webp',
        name: '开心到冒泡',
        short: '开心',
        alt: '紫发猫耳少女闭眼捂脸笑，身旁飘着两颗粉红色爱心',
        reply: '嘿嘿，被你发现了——我现在的心情是：开心到冒泡！'
      },
      2: {
        file: 'sticker-02-laugh.webp',
        name: '笑到拍桌',
        short: '大笑',
        alt: '紫发猫耳少女眯眼大笑，伸手指向前方，旁边有黄色和紫色的小符号',
        reply: '哈哈哈哈，你戳中了我的笑点！'
      },
      3: {
        file: 'sticker-03-calm.webp',
        name: '正在乖巧发呆',
        short: '发呆',
        alt: '紫发猫耳少女双手托着脸，安静地看着你',
        reply: '我就这样安安静静地看着你，等你来陪我玩。'
      },
      4: {
        file: 'sticker-04-cry.webp',
        name: '委屈巴巴',
        short: '委屈',
        alt: '紫发猫耳少女眼泪汪汪，抬起双手擦眼睛，脸颊旁飞着蓝色泪滴',
        reply: '呜……你点到了我最委屈的那一格。快摸摸头哄一下！'
      },
      5: {
        file: 'sticker-05-angry.webp',
        name: '气鼓鼓',
        short: '生气',
        alt: '紫发猫耳少女抱着手臂，鼓起脸生气，头上冒出红色生气符号和一团白色气',
        reply: '哼，我生气了！除非你夸我一句……或者两句。'
      },
      6: {
        file: 'sticker-06-think.webp',
        name: '认真思考中',
        short: '思考',
        alt: '紫发猫耳少女用手指点着下巴，半眯着眼思考，旁边有紫色问号',
        reply: '嗯……让我想想，今天到底该整点什么活呢？'
      },
      7: {
        file: 'sticker-07-shock.webp',
        name: '大吃一惊',
        short: '震惊',
        alt: '紫发猫耳少女瞪大眼睛、张着嘴，举起双手，旁边有黄色闪电和感叹号',
        reply: '诶？！发生了什么？我刚刚是不是走神了！'
      },
      8: {
        file: 'sticker-08-sleep.webp',
        name: '困困待机',
        short: '困困',
        alt: '紫发猫耳少女闭着眼睛打哈欠，抱着一只黑色猫咪玩偶，头顶飘着 zzz',
        reply: '呼……好困。先抱着小猫眯一会儿，有事就轻轻叫我。'
      },
      9: {
        file: 'sticker-09-ok.webp',
        name: '得意点赞',
        short: '得意',
        alt: '紫发猫耳少女眨眼微笑，竖起大拇指，身旁闪着金色星星',
        reply: '交给我吧！今天也要开开心心地整活。'
      }
    };

    var patLines = [
      '呜哇……再多摸两下也可以。',
      '唔，头发要被你揉乱啦……不过感觉很安心。',
      '叮！今日份好心情已到账，是你摸出来的。'
    ];
    var praiseLines = [
      '嘿嘿，被你这么一夸，我尾巴都要翘起来了。',
      '那当然——也不看看我是谁！开玩笑的，谢谢你呀。',
      '好耶！今天的自信值已经被你充满到 100% 了。'
    ];
    var feedLines = [
      { mood: 1, text: '哇，是小蛋糕！谢谢投喂，今天的甜度已经超标啦。' },
      { mood: 1, text: '啊呜一口——好吃！电量 +50%，心情 +100%。' },
      { mood: 2, text: '嘿嘿，再来一口……等等，你是不是想把我喂胖？' }
    ];
    var pokeLines = [
      { mood: 5, text: '戳我干嘛——哼！除非你拿一块小蛋糕来赔礼。' },
      { mood: 7, text: '哇啊！你吓我一跳！下次戳之前先打个招呼嘛。' },
      { mood: 4, text: '呜呜，你戳得我好痒……好啦好啦，我醒了。' }
    ];
    var chatLines = [
      { mood: 3, text: '今天也来陪我啦？想摸头、听我碎碎念，还是干脆一起挂机？' },
      { mood: 2, text: '我跟你说，我最近剪片子，剪到一半发现——原来最开始那版最好笑。' },
      { mood: 6, text: '最近在琢磨 VRC 改模：骨骼、权重、表情……每个都像在出题。' },
      { mood: 6, text: 'Unity 和 Blender 到底谁更难？我目前的答案是：都挺会让人忘记时间。' },
      { mood: 7, text: '突然想起来，昨天想到一个绝妙的脑洞，好像忘记记下来了！' },
      { mood: 5, text: '唔……最气的是导出到 99% 突然报错。你也遇到过这种事吗？' },
      { mood: 4, text: '有时候也会没灵感，对着时间线发呆。不过发完呆，还是要继续热爱生活。' },
      { mood: 8, text: '如果不知道聊什么，也没关系。我们可以就这样安静地待一会儿。' },
      { mood: 9, text: '总之，欢迎来我的小站！接下来想做什么？我都陪你。' }
    ];

    function pickOtherIndex(length, last) {
      if (length <= 1) return 0;
      var index;
      do { index = Math.floor(Math.random() * length); } while (index === last);
      return index;
    }

    function animateBuddy() {
      if (buddyFrame) {
        buddyFrame.classList.remove('is-popping');
        void buddyFrame.offsetWidth;
        buddyFrame.classList.add('is-popping');
      }
      if (buddyMessage) {
        buddyMessage.classList.remove('is-fresh');
        void buddyMessage.offsetWidth;
        buddyMessage.classList.add('is-fresh');
      }
    }

    function paintBuddy(mood, text, stateText) {
      var info = stickerInfo[mood] || stickerInfo[3];
      currentMood = stickerInfo[mood] ? mood : 3;
      buddySticker.src = 'assets/img/stickers/' + info.file;
      buddySticker.alt = info.alt;
      buddyMessage.textContent = text;
      buddyMoodName.textContent = info.name;
      buddyPanel.dataset.mood = String(currentMood);
      stickerButtons.forEach(function (button) {
        var active = Number(button.dataset.mood) === currentMood;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (typeof stateText === 'string') buddyState.textContent = stateText;
      animateBuddy();
    }

    function formatAway(ms) {
      var total = Math.max(0, Math.floor(ms / 1000));
      var h = Math.floor(total / 3600);
      var m = Math.floor((total % 3600) / 60);
      var s = total % 60;
      var mm = (m < 10 ? '0' : '') + m;
      var ss = (s < 10 ? '0' : '') + s;
      return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
    }

    function paintBuddyAwayClock() {
      if (!buddyAway) return;
      buddyState.textContent = '挂机中 · 已挂机 ' + formatAway(Date.now() - buddyAwayStart);
    }

    function stopBuddyAway() {
      if (!buddyAway) return;
      buddyAway = false;
      window.clearInterval(buddyAwayTimer);
      buddyAwayTimer = 0;
      buddyPanel.classList.remove('is-away');
      awayButton.setAttribute('aria-pressed', 'false');
      awayButton.setAttribute('title', '点一下开始挂机');
      awayLabel.textContent = '挂机';
      if (buddyLive) buddyLive.textContent = 'LIVE';
    }

    function startBuddyAway() {
      buddyAway = true;
      buddyAwayStart = Date.now();
      buddyPanel.classList.add('is-away');
      awayButton.setAttribute('aria-pressed', 'true');
      awayButton.setAttribute('title', '点一下叫醒我');
      awayLabel.textContent = '叫醒我';
      if (buddyLive) buddyLive.textContent = 'AWAY';
      paintBuddy(8, '好呀，你先去忙。我抱着小猫在这里等你回来。zzZ');
      paintBuddyAwayClock();
      window.clearInterval(buddyAwayTimer);
      buddyAwayTimer = window.setInterval(paintBuddyAwayClock, 1000);
    }

    buddyActions.forEach(function (button) {
      button.addEventListener('click', function () {
        var action = button.getAttribute('data-action');
        if (action === 'away') {
          if (buddyAway) {
            stopBuddyAway();
            paintBuddy(7, '诶——你回来啦！欢迎回来，刚刚有好好喝水吗？', '在线 · 欢迎回来');
          } else {
            startBuddyAway();
          }
          return;
        }
        if (buddyAway) stopBuddyAway();
        if (action === 'pat') {
          lastPat = pickOtherIndex(patLines.length, lastPat);
          paintBuddy(1, patLines[lastPat], '在线 · 被摸头了');
        } else if (action === 'praise') {
          lastPraise = pickOtherIndex(praiseLines.length, lastPraise);
          paintBuddy(9, praiseLines[lastPraise], '在线 · 自信满满');
        } else if (action === 'feed') {
          lastFeed = pickOtherIndex(feedLines.length, lastFeed);
          var snack = feedLines[lastFeed];
          paintBuddy(snack.mood, snack.text, '在线 · 被投喂了');
        } else if (action === 'poke') {
          lastPoke = pickOtherIndex(pokeLines.length, lastPoke);
          var poke = pokeLines[lastPoke];
          paintBuddy(poke.mood, poke.text, '在线 · 被戳了一下');
        } else if (action === 'chat') {
          lastChat = pickOtherIndex(chatLines.length, lastChat);
          var line = chatLines[lastChat];
          paintBuddy(line.mood, line.text, '在线 · 正在聊天');
        }
      });
    });

    stickerButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        if (buddyAway) stopBuddyAway();
        var mood = Number(button.getAttribute('data-mood'));
        var info = stickerInfo[mood];
        if (!info) return;
        paintBuddy(mood, info.reply, '在线 · 换上了「' + info.short + '」表情');
      });
    });
  }

  /* ----------------------------------------------------------------------
     时光刻度：下一次日出 / 日落的圆环倒计时 + 同款圆环的专注计时
     日出日落用本地天文公式估算，不请求外部接口；只显示“下一次”。
     ---------------------------------------------------------------------- */
  var clockPanel = document.getElementById('clockPanel');
  if (clockPanel) {
    var dialProgress = document.getElementById('dialProgress');
    var dialIcon = document.getElementById('dialIcon');
    var dialLabel = document.getElementById('dialLabel');
    var dialTime = document.getElementById('dialTime');
    var dialTarget = document.getElementById('dialTarget');
    var dialNote = document.getElementById('dialNote');
    var localClock = document.getElementById('localClock');
    var localDate = document.getElementById('localDate');
    var dayProgress = document.getElementById('dayProgress');
    var dayPhase = document.getElementById('dayPhase');
    var clockFootnote = document.getElementById('clockFootnote');
    var sunControls = document.getElementById('sunControls');
    var focusControls = document.getElementById('focusControls');
    var sunCity = document.getElementById('sunCity');
    var geoButton = document.getElementById('geoButton');
    var geoLabel = document.getElementById('geoLabel');
    var modeButtons = Array.prototype.slice.call(document.querySelectorAll('.clock-mode'));
    var focusPresetButtons = Array.prototype.slice.call(document.querySelectorAll('[data-focus-min]'));
    var focusStart = document.getElementById('focusStart');
    var focusReset = document.getElementById('focusReset');

    var RAD = Math.PI / 180;
    var DAY_MS = 86400000;
    var J1970 = 2440588;
    var J2000 = 2451545;
    var DIAL_RADIUS = 95;
    var DIAL_CIRC = 2 * Math.PI * DIAL_RADIUS;
    var clockMode = 'sun';
    var focusMinutes = 25;
    var focusTotal = focusMinutes * 60000;
    var focusRemaining = focusTotal;
    var focusRunning = false;
    var focusEndAt = 0;

    var CITIES = {
      shanghai: { name: '上海', lat: 31.2304, lon: 121.4737, tz: 'Asia/Shanghai' },
      beijing: { name: '北京', lat: 39.9042, lon: 116.4074, tz: 'Asia/Shanghai' },
      guangzhou: { name: '广州', lat: 23.1291, lon: 113.2644, tz: 'Asia/Shanghai' },
      chengdu: { name: '成都', lat: 30.5728, lon: 104.0668, tz: 'Asia/Shanghai' },
      harbin: { name: '哈尔滨', lat: 45.8038, lon: 126.5349, tz: 'Asia/Shanghai' },
      urumqi: { name: '乌鲁木齐', lat: 43.8256, lon: 87.6168, tz: 'Asia/Shanghai' },
      hongkong: { name: '香港', lat: 22.3193, lon: 114.1694, tz: 'Asia/Hong_Kong' },
      taipei: { name: '台北', lat: 25.033, lon: 121.5654, tz: 'Asia/Taipei' },
      tokyo: { name: '东京', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
      seoul: { name: '首尔', lat: 37.5665, lon: 126.978, tz: 'Asia/Seoul' },
      singapore: { name: '新加坡', lat: 1.3521, lon: 103.8198, tz: 'Asia/Singapore' },
      sydney: { name: '悉尼', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
      london: { name: '伦敦', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' },
      paris: { name: '巴黎', lat: 48.8566, lon: 2.3522, tz: 'Europe/Paris' },
      newyork: { name: '纽约', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
      losangeles: { name: '洛杉矶', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' }
    };
    var CITY_BY_TZ = {
      'Asia/Shanghai': 'shanghai', 'Asia/Chongqing': 'chengdu', 'Asia/Harbin': 'harbin',
      'Asia/Urumqi': 'urumqi', 'Asia/Hong_Kong': 'hongkong', 'Asia/Macau': 'hongkong',
      'Asia/Taipei': 'taipei', 'Asia/Tokyo': 'tokyo', 'Asia/Seoul': 'seoul',
      'Asia/Singapore': 'singapore', 'Asia/Kuala_Lumpur': 'singapore',
      'Australia/Sydney': 'sydney', 'Australia/Melbourne': 'sydney',
      'Europe/London': 'london', 'Europe/Dublin': 'london',
      'Europe/Paris': 'paris', 'Europe/Berlin': 'paris', 'Europe/Madrid': 'paris',
      'Europe/Rome': 'paris', 'Europe/Amsterdam': 'paris',
      'America/New_York': 'newyork', 'America/Toronto': 'newyork',
      'America/Los_Angeles': 'losangeles', 'America/Vancouver': 'losangeles'
    };

    var browserTZ = 'Asia/Shanghai';
    try { browserTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || browserTZ; } catch (error) { /* 用默认时区 */ }

    var citySetting = storage.get('ender-lantern-city') || 'auto';
    if (citySetting === '__geo' || (citySetting !== 'auto' && !CITIES[citySetting])) citySetting = 'auto';
    var geoCity = null;
    if (sunCity) sunCity.value = citySetting;

    function getActiveCity() {
      if (citySetting === '__geo' && geoCity) return geoCity;
      if (citySetting !== 'auto' && CITIES[citySetting]) {
        var picked = CITIES[citySetting];
        return { name: picked.name, lat: picked.lat, lon: picked.lon, tz: picked.tz };
      }
      var tzKey = CITY_BY_TZ[browserTZ];
      var base = CITIES[tzKey || 'shanghai'];
      return { name: base.name + (tzKey ? '' : ' · 默认'), lat: base.lat, lon: base.lon, tz: browserTZ, auto: true };
    }

    var clockFormatters = {};
    var dateFormatters = {};
    function zonedParts(date, tz) {
      var formatter = clockFormatters[tz];
      if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-GB', {
          timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
        });
        clockFormatters[tz] = formatter;
      }
      var parts = formatter.formatToParts(date);
      var value = {};
      parts.forEach(function (part) { if (part.type !== 'literal') value[part.type] = part.value; });
      var hour = value.hour === '24' ? '00' : value.hour;
      return {
        y: Number(value.year), m: Number(value.month), d: Number(value.day),
        hh: hour, mm: value.minute, ss: value.second,
        key: value.year + '-' + value.month + '-' + value.day
      };
    }
    function chineseDate(date, tz) {
      var formatter = dateFormatters[tz];
      if (!formatter) {
        formatter = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, month: 'long', day: 'numeric', weekday: 'long' });
        dateFormatters[tz] = formatter;
      }
      var parts = formatter.formatToParts(date);
      var value = {};
      parts.forEach(function (part) { if (part.type !== 'literal') value[part.type] = part.value; });
      return value.month + '月' + value.day + '日 · ' + value.weekday;
    }

    /* 经典 SunCalc 的太阳位置公式（BSD 许可算法），只取日出与日落。 */
    function toJulian(date) { return date.valueOf() / DAY_MS - 0.5 + J1970; }
    function fromJulian(j) { return new Date((j + 0.5 - J1970) * DAY_MS); }
    function toSolarDays(date) { return toJulian(date) - J2000; }
    function solarMeanAnomaly(d) { return RAD * (357.5291 + 0.98560028 * d); }
    function eclipticLongitude(M) {
      var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
      var P = RAD * 102.9372;
      return M + C + P + Math.PI;
    }
    function solarDeclination(l) { var e = RAD * 23.4397; return Math.asin(Math.sin(e) * Math.sin(l)); }
    function siderealTime(d, lw) { return RAD * (280.16 + 360.9856235 * d) - lw; }
    function hourAngle(h, phi, dec) {
      var cosine = (Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
      cosine = Math.max(-1, Math.min(1, cosine));
      return Math.acos(cosine);
    }
    function julianCycle(d, lw) { return Math.round(d - 0.0009 - lw / (2 * Math.PI)); }
    function approxTransit(Ht, lw, n) { return 0.0009 + (Ht + lw) / (2 * Math.PI) + n; }
    function solarTransitJ(ds, M, L) { return J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L); }
    function getSunTimes(date, lat, lon) {
      var lw = RAD * -lon;
      var phi = RAD * lat;
      var d = toSolarDays(date);
      var n = julianCycle(d, lw);
      var ds = approxTransit(0, lw, n);
      var M = solarMeanAnomaly(ds);
      var L = eclipticLongitude(M);
      var dec = solarDeclination(L);
      var Jnoon = solarTransitJ(ds, M, L);
      var h0 = RAD * -0.833;
      var w = hourAngle(h0, phi, dec);
      var a = approxTransit(w, lw, n);
      var Jset = solarTransitJ(a, M, L);
      var Jrise = Jnoon - (Jset - Jnoon);
      return { sunrise: fromJulian(Jrise), sunset: fromJulian(Jset) };
    }
    function getNextSunEvent(now, city) {
      var events = [];
      for (var offset = -2; offset <= 2; offset += 1) {
        var times = getSunTimes(new Date(now.getTime() + offset * DAY_MS), city.lat, city.lon);
        if (isFinite(times.sunrise.getTime())) events.push({ type: 'sunrise', time: times.sunrise });
        if (isFinite(times.sunset.getTime())) events.push({ type: 'sunset', time: times.sunset });
      }
      events.sort(function (a, b) { return a.time.getTime() - b.time.getTime(); });
      var unique = [];
      events.forEach(function (event) {
        if (!unique.length || Math.abs(event.time.getTime() - unique[unique.length - 1].time.getTime()) > 120000) unique.push(event);
      });
      var nextIndex = -1;
      for (var i = 0; i < unique.length; i += 1) {
        if (unique[i].time.getTime() > now.getTime()) { nextIndex = i; break; }
      }
      if (nextIndex < 1) return null;
      return { prev: unique[nextIndex - 1], next: unique[nextIndex] };
    }

    var iconMarkup = {
      sunrise: '<svg viewBox="0 0 24 24"><path d="M4 18h16M7.2 18a4.8 4.8 0 0 1 9.6 0M12 12V4.5m0 0L9.5 7M12 4.5 14.5 7M5.8 12H8m8 0h2.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      sunset: '<svg viewBox="0 0 24 24"><path d="M4 18h16M7.2 18a4.8 4.8 0 0 1 9.6 0M12 4v7.5m0 0L9.5 9M12 11.5 14.5 9M5.8 12H8m8 0h2.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      focus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.2" r="7.1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 9v4.6l3 1.9M9.2 3h5.6M12 3v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    };
    function setDialIcon(kind) {
      if (dialIcon && dialIcon.getAttribute('data-kind') !== kind) {
        dialIcon.setAttribute('data-kind', kind);
        dialIcon.innerHTML = iconMarkup[kind] || iconMarkup.focus;
      }
    }
    function setText(element, text) {
      if (element && element.textContent !== text) element.textContent = text;
    }
    function pad2(number) { return (number < 10 ? '0' : '') + number; }
    function formatDuration(ms) {
      var total = Math.max(0, Math.ceil(ms / 1000));
      return pad2(Math.floor(total / 3600)) + ':' + pad2(Math.floor((total % 3600) / 60)) + ':' + pad2(total % 60);
    }
    function setRing(fraction) {
      var value = Math.max(0, Math.min(1, fraction));
      dialProgress.style.strokeDashoffset = (DIAL_CIRC * (1 - value)).toFixed(2);
    }
    function formatTargetLabel(eventTime, now, tz) {
      var target = zonedParts(eventTime, tz);
      var current = zonedParts(now, tz);
      var difference = Math.round((Date.UTC(target.y, target.m - 1, target.d) - Date.UTC(current.y, current.m - 1, current.d)) / DAY_MS);
      var dayText = difference === 0 ? '今天' : difference === 1 ? '明天' : target.m + '月' + target.d + '日';
      return dayText + ' ' + target.hh + ':' + target.mm;
    }
    function phaseName(secondsOfDay) {
      if (secondsOfDay < 5 * 3600) return '夜深了';
      if (secondsOfDay < 8 * 3600) return '清晨';
      if (secondsOfDay < 11 * 3600) return '上午';
      if (secondsOfDay < 14 * 3600) return '午后';
      if (secondsOfDay < 17 * 3600) return '下午';
      if (secondsOfDay < 19 * 3600) return '傍晚';
      if (secondsOfDay < 23 * 3600) return '夜晚';
      return '夜深了';
    }

    dialProgress.style.strokeDasharray = DIAL_CIRC.toFixed(2);

    function updateFocusButtons() {
      focusPresetButtons.forEach(function (button) {
        var active = Number(button.getAttribute('data-focus-min')) === focusMinutes;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
        button.disabled = focusRunning;
      });
    }
    function finishFocus() {
      if (!focusRunning) return;
      focusRunning = false;
      focusRemaining = 0;
      focusEndAt = 0;
      if (focusStart) focusStart.textContent = '再来一轮';
      clockPanel.classList.add('is-finished');
      updateFocusButtons();
      showToast('这一段专注完成啦。喝口水，伸个懒腰吧。', 4200);
    }
    function startOrPauseFocus() {
      if (focusRunning) {
        focusRemaining = Math.max(0, focusEndAt - Date.now());
        focusRunning = false;
        focusEndAt = 0;
        if (focusStart) focusStart.textContent = focusRemaining > 0 ? '继续专注' : '再来一轮';
      } else {
        if (focusRemaining <= 0) focusRemaining = focusTotal;
        focusRunning = true;
        focusEndAt = Date.now() + focusRemaining;
        clockPanel.classList.remove('is-finished');
        if (focusStart) focusStart.textContent = '暂停一下';
      }
      updateFocusButtons();
      renderClock(true);
    }
    function resetFocus() {
      focusRunning = false;
      focusEndAt = 0;
      focusRemaining = focusTotal;
      clockPanel.classList.remove('is-finished');
      if (focusStart) focusStart.textContent = '开始专注';
      updateFocusButtons();
      renderClock(true);
    }
    function setClockMode(mode) {
      clockMode = mode === 'focus' ? 'focus' : 'sun';
      clockPanel.dataset.clockMode = clockMode;
      modeButtons.forEach(function (button) {
        var active = button.getAttribute('data-clock-mode') === clockMode;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (sunControls) sunControls.hidden = clockMode !== 'sun';
      if (focusControls) focusControls.hidden = clockMode !== 'focus';
      if (clockFootnote) clockFootnote.textContent = clockMode === 'sun'
        ? '日出日落按经纬度估算，时间为所选城市的当地时钟。'
        : '专注结束时会弹一张小纸条，不响铃。';
      renderClock(true);
    }

    function renderClock(force) {
      var nowMs = Date.now();
      if (focusRunning && nowMs >= focusEndAt) finishFocus();
      var now = new Date(nowMs);
      var city = getActiveCity();
      var parts = zonedParts(now, city.tz);
      setText(localClock, parts.hh + ':' + parts.mm + ':' + parts.ss);
      setText(localDate, chineseDate(now, city.tz));
      var secondsOfDay = Number(parts.hh) * 3600 + Number(parts.mm) * 60 + Number(parts.ss);
      setText(dayProgress, Math.min(99, Math.floor(secondsOfDay / 864)) + '%');
      setText(dayPhase, phaseName(secondsOfDay));

      if (clockMode === 'sun') {
        var events = getNextSunEvent(now, city);
        if (!events) {
          setDialIcon('sunset');
          setText(dialLabel, '暂时算不出这里的日落');
          setText(dialTime, '--:--:--');
          setText(dialTarget, '换一座城市试试');
          setText(dialNote, city.name + ' · 这个纬度今天有点特别。');
          setRing(0);
          return;
        }
        var next = events.next;
        var difference = Math.max(0, next.time.getTime() - nowMs);
        var interval = Math.max(1, next.time.getTime() - events.prev.time.getTime());
        var remaining = difference / interval;
        var isSunrise = next.type === 'sunrise';
        setDialIcon(next.type);
        setText(dialLabel, isSunrise ? '距离下一次日出' : '距离下一次日落');
        setText(dialTime, formatDuration(difference));
        setText(dialTarget, formatTargetLabel(next.time, now, city.tz));
        var phrase;
        if (difference < 3600000) {
          phrase = isSunrise ? '天快亮了，再等一小会儿。' : '太阳快落山了，今天辛苦啦。';
        } else {
          phrase = isSunrise ? '夜色还在，灯替你亮着。' : '天还亮着，慢慢来。';
        }
        setText(dialNote, city.name + ' · ' + phrase);
        setRing(remaining);
      } else {
        var remainMs = focusRunning ? Math.max(0, focusEndAt - nowMs) : focusRemaining;
        if (!focusRunning && remainMs <= 0) remainMs = 0;
        var totalSeconds = Math.ceil(remainMs / 1000);
        setDialIcon('focus');
        setRing(focusTotal > 0 ? remainMs / focusTotal : 0);
        setText(dialTime, pad2(Math.floor(totalSeconds / 60)) + ':' + pad2(totalSeconds % 60));
        if (focusRunning) {
          setText(dialLabel, '距离这一段结束');
          setText(dialTarget, '专注 ' + focusMinutes + ' 分钟 · 先不急着看手机');
          setText(dialNote, '专注模式进行中，先把这一小段做好。');
        } else if (remainMs <= 0) {
          setText(dialLabel, '这一段完成啦');
          setText(dialTarget, '喝口水，伸个懒腰，再开始下一段');
          setText(dialNote, '这一段完成啦。喝口水，夸夸自己。');
        } else {
          setText(dialLabel, '专注一小会儿');
          setText(dialTarget, '专注 ' + focusMinutes + ' 分钟 · 准备好了就开始');
          setText(dialNote, focusRemaining < focusTotal ? '计时暂停中，想继续的时候再按一下。' : '选好时长，点一下「开始专注」就好。');
        }
      }
    }

    modeButtons.forEach(function (button) {
      button.addEventListener('click', function () { setClockMode(button.getAttribute('data-clock-mode')); });
    });
    focusPresetButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        if (focusRunning) return;
        focusMinutes = Number(button.getAttribute('data-focus-min')) || 25;
        focusTotal = focusMinutes * 60000;
        focusRemaining = focusTotal;
        focusEndAt = 0;
        clockPanel.classList.remove('is-finished');
        if (focusStart) focusStart.textContent = '开始专注';
        updateFocusButtons();
        renderClock(true);
      });
    });
    if (focusStart) focusStart.addEventListener('click', startOrPauseFocus);
    if (focusReset) focusReset.addEventListener('click', resetFocus);
    if (sunCity) {
      sunCity.addEventListener('change', function () {
        citySetting = sunCity.value;
        if (citySetting === '__geo' && !geoCity) citySetting = 'auto';
        storage.set('ender-lantern-city', citySetting === '__geo' ? 'auto' : citySetting);
        renderClock(true);
      });
    }
    if (geoButton && geoLabel) {
      geoButton.addEventListener('click', function () {
        if (!navigator.geolocation) {
          showToast('这个浏览器现在拿不到定位，可以先在列表里选一座城市。', 3600);
          return;
        }
        geoButton.disabled = true;
        geoLabel.textContent = '定位中…';
        navigator.geolocation.getCurrentPosition(function (position) {
          geoCity = {
            name: '我的位置',
            lat: position.coords.latitude,
            lon: position.coords.longitude,
            tz: browserTZ
          };
          var option = sunCity.querySelector('option[value="__geo"]');
          if (!option) {
            option = document.createElement('option');
            option.value = '__geo';
            sunCity.appendChild(option);
          }
          option.textContent = '我的位置';
          sunCity.value = '__geo';
          citySetting = '__geo';
          storage.set('ender-lantern-city', 'auto');
          geoButton.disabled = false;
          geoLabel.textContent = '用我的位置';
          showToast('已经按你的位置计算天色啦。', 2600);
          renderClock(true);
        }, function () {
          geoButton.disabled = false;
          geoLabel.textContent = '用我的位置';
          showToast('没拿到位置，先继续用城市列表吧。', 3200);
        }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
      });
    }

    updateFocusButtons();
    setClockMode('sun');
    window.setInterval(function () { renderClock(false); }, 250);
  }

  /* ----------------------------------------------------------------------
     歇一会儿：今日签、呼吸练习、留一盏本地小灯
     ---------------------------------------------------------------------- */
  var playSection = document.getElementById('play');
  if (playSection) {
    /* 今日签 */
    var fortuneDeck = [
      { good: '理直气壮地摸十分钟鱼', bad: '为还没发生的事内耗', note: '灵感常常在放松的时候才肯敲门。' },
      { good: '整点新活', bad: '反复改到第十版', note: '完成比完美更重要，先发出去再说。' },
      { good: '喝一大口热水', bad: '跟时间线死磕', note: '卡住的时候，离开屏幕五分钟。' },
      { good: '夸夸今天的自己', bad: '拿别人的进度惩罚自己', note: '你有自己的时区，不必赶别人的车。' },
      { good: '早点钻进被窝', bad: '再刷最后五分钟', note: '明天醒来的你，会感谢今晚放下的手机。' },
      { good: '改一个模型', bad: '忘记保存', note: '慢工出细活，Ctrl+S 也要勤快。' },
      { good: '和朋友挂机', bad: '一个人硬扛', note: '休息不是偷懒，是给灯添一点油。' },
      { good: '吃点甜的', bad: '空着肚子较劲', note: '先照顾好身体，再照顾梦想。' },
      { good: '看一场雨', bad: '把心事都憋着', note: '雨会停，灵感会来。' }
    ];
    var fortuneButton = document.getElementById('fortuneButton');
    var fortuneFront = document.getElementById('fortuneFront');
    var fortuneBack = document.getElementById('fortuneBack');
    var fortuneDate = document.getElementById('fortuneDate');
    var fortuneGood = document.getElementById('fortuneGood');
    var fortuneBad = document.getElementById('fortuneBad');
    var fortuneNote = document.getElementById('fortuneNote');
    var fortuneLive = document.getElementById('fortuneLive');
    var FORTUNE_KEY = 'ender-lantern-fortune-v1';
    var fortuneOpen = false;
    var fortuneIndex = -1;
    var fortuneSavedDate = '';

    function twoDigits(number) { return (number < 10 ? '0' : '') + number; }
    function fortuneDayKey() {
      var date = new Date();
      return date.getFullYear() + '-' + twoDigits(date.getMonth() + 1) + '-' + twoDigits(date.getDate());
    }
    function pickOtherFortune(length, last) {
      var index;
      do { index = Math.floor(Math.random() * length); } while (length > 1 && index === last);
      return index;
    }
    function paintFortune(index) {
      var item = fortuneDeck[index];
      var date = new Date();
      if (fortuneDate) fortuneDate.textContent = (date.getMonth() + 1) + '月' + date.getDate() + '日';
      if (fortuneGood) fortuneGood.textContent = item.good;
      if (fortuneBad) fortuneBad.textContent = item.bad;
      if (fortuneNote) fortuneNote.textContent = item.note;
      if (fortuneLive) fortuneLive.textContent = '今日签：宜' + item.good + '；忌' + item.bad + '。' + item.note;
    }
    function flipFortune(instant) {
      if (!fortuneButton) return;
      if (instant) fortuneButton.classList.add('no-transition');
      fortuneButton.classList.add('is-flipped');
      fortuneFront.setAttribute('aria-hidden', 'true');
      fortuneBack.setAttribute('aria-hidden', 'false');
      fortuneOpen = true;
      if (instant) {
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () { fortuneButton.classList.remove('no-transition'); });
        });
      }
    }
    if (fortuneButton && fortuneFront && fortuneBack) {
      var savedFortune = null;
      try { savedFortune = JSON.parse(storage.get(FORTUNE_KEY) || 'null'); } catch (error) { savedFortune = null; }
      if (savedFortune && savedFortune.date === fortuneDayKey() && typeof savedFortune.index === 'number' && savedFortune.index >= 0 && savedFortune.index < fortuneDeck.length) {
        fortuneIndex = savedFortune.index;
        fortuneSavedDate = savedFortune.date;
        paintFortune(fortuneIndex);
        flipFortune(true);
      }
      fortuneButton.addEventListener('click', function () {
        var today = fortuneDayKey();
        var previous = fortuneOpen && fortuneSavedDate === today ? fortuneIndex : -1;
        fortuneIndex = pickOtherFortune(fortuneDeck.length, previous);
        fortuneSavedDate = today;
        paintFortune(fortuneIndex);
        storage.set(FORTUNE_KEY, JSON.stringify({ date: today, index: fortuneIndex }));
        flipFortune(false);
      });
    }

    /* 呼吸练习 */
    var breatheStage = document.getElementById('breatheStage');
    var breatheOrb = document.getElementById('breatheOrb');
    var breathePhase = document.getElementById('breathePhase');
    var breatheSub = document.getElementById('breatheSub');
    var breatheNote = document.getElementById('breatheNote');
    var breatheButton = document.getElementById('breatheButton');
    if (breatheButton && breatheStage && breatheOrb) {
      var breathePhases = [
        { id: 'in', label: '吸气', seconds: 4 },
        { id: 'hold', label: '屏住', seconds: 2 },
        { id: 'out', label: '呼气', seconds: 6 }
      ];
      var BREATHE_ROUNDS = 3;
      var breatheRunning = false;
      var breatheRound = 1;
      var breatheStep = 0;
      var breatheTimer = 0;
      var breatheIdleNote = breatheNote ? breatheNote.textContent : '';

      function clearBreatheTimer() {
        if (breatheTimer) window.clearTimeout(breatheTimer);
        breatheTimer = 0;
      }
      function resetBreathe() {
        breatheRunning = false;
        clearBreatheTimer();
        breatheStage.dataset.phase = 'idle';
        breatheOrb.style.setProperty('--breathe-dur', '1.2s');
        if (breathePhase) breathePhase.textContent = '慢慢来';
        if (breatheSub) breatheSub.textContent = '跟着圆圈，一吸一呼';
        if (breatheNote) breatheNote.textContent = breatheIdleNote;
        breatheButton.setAttribute('aria-pressed', 'false');
        breatheButton.textContent = '开始呼吸';
      }
      function finishBreathe() {
        breatheRunning = false;
        clearBreatheTimer();
        breatheStage.dataset.phase = 'idle';
        breatheOrb.style.setProperty('--breathe-dur', '1.2s');
        if (breathePhase) breathePhase.textContent = '呼——完成啦';
        if (breatheSub) breatheSub.textContent = BREATHE_ROUNDS + ' 轮结束 · 今天也辛苦啦';
        if (breatheNote) breatheNote.textContent = '感觉怎么样？喝口水，再回去忙吧。';
        breatheButton.setAttribute('aria-pressed', 'false');
        breatheButton.textContent = '再来一轮';
      }
      function runBreatheStep() {
        if (!breatheRunning) return;
        var phase = breathePhases[breatheStep];
        breatheStage.dataset.phase = phase.id;
        breatheOrb.style.setProperty('--breathe-dur', phase.seconds + 's');
        if (breathePhase) breathePhase.textContent = phase.label;
        if (breatheSub) breatheSub.textContent = '第 ' + breatheRound + ' / ' + BREATHE_ROUNDS + ' 轮 · ' + phase.seconds + ' 秒';
        breatheTimer = window.setTimeout(function () {
          breatheStep += 1;
          if (breatheStep >= breathePhases.length) {
            breatheStep = 0;
            breatheRound += 1;
            if (breatheRound > BREATHE_ROUNDS) {
              finishBreathe();
              return;
            }
          }
          runBreatheStep();
        }, phase.seconds * 1000);
      }
      breatheButton.addEventListener('click', function () {
        if (breatheRunning) {
          resetBreathe();
          return;
        }
        breatheRunning = true;
        breatheRound = 1;
        breatheStep = 0;
        breatheButton.setAttribute('aria-pressed', 'true');
        breatheButton.textContent = '停一下';
        if (breatheNote) breatheNote.textContent = '跟着圆圈就好，不用做得完美。';
        runBreatheStep();
      });
    }

    /* 小灯留言墙：只存 localStorage，不上传 */
    var lanternForm = document.getElementById('lanternForm');
    var lanternInput = document.getElementById('lanternInput');
    var lanternList = document.getElementById('lanternList');
    var lanternEmpty = document.getElementById('lanternEmpty');
    var lanternCount = document.getElementById('lanternCount');
    var lanternSky = document.getElementById('lanternSky');
    var LANTERN_KEY = 'ender-lantern-wishes-v1';
    var LANTERN_COLORS = ['amber', 'violet', 'blue'];
    var LANTERN_MAX = 8;

    function loadLanterns() {
      var raw = storage.get(LANTERN_KEY);
      if (!raw) return [];
      try {
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(function (item) {
          return item && typeof item.text === 'string' && item.text.trim() && LANTERN_COLORS.indexOf(item.color) !== -1;
        }).slice(0, LANTERN_MAX).map(function (item) {
          return { text: item.text.trim().slice(0, 32), color: item.color };
        });
      } catch (error) {
        return [];
      }
    }
    function saveLanterns(list) { storage.set(LANTERN_KEY, JSON.stringify(list)); }
    function renderLanterns(list, freshIndex) {
      if (!lanternList) return;
      lanternList.textContent = '';
      list.forEach(function (wish, index) {
        var item = document.createElement('li');
        item.className = 'lantern-item lantern-item--' + wish.color + (index === freshIndex ? ' is-new' : '');
        var text = document.createElement('span');
        text.className = 'lantern-text';
        text.textContent = wish.text;
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'lantern-remove';
        remove.setAttribute('aria-label', '取下这盏灯：' + wish.text);
        remove.textContent = '×';
        remove.addEventListener('click', function () {
          var next = list.filter(function (_, wishIndex) { return wishIndex !== index; });
          saveLanterns(next);
          renderLanterns(next, -1);
          showToast('这盏灯已经取下来了。', 1800);
          if (lanternInput) lanternInput.focus();
        });
        item.appendChild(text);
        item.appendChild(remove);
        lanternList.appendChild(item);
      });
      if (lanternEmpty) lanternEmpty.hidden = list.length > 0;
      if (lanternCount) {
        lanternCount.textContent = list.length + ' / ' + LANTERN_MAX;
        lanternCount.classList.toggle('is-full', list.length >= LANTERN_MAX);
      }
      if (lanternSky) lanternSky.scrollTop = lanternSky.scrollHeight;
    }
    if (lanternForm && lanternInput && lanternList) {
      var savedLanterns = loadLanterns();
      renderLanterns(savedLanterns, -1);
      lanternForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var text = lanternInput.value.replace(/\s+/g, ' ').trim().slice(0, 32);
        if (!text) {
          showToast('先写一句想留下的话吧。', 2200);
          lanternInput.focus();
          return;
        }
        var current = loadLanterns();
        if (current.length >= LANTERN_MAX) {
          showToast('夜空已经挂满 8 盏灯啦，先取下一盏吧。', 3000);
          lanternInput.focus();
          return;
        }
        var checked = lanternForm.querySelector('input[name="lanternColor"]:checked');
        var color = checked && LANTERN_COLORS.indexOf(checked.value) !== -1 ? checked.value : 'amber';
        current.push({ text: text, color: color });
        saveLanterns(current);
        lanternInput.value = '';
        renderLanterns(current, current.length - 1);
        lanternInput.focus();
        showToast('灯挂上去了，今晚好梦。', 2200);
      });
    }
  }

  /* ----------------------------------------------------------------------
     复制邮箱：Clipboard API 不可用或被 file:// 限制时退回到选区复制
     ---------------------------------------------------------------------- */
  var copyEmail = document.getElementById('copyEmail');
  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var succeeded = false;
    try { succeeded = document.execCommand('copy'); } catch (error) { succeeded = false; }
    document.body.removeChild(area);
    return succeeded;
  }

  if (copyEmail) {
    copyEmail.addEventListener('click', function () {
      var email = copyEmail.getAttribute('data-email') || 'contact@dotel.top';
      function onCopied() { showToast('邮箱已复制，去写封信吧。'); }
      function onFailed() { showToast('邮箱是 ' + email + '，也可以手动复制。', 3600); }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(email).then(onCopied).catch(function () {
          if (legacyCopy(email)) onCopied(); else onFailed();
        });
      } else if (legacyCopy(email)) {
        onCopied();
      } else {
        onFailed();
      }
    });
  }

  /* ----------------------------------------------------------------------
     小细节
     ---------------------------------------------------------------------- */
  Array.prototype.forEach.call(document.querySelectorAll('.js-year'), function (year) {
    year.textContent = String(new Date().getFullYear());
  });
})();
