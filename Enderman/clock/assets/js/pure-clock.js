(function () {
  'use strict';

  function byId(id) { return document.getElementById(id); }
  function setText(element, text) { if (element && element.textContent !== text) element.textContent = text; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function finite(n) { return typeof n === 'number' && isFinite(n); }
  function safeParse(text) { try { return JSON.parse(text); } catch (error) { return null; } }
  var DAY_MS = 86400000;

  var storage = {
    get: function (key) { try { return window.localStorage.getItem(key); } catch (error) { return null; } },
    set: function (key, value) { try { window.localStorage.setItem(key, value); return true; } catch (error) { return false; } }
  };
  var K = { bg: 'lamp-clock-bg-v1', sync: 'lamp-clock-sync-v1' };

  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var browserTZ = 'Asia/Shanghai';
  try { browserTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || browserTZ; } catch (error) { /* 用默认时区 */ }

  var el = {
    greeting: byId('pureGreeting'), hm: byId('pureHM'), sec: byId('pureSec'), date: byId('pureDate'),
    syncLine: byId('pureSyncLine'), syncText: byId('pureSyncText'), syncBtn: byId('pureSyncBtn'), toast: byId('pureToast'),
    themeColor: byId('themeColor'), fullscreen: byId('pureFullscreen'),
    bgChoices: Array.prototype.slice.call(document.querySelectorAll('[data-pure-bg]'))
  };
  var progress = {
    day: { value: byId('todayValue'), track: byId('todayTrack'), bar: byId('todayBar'), note: byId('todayNote') },
    week: { value: byId('weekValue'), track: byId('weekTrack'), bar: byId('weekBar'), note: byId('weekNote') },
    month: { value: byId('monthValue'), track: byId('monthTrack'), bar: byId('monthBar'), note: byId('monthNote') },
    year: { value: byId('yearValue'), track: byId('yearTrack'), bar: byId('yearBar'), note: byId('yearNote') },
    sky: { value: byId('skyValue'), track: byId('skyTrack'), bar: byId('skyBar'), note: byId('skyNote') }
  };
  var state = {
    bg: document.documentElement.getAttribute('data-bg') === 'black' ? 'black' : 'scene',
    clockOffset: 0,
    sync: null,
    syncing: false,
    syncError: false,
    lastSyncAttemptAt: 0,
    lastSyncPaint: 0,
    ipLocation: null,
    ipBusy: false,
    lastIpAttemptAt: 0,
    sunCache: null,
    lastSecond: '',
    lastDay: '',
    lastHour: -1,
    lastMinuteKey: -1,
    tickTimer: 0,
    toastTimer: 0,
    progressState: {}
  };

  function getNow() { return Date.now() + state.clockOffset; }
  function perfNow() { return window.performance && window.performance.now ? window.performance.now() : Date.now(); }
  function showToast(text, ms) {
    if (!el.toast) return;
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    el.toast.textContent = text;
    el.toast.hidden = false;
    state.toastTimer = window.setTimeout(function () { el.toast.hidden = true; state.toastTimer = 0; }, ms || 2600);
  }

  /* ----- 背景：与主时钟共用同一个偏好；纯黑时不绘制也不请求那张图 ----- */
  function applyBackground(bg, persist) {
    state.bg = bg === 'black' ? 'black' : 'scene';
    document.documentElement.setAttribute('data-bg', state.bg);
    el.bgChoices.forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-pure-bg') === state.bg ? 'true' : 'false');
    });
    if (el.themeColor) el.themeColor.setAttribute('content', state.bg === 'black' ? '#000000' : '#090a1b');
    if (persist) storage.set(K.bg, state.bg);
  }
  el.bgChoices.forEach(function (button) {
    button.addEventListener('click', function () {
      var bg = button.getAttribute('data-pure-bg');
      if (bg === state.bg) return;
      applyBackground(bg, true);
      showToast(bg === 'black' ? '已换成纯黑：不再绘制也不下载雨夜图。' : '已换成朦胧雨夜：一张约 2 KB 的预模糊小图。');
    });
  });
  applyBackground(state.bg, false);

  /* ----- 全屏 ----- */
  var docElement = document.documentElement;
  var requestFs = docElement.requestFullscreen || docElement.webkitRequestFullscreen;
  var exitFs = document.exitFullscreen || document.webkitExitFullscreen;
  function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function paintFullscreen() {
    if (!el.fullscreen) return;
    el.fullscreen.textContent = isFullscreen() ? '退出全屏' : '全屏';
    el.fullscreen.setAttribute('aria-pressed', isFullscreen() ? 'true' : 'false');
  }
  if (el.fullscreen) {
    if (!requestFs) el.fullscreen.hidden = true;
    else {
      el.fullscreen.hidden = false;
      el.fullscreen.addEventListener('click', function () {
        try {
          if (isFullscreen()) {
            if (exitFs) { var p = exitFs.call(document); if (p && p.catch) p.catch(function () {}); }
          } else {
            var r = requestFs.call(docElement);
            if (r && r.catch) r.catch(function () { showToast('浏览器没有允许进入全屏。'); });
          }
        } catch (error) { showToast('这个浏览器不支持全屏。'); }
      });
      document.addEventListener('fullscreenchange', paintFullscreen);
      document.addEventListener('webkitfullscreenchange', paintFullscreen);
      paintFullscreen();
    }
  }

  /* ----- 与主时钟相同的校时接口与缓存 ----- */
  function readSyncCache() {
    var cache = safeParse(storage.get(K.sync));
    if (cache && finite(cache.offsetMs) && Math.abs(cache.offsetMs) < 3 * DAY_MS) {
      state.sync = cache;
      state.clockOffset = cache.offsetMs;
    }
  }
  readSyncCache();

  function xhrProbe(url, method, timeoutMs, wantDate) {
    return new Promise(function (resolve, reject) {
      if (typeof XMLHttpRequest === 'undefined') { reject(new Error('no xhr')); return; }
      var xhr;
      try { xhr = new XMLHttpRequest(); xhr.open(method || 'GET', url, true); xhr.timeout = timeoutMs || 5500; xhr.responseType = 'text'; } catch (error) { reject(error); return; }
      var t0 = perfNow(), epoch0 = Date.now();
      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) resolve({ text: xhr.responseText || '', date: wantDate ? (xhr.getResponseHeader('Date') || '') : '', t0: epoch0, rtt: Math.max(0, perfNow() - t0) });
        else reject(new Error('HTTP ' + xhr.status));
      };
      xhr.onerror = function () { reject(new Error('network')); };
      xhr.ontimeout = function () { reject(new Error('timeout')); };
      xhr.onabort = function () { reject(new Error('abort')); };
      try { xhr.send(null); } catch (error) { reject(error); }
    });
  }
  function sampleFromEpoch(serverMs, probed, accuracyBase, source) {
    return { offsetMs: serverMs - (probed.t0 + probed.rtt / 2), rttMs: probed.rtt, accuracyMs: accuracyBase + probed.rtt / 2, source: source };
  }
  function stampQuery(url) { return url + (url.indexOf('?') < 0 ? '?' : '&') + '_clock=' + Date.now(); }
  function probeTimeApi() {
    return xhrProbe(stampQuery('https://timeapi.io/api/Time/current/zone?timeZone=Etc%2FUTC'), 'GET', 5500, false).then(function (res) {
      var j = safeParse(res.text);
      if (!j || !finite(j.year) || !finite(j.month) || !finite(j.day) || !finite(j.hour) || !finite(j.minute) || !finite(j.seconds)) throw new Error('payload');
      var ms = Date.UTC(j.year, j.month - 1, j.day, j.hour, j.minute, j.seconds, finite(j.milliSeconds) ? j.milliSeconds : 0);
      return sampleFromEpoch(ms, res, 25, 'timeapi.io');
    });
  }
  function probeSameOriginDate() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return Promise.reject(new Error('not http'));
    return xhrProbe(stampQuery(window.location.href.split('#')[0]), 'HEAD', 4500, true).then(function (res) {
      var ms = Date.parse(res.date);
      if (!finite(ms)) throw new Error('no date');
      return sampleFromEpoch(ms + 500, res, 500, '本站响应头');
    });
  }
  function probeCloudflare() {
    return xhrProbe(stampQuery('https://www.cloudflare.com/cdn-cgi/trace'), 'GET', 5000, false).then(function (res) {
      var m = (res.text || '').match(/(?:^|\n)ts=([0-9.]+)/);
      if (!m) throw new Error('no ts');
      return sampleFromEpoch(Math.round(parseFloat(m[1]) * 1000) + 500, res, 500, 'Cloudflare');
    });
  }
  function safeProbe(fn) { try { return fn().catch(function () { return null; }); } catch (error) { return Promise.resolve(null); } }
  function syncAgeLabel(age) {
    if (age < 60000) return '刚刚';
    if (age < 3600000) return Math.floor(age / 60000) + ' 分钟前';
    if (age < DAY_MS) return Math.floor(age / 3600000) + ' 小时前';
    return Math.floor(age / DAY_MS) + ' 天前';
  }
  function paintSyncStatus() {
    if (state.syncing) {
      el.syncLine.dataset.state = 'syncing';
      setText(el.syncText, '正在对时…');
      el.syncBtn.disabled = true;
      setText(el.syncBtn, '校准中…');
    } else {
      el.syncBtn.disabled = false;
      setText(el.syncBtn, '校准');
      if (state.sync && finite(state.sync.offsetMs)) {
        var age = syncAgeLabel(Math.max(0, Date.now() - state.sync.syncedAt));
        var acc = Math.max(1, Math.round(state.sync.accuracyMs || 0));
        if (state.syncError) {
          el.syncLine.dataset.state = 'error';
          setText(el.syncText, '这次没校准成功 · 继续用 ' + age + '的校准（约 ±' + acc + ' ms）');
        } else {
          el.syncLine.dataset.state = 'ok';
          setText(el.syncText, '已校准 · 约 ±' + acc + ' ms · ' + age);
        }
      } else if (state.syncError) {
        el.syncLine.dataset.state = 'error';
        setText(el.syncText, '暂时没连上校时服务 · 使用本机时间');
      } else {
        el.syncLine.dataset.state = 'idle';
        setText(el.syncText, '本机时间 · 点「校准」对时');
      }
    }
    state.lastSyncPaint = Date.now();
  }
  function calibrateTime(auto) {
    if (state.syncing) return;
    state.syncing = true;
    state.syncError = false;
    state.lastSyncAttemptAt = Date.now();
    paintSyncStatus();
    Promise.all([safeProbe(probeTimeApi), safeProbe(probeTimeApi), safeProbe(probeSameOriginDate), safeProbe(probeCloudflare)]).then(function (results) {
      state.syncing = false;
      var list = results.filter(function (x) { return !!x && finite(x.offsetMs) && finite(x.accuracyMs); });
      list.sort(function (a, b) { return a.accuracyMs - b.accuracyMs; });
      if (list.length) {
        var best = list[0];
        state.clockOffset = best.offsetMs;
        state.sync = { offsetMs: best.offsetMs, accuracyMs: best.accuracyMs, rttMs: best.rttMs, source: best.source, syncedAt: Date.now() };
        storage.set(K.sync, JSON.stringify(state.sync));
        state.syncError = false;
        state.lastSecond = '';
        state.lastDay = '';
        state.lastHour = -1;
        paintSyncStatus();
        masterTick();
        scheduleNextTick();
        if (!auto) showToast('时间已校准到网络时间 · 约 ±' + Math.max(1, Math.round(best.accuracyMs)) + ' ms');
      } else {
        state.syncError = true;
        paintSyncStatus();
        if (!auto) showToast('没连上校时服务，继续用' + (state.sync ? '上次校准的时间' : '本机时间') + '。');
      }
    });
  }
  function maybeAutoSync() {
    if (state.syncing) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    var now = Date.now();
    var stale = !state.sync || !finite(state.sync.syncedAt) || now - state.sync.syncedAt > 30 * 60 * 1000;
    if (stale && now - state.lastSyncAttemptAt > 15 * 60 * 1000) calibrateTime(true);
  }
  el.syncBtn.addEventListener('click', function () { calibrateTime(false); });

  /* ----- 日期、问候与已保存城市的天光 ----- */
  function greetingFor(hour) {
    if (hour < 5) return '夜深了，慢慢来';
    if (hour < 8) return '天快亮了';
    if (hour < 12) return '上午好';
    if (hour < 14) return '中午好，吃点东西';
    if (hour < 18) return '下午好';
    if (hour < 22) return '晚上好，歇一歇';
    return '夜深了，慢慢来';
  }
  var locationApi = window.LampLocation;
  state.ipLocation = locationApi ? locationApi.readCache() : null;

  function getActiveCity() {
    if (locationApi) return locationApi.getActiveCity(state.ipLocation);
    return { key: 'fallback', name: '上海', lat: 31.2304, lon: 121.4737, tz: browserTZ, ip: false };
  }
  function refreshIpLocation() {
    if (!locationApi || state.ipBusy) return;
    if (locationApi.isFresh(state.ipLocation)) return;
    var now = Date.now();
    if (now - state.lastIpAttemptAt < 5 * 60 * 1000) return;
    state.ipBusy = true;
    state.lastIpAttemptAt = now;
    locationApi.fetchLocation().then(function (loc) {
      state.ipBusy = false;
      state.ipLocation = loc;
      locationApi.saveCache(loc);
      state.sunCache = null;
      masterTick();
    }).catch(function () {
      state.ipBusy = false;
      // 没有缓存时 getActiveCity() 会退回浏览器时区的城市。
    });
  }
  var RAD = Math.PI / 180, J2000 = 2451545, J1970 = 2440588;
  function toJulian(date) { return date.valueOf() / DAY_MS - 0.5 + J1970; }
  function fromJulian(j) { return new Date((j + 0.5 - J1970) * DAY_MS); }
  function toSolarDays(date) { return toJulian(date) - J2000; }
  function solarMeanAnomaly(d) { return RAD * (357.5291 + 0.98560028 * d); }
  function eclipticLongitude(M) {
    var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    return M + C + RAD * 102.9372 + Math.PI;
  }
  function solarDeclination(l) { return Math.asin(Math.sin(RAD * 23.4397) * Math.sin(l)); }
  function hourAngle(h, phi, dec) {
    var cosine = (Math.sin(h) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
    return Math.acos(Math.max(-1, Math.min(1, cosine)));
  }
  function julianCycle(d, lw) { return Math.round(d - 0.0009 - lw / (2 * Math.PI)); }
  function approxTransit(Ht, lw, n) { return 0.0009 + (Ht + lw) / (2 * Math.PI) + n; }
  function solarTransitJ(ds, M, L) { return J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L); }
  function getSunTimes(date, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat, d = toSolarDays(date);
    var n = julianCycle(d, lw), ds = approxTransit(0, lw, n);
    var M = solarMeanAnomaly(ds), L = eclipticLongitude(M), dec = solarDeclination(L);
    var Jnoon = solarTransitJ(ds, M, L), w = hourAngle(RAD * -0.833, phi, dec);
    var Jset = solarTransitJ(approxTransit(w, lw, n), M, L);
    return { sunrise: fromJulian(Jnoon - (Jset - Jnoon)).getTime(), sunset: fromJulian(Jset).getTime() };
  }
  var hmFormatters = {};
  function zonedHM(ts, tz) {
    var formatter = hmFormatters[tz];
    if (!formatter) {
      try { formatter = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); }
      catch (error) { formatter = null; }
      hmFormatters[tz] = formatter;
    }
    if (!formatter) return '';
    var parts = formatter.formatToParts(new Date(ts)), out = {};
    parts.forEach(function (part) { if (part.type !== 'literal') out[part.type] = part.value; });
    return (out.hour === '24' ? '00' : out.hour) + ':' + out.minute;
  }
  function computeSunCache(now, city) {
    var events = [];
    for (var offset = -2; offset <= 7; offset += 1) {
      var times = getSunTimes(new Date(now + offset * DAY_MS), city.lat, city.lon);
      if (finite(times.sunrise)) events.push({ type: 'sunrise', time: times.sunrise });
      if (finite(times.sunset)) events.push({ type: 'sunset', time: times.sunset });
    }
    events.sort(function (a, b) { return a.time - b.time; });
    var unique = [];
    events.forEach(function (e) { if (!unique.length || Math.abs(e.time - unique[unique.length - 1].time) > 120000) unique.push(e); });
    var nextRise = 0, nextSet = 0, prev = null;
    unique.forEach(function (e) {
      if (e.time <= now) prev = e;
      if (e.time > now && e.type === 'sunrise' && !nextRise) nextRise = e.time;
      if (e.time > now && e.type === 'sunset' && !nextSet) nextSet = e.time;
    });
    var nextType = '', nextTime = 0;
    if (nextRise && nextSet) { if (nextRise <= nextSet) { nextType = 'sunrise'; nextTime = nextRise; } else { nextType = 'sunset'; nextTime = nextSet; } }
    else if (nextRise) { nextType = 'sunrise'; nextTime = nextRise; }
    else if (nextSet) { nextType = 'sunset'; nextTime = nextSet; }
    var fraction = 0;
    if (nextTime && prev && nextTime > prev.time) fraction = clamp(1 - (nextTime - now) / (nextTime - prev.time), 0, 1);
    return { key: city.key + '|' + city.name + '|' + city.tz + '|' + city.lat + '|' + city.lon, cityKey: city.key, nextRise: nextRise, nextSet: nextSet, nextType: nextType, nextTime: nextTime, fraction: fraction, validUntil: Math.min(nextTime || now + 600000, now + 600000), riseHM: nextRise ? zonedHM(nextRise, city.tz) : '', setHM: nextSet ? zonedHM(nextSet, city.tz) : '' };
  }
  function tickSun(now) {
    var city = getActiveCity(), key = city.key + '|' + city.name + '|' + city.tz + '|' + city.lat + '|' + city.lon;
    var cache = state.sunCache;
    if (!cache || cache.key !== key || now >= cache.validUntil) {
      cache = computeSunCache(now, city); cache.key = key; state.sunCache = cache;
    }
    return { city: city, cache: cache };
  }

  /* ----- 进度条 ----- */
  function formatRemaining(ms) {
    var sec = Math.max(0, Math.ceil(ms / 1000));
    if (sec < 60) return '不到 1 分钟';
    var days = Math.floor(sec / 86400), hours = Math.floor((sec % 86400) / 3600), mins = Math.floor((sec % 3600) / 60);
    if (days > 0) return days + ' 天' + (hours ? ' ' + hours + ' 小时' : '');
    if (hours > 0) return hours + ' 小时' + (mins ? ' ' + mins + ' 分' : '');
    return Math.max(1, mins) + ' 分钟';
  }
  function formatDurationClock(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    return pad2(Math.floor(total / 3600)) + ':' + pad2(Math.floor((total % 3600) / 60)) + ':' + pad2(total % 60);
  }
  function setProgress(key, fraction, note) {
    var p = progress[key]; if (!p) return;
    var f = clamp(finite(fraction) ? fraction : 0, 0, 1);
    var pctText = (Math.round(f * 1000) / 10).toFixed(1) + '%';
    var aria = String(Math.round(f * 100));
    var scale = String(Math.round(f * 10000) / 10000);
    var prev = state.progressState[key] || {};
    if (prev.pct !== pctText) { p.value.textContent = pctText; prev.pct = pctText; }
    if (prev.aria !== aria) { p.track.setAttribute('aria-valuenow', aria); prev.aria = aria; }
    if (prev.scale !== scale) { p.bar.style.transform = 'scaleX(' + scale + ')'; prev.scale = scale; }
    if (prev.note !== note) { p.note.textContent = note; prev.note = note; }
    state.progressState[key] = prev;
  }
  function tickProgress(now) {
    var d = new Date(now), y = d.getFullYear(), mo = d.getMonth(), day = d.getDate();
    var dayStart = new Date(y, mo, day).getTime(), dayEnd = new Date(y, mo, day + 1).getTime();
    setProgress('day', (now - dayStart) / (dayEnd - dayStart), '还有 ' + formatRemaining(dayEnd - now));
    var mondayOffset = (d.getDay() + 6) % 7;
    var weekStart = new Date(y, mo, day - mondayOffset).getTime(), weekEnd = new Date(y, mo, day - mondayOffset + 7).getTime();
    setProgress('week', (now - weekStart) / (weekEnd - weekStart), WEEKDAYS[d.getDay()] + ' · 还有 ' + formatRemaining(weekEnd - now));
    var monthStart = new Date(y, mo, 1).getTime(), monthEnd = new Date(y, mo + 1, 1).getTime();
    setProgress('month', (now - monthStart) / (monthEnd - monthStart), (mo + 1) + ' 月 · 还有 ' + formatRemaining(monthEnd - now));
    var yearStart = new Date(y, 0, 1).getTime(), yearEnd = new Date(y + 1, 0, 1).getTime();
    setProgress('year', (now - yearStart) / (yearEnd - yearStart), y + ' 年 · 还有 ' + formatRemaining(yearEnd - now));
    var sun = tickSun(now);
    if (sun.cache.nextTime) {
      var city = sun.city;
      var note = '距下一次' + (sun.cache.nextType === 'sunrise' ? '日出' : '日落') + ' ' + formatDurationClock(sun.cache.nextTime - now) + ' · ' + city.name + ' · 日出 ' + (sun.cache.riseHM || '——') + ' / 日落 ' + (sun.cache.setHM || '——');
      setProgress('sky', sun.cache.fraction, note);
    } else {
      setProgress('sky', 0, sun.city.name + ' · 最近几天没有算出日出 / 日落');
    }
  }

  /* ----- 数字时钟 ----- */
  function tickClock(now) {
    var d = new Date(now);
    var hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes()), sec = pad2(d.getSeconds());
    if (hm + ':' + sec !== state.lastSecond) {
      state.lastSecond = hm + ':' + sec;
      setText(el.hm, hm); setText(el.sec, sec);
    }
    var dayKey = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    if (dayKey !== state.lastDay) {
      state.lastDay = dayKey;
      setText(el.date, d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 · ' + WEEKDAYS[d.getDay()]);
    }
    if (d.getHours() !== state.lastHour) {
      state.lastHour = d.getHours();
      setText(el.greeting, greetingFor(state.lastHour));
    }
  }

  function masterTick() {
    var now = getNow();
    tickClock(now);
    tickProgress(now);
    var minute = Math.floor(now / 60000);
    if (minute !== state.lastMinuteKey) {
      state.lastMinuteKey = minute;
      paintSyncStatus();
      maybeAutoSync();
      refreshIpLocation();
    } else if (Date.now() - state.lastSyncPaint > 60000) {
      paintSyncStatus();
    }
  }
  function scheduleNextTick() {
    if (state.tickTimer) window.clearTimeout(state.tickTimer);
    var delay = 1000 - (getNow() % 1000) + 10;
    if (delay < 40) delay += 1000;
    state.tickTimer = window.setTimeout(function () { masterTick(); scheduleNextTick(); }, Math.max(40, delay));
  }

  masterTick();
  scheduleNextTick();
  maybeAutoSync();
  refreshIpLocation();

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    masterTick();
    scheduleNextTick();
    maybeAutoSync();
    refreshIpLocation();
    paintSyncStatus();
  });
  window.addEventListener('online', function () { maybeAutoSync(); refreshIpLocation(); });
  window.addEventListener('pageshow', function () { masterTick(); });
})();
