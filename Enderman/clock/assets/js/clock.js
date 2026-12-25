(function () {
  'use strict';

  function byId(id) { return document.getElementById(id); }
  function setText(el, text) { if (el && el.textContent !== text) el.textContent = text; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function finite(n) { return typeof n === 'number' && isFinite(n); }
  var DAY_MS = 86400000;

  var storage = {
    get: function (key) { try { return window.localStorage.getItem(key); } catch (error) { return null; } },
    set: function (key, value) { try { window.localStorage.setItem(key, value); return true; } catch (error) { return false; } },
    remove: function (key) { try { window.localStorage.removeItem(key); } catch (error) { /* 忽略 */ } }
  };

  var K = {
    bg: 'lamp-clock-bg-v1',
    city: 'lamp-clock-city-v1',
    geo: 'lamp-clock-geo-v1',
    sync: 'lamp-clock-sync-v1',
    alarms: 'lamp-clock-alarms-v1',
    defaultTone: 'lamp-clock-default-tone-v1',
    timerTone: 'lamp-clock-timer-tone-v1',
    timer: 'lamp-clock-timer-v1',
    stopwatch: 'lamp-clock-stopwatch-v1',
    world: 'lamp-clock-world-v1',
    wake: 'lamp-clock-wake-v1',
    activeAlert: 'lamp-clock-active-alert-v1'
  };

  /* 十个系统铃声：正常播放 m4a，出错时自动退回同名的原始 WAV。 */
  var RINGTONES = [
    { id: '10', slug: 'alarm-10', label: 'Alarm 10' },
    { id: '01', slug: 'alarm-01', label: 'Alarm 01' },
    { id: '02', slug: 'alarm-02', label: 'Alarm 02' },
    { id: '03', slug: 'alarm-03', label: 'Alarm 03' },
    { id: '04', slug: 'alarm-04', label: 'Alarm 04' },
    { id: '05', slug: 'alarm-05', label: 'Alarm 05' },
    { id: '06', slug: 'alarm-06', label: 'Alarm 06' },
    { id: '07', slug: 'alarm-07', label: 'Alarm 07' },
    { id: '08', slug: 'alarm-08', label: 'Alarm 08' },
    { id: '09', slug: 'alarm-09', label: 'Alarm 09' }
  ];
  var toneById = {};
  RINGTONES.forEach(function (tone) { toneById[tone.id] = tone; });
  function validTone(id) { return toneById[id] ? id : '10'; }
  function toneLabel(id) { return (toneById[validTone(id)] || toneById['10']).label; }

  /* 与个人站相同的 16 座城市；日出日落公式是经典 SunCalc 的 BSD 算法。 */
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
  var DEFAULT_WORLD = ['tokyo', 'london', 'newyork', 'losangeles'];
  var browserTZ = 'Asia/Shanghai';
  try { browserTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || browserTZ; } catch (error) { /* 用默认时区 */ }
  var autoCityId = CITY_BY_TZ[browserTZ] || 'shanghai';

  /* ----------------------------------------------------------------------
     元素与工具函数
     ---------------------------------------------------------------------- */
  var el = {
    greeting: byId('greeting'), clockHM: byId('clockHM'), clockSec: byId('clockSec'), clockDate: byId('clockDate'), clockZone: byId('clockZone'),
    syncState: byId('syncState'), syncText: byId('syncText'), syncButton: byId('syncButton'), nextAlarmPill: byId('nextAlarmPill'),
    sunriseIn: byId('sunriseIn'), sunriseAt: byId('sunriseAt'), sunsetIn: byId('sunsetIn'), sunsetAt: byId('sunsetAt'), sunBar: byId('sunBar'), sunNote: byId('sunNote'),
    tabAlarms: byId('tab-alarms'), tabTimer: byId('tab-timer'), tabStopwatch: byId('tab-stopwatch'), tabWorld: byId('tab-world'),
    panelAlarms: byId('panel-alarms'), panelTimer: byId('panel-timer'), panelStopwatch: byId('panel-stopwatch'), panelWorld: byId('panel-world'),
    addAlarmBtn: byId('addAlarmBtn'), alarmList: byId('alarmList'), alarmEmpty: byId('alarmEmpty'), alarmSummary: byId('alarmSummary'), alarmBadge: byId('alarmBadge'),
    timerDisplay: byId('timerDisplay'), timerBar: byId('timerBar'), timerIdleControls: byId('timerIdleControls'), timerActiveControls: byId('timerActiveControls'),
    timerMinutes: byId('timerMinutes'), timerSeconds: byId('timerSeconds'), timerStart: byId('timerStart'), timerToggle: byId('timerToggle'), timerReset: byId('timerReset'),
    timerTone: byId('timerTone'), timerTip: byId('timerTip'), timerPresets: Array.prototype.slice.call(document.querySelectorAll('[data-timer-min]')),
    stopwatchDisplay: byId('stopwatchDisplay'), stopwatchToggle: byId('stopwatchToggle'), stopwatchLap: byId('stopwatchLap'), stopwatchReset: byId('stopwatchReset'), clearLaps: byId('clearLaps'), lapList: byId('lapList'), lapEmpty: byId('lapEmpty'),
    worldSelect: byId('worldSelect'), worldAddBtn: byId('worldAddBtn'), worldGrid: byId('worldGrid'),
    alarmModal: byId('alarmModal'), alarmDialog: byId('alarmDialog'), alarmForm: byId('alarmForm'), alarmFormTitle: byId('alarmFormTitle'), alarmClose: byId('alarmClose'),
    alarmTime: byId('alarmTime'), alarmRepeat: byId('alarmRepeat'), alarmLabel: byId('alarmLabel'), alarmTone: byId('alarmTone'), tonePreviewBtn: byId('tonePreviewBtn'), alarmFormHint: byId('alarmFormHint'), alarmCancel: byId('alarmCancel'), alarmSave: byId('alarmSave'),
    alertLayer: byId('alertLayer'), alertDialog: byId('alertDialog'), alertKicker: byId('alertKicker'), alertTime: byId('alertTime'), alertTitle: byId('alertTitle'), alertSub: byId('alertSub'), alertPlay: byId('alertPlay'), alertSnooze: byId('alertSnooze'), alertDismiss: byId('alertDismiss'), alertNote: byId('alertNote'),
    ringAudio: byId('ringAudio'), toast: byId('toast'), themeColor: byId('themeColor'), wakeToggle: byId('wakeToggle'),
    bgChoices: Array.prototype.slice.call(document.querySelectorAll('[data-bg-choice]'))
  };
  var tabs = [el.tabAlarms, el.tabTimer, el.tabStopwatch, el.tabWorld];
  var TAB_NAMES = ['alarms', 'timer', 'stopwatch', 'world'];

  var state = {
    bg: document.documentElement.getAttribute('data-bg') === 'black' ? 'black' : 'scene',
    ipLocation: null,
    ipBusy: false,
    lastIpAttemptAt: 0,
    clockOffset: 0,
    sync: null,
    syncing: false,
    syncError: false,
    lastSyncAttemptAt: 0,
    activeTab: 'alarms',
    alarms: [],
    editingAlarmId: null,
    activeAlert: null,
    sunCache: null,
    lastClockSecond: '',
    lastClockDay: '',
    lastClockHour: -1,
    lastMinuteKey: -1,
    lastSyncPaint: 0,
    lastSunBar: -1,
    timer: { status: 'idle', totalMs: 25 * 60000, remainingMs: 25 * 60000, endAt: 0, toneId: '10' },
    stopwatch: { running: false, accumulatedMs: 0, startedAt: 0, laps: [] },
    worldIds: DEFAULT_WORLD.slice(),
    wakeDesired: false,
    wakeLock: null,
    toastTimer: 0,
    tickTimer: 0,
    stopwatchTimer: 0,
    lastTimerText: '',
    lastTimerFrac: -1,
    lastAlarmLabelMinute: -1,
    lastSyncCacheKey: ''
  };

  function getNow() { return Date.now() + state.clockOffset; }
  function perfNow() { return window.performance && window.performance.now ? window.performance.now() : Date.now(); }
  function safeParse(text) { try { return JSON.parse(text); } catch (error) { return null; } }

  function showToast(text, ms) {
    if (!el.toast) return;
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    el.toast.textContent = text;
    el.toast.hidden = false;
    state.toastTimer = window.setTimeout(function () {
      el.toast.hidden = true;
      state.toastTimer = 0;
    }, ms || 2600);
  }

  /* ----------------------------------------------------------------------
     背景切换
     ---------------------------------------------------------------------- */
  function applyBackground(bg, persist) {
    state.bg = bg === 'black' ? 'black' : 'scene';
    document.documentElement.setAttribute('data-bg', state.bg);
    el.bgChoices.forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-bg-choice') === state.bg ? 'true' : 'false');
    });
    if (el.themeColor) el.themeColor.setAttribute('content', state.bg === 'black' ? '#000000' : '#090a1b');
    if (persist) storage.set(K.bg, state.bg);
  }
  el.bgChoices.forEach(function (button) {
    button.addEventListener('click', function () {
      var bg = button.getAttribute('data-bg-choice');
      if (bg === state.bg) return;
      applyBackground(bg, true);
      showToast(bg === 'black' ? '已换成纯黑背景：不再绘制那张雨夜图。' : '已换成朦胧雨夜：一张约 2 KB 的预模糊小图。');
    });
  });
  applyBackground(state.bg, false);

  /* ----------------------------------------------------------------------
     日期、日出日落工具
     ---------------------------------------------------------------------- */
  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  function greetingFor(hour) {
    if (hour < 5) return '夜深了，慢慢来';
    if (hour < 8) return '天快亮了';
    if (hour < 12) return '上午好';
    if (hour < 14) return '中午好，吃点东西';
    if (hour < 18) return '下午好';
    if (hour < 22) return '晚上好，歇一歇';
    return '夜深了，慢慢来';
  }
  function localDayKey(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function formatDayHM(ts, now) {
    var d = new Date(ts), n = new Date(now);
    var diff = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / DAY_MS);
    var day = diff === 0 ? '今天' : diff === 1 ? '明天' : diff === -1 ? '昨天' : (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return day + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function formatCompact(ms) {
    if (ms <= 0) return '现在';
    var sec = Math.ceil(ms / 1000);
    if (sec < 60) return '不到 1 分钟';
    var days = Math.floor(sec / 86400), hours = Math.floor((sec % 86400) / 3600), minutes = Math.floor((sec % 3600) / 60);
    if (days > 0) return days + ' 天' + (hours ? ' ' + hours + ' 小时' : '');
    if (hours > 0) return hours + ' 小时' + (minutes ? ' ' + minutes + ' 分' : '');
    return Math.max(1, minutes) + ' 分钟';
  }
  function formatDurationClock(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    return pad2(Math.floor(total / 3600)) + ':' + pad2(Math.floor((total % 3600) / 60)) + ':' + pad2(total % 60);
  }
  function formatStopwatch(ms) {
    var total = Math.max(0, Math.floor(ms));
    var centis = Math.floor(total / 10) % 100;
    var totalSec = Math.floor(total / 1000);
    return pad2(Math.floor(totalSec / 3600)) + ':' + pad2(Math.floor((totalSec % 3600) / 60)) + ':' + pad2(totalSec % 60) + '.' + pad2(centis);
  }

  var zonedFormatters = {};
  function zonedParts(date, tz) {
    var formatter = zonedFormatters[tz];
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
      zonedFormatters[tz] = formatter;
    }
    var parts = formatter.formatToParts(date), value = {};
    parts.forEach(function (part) { if (part.type !== 'literal') value[part.type] = part.value; });
    return { y: Number(value.year), m: Number(value.month), d: Number(value.day), hh: value.hour === '24' ? '00' : value.hour, mm: value.minute, ss: value.second };
  }

  /* 经典 SunCalc 的太阳位置公式（BSD 许可算法），只取日出和日落。 */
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
    cosine = Math.max(-1, Math.min(1, cosine));
    return Math.acos(cosine);
  }
  function julianCycle(d, lw) { return Math.round(d - 0.0009 - lw / (2 * Math.PI)); }
  function approxTransit(Ht, lw, n) { return 0.0009 + (Ht + lw) / (2 * Math.PI) + n; }
  function solarTransitJ(ds, M, L) { return J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L); }
  function getSunTimes(date, lat, lon) {
    var lw = RAD * -lon, phi = RAD * lat;
    var d = toSolarDays(date);
    var n = julianCycle(d, lw);
    var ds = approxTransit(0, lw, n);
    var M = solarMeanAnomaly(ds);
    var L = eclipticLongitude(M);
    var dec = solarDeclination(L);
    var Jnoon = solarTransitJ(ds, M, L);
    var w = hourAngle(RAD * -0.833, phi, dec);
    var a = approxTransit(w, lw, n);
    var Jset = solarTransitJ(a, M, L);
    var Jrise = Jnoon - (Jset - Jnoon);
    return { sunrise: fromJulian(Jrise).getTime(), sunset: fromJulian(Jset).getTime() };
  }
  function sunMomentLabel(ts, now, tz) {
    var target = zonedParts(new Date(ts), tz);
    var current = zonedParts(new Date(now), tz);
    var diff = Math.round((Date.UTC(target.y, target.m - 1, target.d) - Date.UTC(current.y, current.m - 1, current.d)) / DAY_MS);
    var day = diff === 0 ? '今天' : diff === 1 ? '明天' : diff === -1 ? '昨天' : target.m + '月' + target.d + '日';
    return day + ' ' + target.hh + ':' + target.mm;
  }

  /* ----------------------------------------------------------------------
     位置与天光：用 IP 自动识别地理位置（location.js，免密钥多接口回退），
     只有 IP 识别不可用时才按浏览器时区估算。位置缓存 24 小时，过期后台刷新。
     ---------------------------------------------------------------------- */
  var locationApi = window.LampLocation;
  state.ipLocation = locationApi ? locationApi.readCache() : null;

  function getActiveCity() {
    if (locationApi) return locationApi.getActiveCity(state.ipLocation);
    var base = CITIES[autoCityId];
    return { key: 'tz:' + autoCityId + ':' + browserTZ, name: base.name + ' · 按时区', lat: base.lat, lon: base.lon, tz: browserTZ, ip: false };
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
      state.lastSunBar = -1;
      tickSun(getNow());
    }).catch(function () {
      state.ipBusy = false;
      // 保留旧缓存；完全没有缓存时 getActiveCity() 会回退到浏览器时区所在城市。
    });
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
    events.forEach(function (event) {
      if (!unique.length || Math.abs(event.time - unique[unique.length - 1].time) > 120000) unique.push(event);
    });
    var nextRise = null, nextSet = null, prev = null;
    unique.forEach(function (event) {
      if (event.time <= now) prev = event;
      if (event.time > now && event.type === 'sunrise' && !nextRise) nextRise = event.time;
      if (event.time > now && event.type === 'sunset' && !nextSet) nextSet = event.time;
    });
    var next = null;
    if (nextRise && nextSet) next = nextRise <= nextSet ? { type: 'sunrise', time: nextRise } : { type: 'sunset', time: nextSet };
    else if (nextRise) next = { type: 'sunrise', time: nextRise };
    else if (nextSet) next = { type: 'sunset', time: nextSet };
    var fraction = 0;
    if (next && prev && next.time > prev.time) fraction = clamp(1 - (next.time - now) / (next.time - prev.time), 0, 1);
    return {
      key: city.key + '|' + city.name + '|' + city.tz + '|' + city.lat + '|' + city.lon,
      nextRise: nextRise,
      nextSet: nextSet,
      nextType: next ? next.type : '',
      nextTime: next ? next.time : 0,
      fraction: fraction,
      riseLabel: nextRise ? sunMomentLabel(nextRise, now, city.tz) : '',
      setLabel: nextSet ? sunMomentLabel(nextSet, now, city.tz) : '',
      validUntil: Math.min(next ? next.time : now + 600000, now + 600000),
      note: city.name + (city.ip ? ' · IP 自动识别' : ' · 按浏览器时区估算') + ' · 日出日落按经纬度估算'
    };
  }

  function tickSun(now) {
    var city = getActiveCity();
    var cache = state.sunCache;
    var key = city.key + '|' + city.name + '|' + city.tz + '|' + city.lat + '|' + city.lon;
    if (!cache || cache.key !== key || now >= cache.validUntil) {
      cache = computeSunCache(now, city);
      cache.key = key;
      state.sunCache = cache;
    }
    if (cache.nextRise) {
      setText(el.sunriseIn, formatDurationClock(cache.nextRise - now));
      setText(el.sunriseAt, cache.riseLabel);
    } else {
      setText(el.sunriseIn, '——');
      setText(el.sunriseAt, '最近几天这里没有日出');
    }
    if (cache.nextSet) {
      setText(el.sunsetIn, formatDurationClock(cache.nextSet - now));
      setText(el.sunsetAt, cache.setLabel);
    } else {
      setText(el.sunsetIn, '——');
      setText(el.sunsetAt, '最近几天这里没有日落');
    }
    setText(el.sunNote, cache.note);
    var fraction = Math.round(clamp(cache.fraction, 0, 1) * 1000) / 1000;
    if (fraction !== state.lastSunBar) {
      state.lastSunBar = fraction;
      el.sunBar.style.transform = 'scaleX(' + fraction + ')';
    }
  }

  /* ----------------------------------------------------------------------
     网络校时：优先毫秒级 JSON 接口，再退回 HTTP Date；全部失败就继续用缓存或本机时间。
     ---------------------------------------------------------------------- */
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
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ text: xhr.responseText || '', date: wantDate ? (xhr.getResponseHeader('Date') || '') : '', t0: epoch0, rtt: Math.max(0, perfNow() - t0) });
        } else reject(new Error('HTTP ' + xhr.status));
      };
      xhr.onerror = function () { reject(new Error('network')); };
      xhr.ontimeout = function () { reject(new Error('timeout')); };
      xhr.onabort = function () { reject(new Error('abort')); };
      try { xhr.send(null); } catch (error) { reject(error); }
    });
  }

  function sampleFromEpoch(serverMs, probed, accuracyBase, source) {
    var rtt = probed.rtt;
    return {
      offsetMs: serverMs - (probed.t0 + rtt / 2),
      rttMs: rtt,
      accuracyMs: accuracyBase + rtt / 2,
      source: source,
      sampledAt: Date.now()
    };
  }
  function stampQuery(url) { return url + (url.indexOf('?') < 0 ? '?' : '&') + '_clock=' + Date.now(); }
  function probeTimeApi() {
    return xhrProbe(stampQuery('https://timeapi.io/api/Time/current/zone?timeZone=Etc%2FUTC'), 'GET', 5500, false).then(function (res) {
      var json = safeParse(res.text);
      if (!json || !finite(json.year) || !finite(json.month) || !finite(json.day) || !finite(json.hour) || !finite(json.minute) || !finite(json.seconds)) throw new Error('timeapi payload');
      var serverMs = Date.UTC(json.year, json.month - 1, json.day, json.hour, json.minute, json.seconds, finite(json.milliSeconds) ? json.milliSeconds : 0);
      return sampleFromEpoch(serverMs, res, 25, 'timeapi.io');
    });
  }
  function dateSample(res, baseAccuracy, source) {
    if (!res.date) throw new Error('no date');
    var ms = Date.parse(res.date);
    if (!finite(ms)) throw new Error('bad date');
    return sampleFromEpoch(ms + 500, res, baseAccuracy + 500, source);
  }
  function probeSameOriginDate() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return Promise.reject(new Error('not http'));
    var base = window.location.href.split('#')[0];
    return xhrProbe(stampQuery(base), 'HEAD', 4500, true).then(function (res) { return dateSample(res, 0, '本站响应头'); });
  }
  function probeCloudflare() {
    return xhrProbe(stampQuery('https://www.cloudflare.com/cdn-cgi/trace'), 'GET', 5000, false).then(function (res) {
      var m = (res.text || '').match(/(?:^|\n)ts=([0-9.]+)/);
      if (!m) throw new Error('no timestamp');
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
    var syncButton = el.syncButton, stateEl = el.syncState;
    if (state.syncing) {
      stateEl.setAttribute('data-state', 'syncing');
      setText(el.syncText, '正在对时…');
      syncButton.disabled = true;
      setText(syncButton, '校准中…');
      return;
    }
    syncButton.disabled = false;
    setText(syncButton, '校准时间');
    var cached = state.sync;
    if (cached && finite(cached.offsetMs)) {
      var age = Math.max(0, Date.now() - cached.syncedAt);
      var ageText = syncAgeLabel(age);
      var accuracy = Math.max(1, Math.round(cached.accuracyMs || 0));
      if (state.syncError) {
        stateEl.setAttribute('data-state', 'error');
        setText(el.syncText, '这次没校准成功 · 继续用 ' + ageText + '的校准（约 ±' + accuracy + ' ms）');
      } else {
        stateEl.setAttribute('data-state', 'ok');
        setText(el.syncText, '已校准 · 约 ±' + accuracy + ' ms · ' + ageText);
      }
      syncButton.setAttribute('title', '上次校准：' + (cached.source || '网络时间') + '，' + ageText + '；点一下重新校准');
    } else if (state.syncError) {
      stateEl.setAttribute('data-state', 'error');
      setText(el.syncText, '暂时没连上校时服务 · 使用本机时间');
    } else {
      stateEl.setAttribute('data-state', 'idle');
      setText(el.syncText, '本机时间 · 点「校准时间」对时');
    }
    state.lastSyncPaint = Date.now();
  }

  function calibrateTime(auto) {
    if (state.syncing) return;
    state.syncing = true;
    state.syncError = false;
    state.lastSyncAttemptAt = Date.now();
    paintSyncStatus();
    Promise.all([
      safeProbe(probeTimeApi),
      safeProbe(probeTimeApi),
      safeProbe(probeSameOriginDate),
      safeProbe(probeCloudflare)
    ]).then(function (results) {
      state.syncing = false;
      var candidates = results.filter(function (item) { return !!item && finite(item.offsetMs) && finite(item.accuracyMs); });
      candidates.sort(function (a, b) { return a.accuracyMs - b.accuracyMs; });
      if (candidates.length) {
        var best = candidates[0];
        var oldOffset = state.clockOffset;
        state.clockOffset = best.offsetMs;
        var delta = state.clockOffset - oldOffset;
        if (Math.abs(delta) > 0.5) {
          // 用户设的是「钟面上的 HH:MM」，校时改变钟面后，把已经存下的绝对时间
          // 一起平移同样的量，闹钟、倒计时还剩的时长才不会突然多几分钟或早几分钟。
          state.alarms.forEach(function (alarm) {
            if (finite(alarm.nextAt)) alarm.nextAt -= delta;
            if (finite(alarm.snoozeUntil)) alarm.snoozeUntil -= delta;
          });
          saveAlarms();
          if (state.timer.status === 'running' && finite(state.timer.endAt)) {
            state.timer.endAt -= delta;
            saveTimer();
          }
          state.lastClockSecond = '';
          state.lastClockDay = '';
          state.lastClockHour = -1;
          renderAlarms();
          renderTimer(getNow());
        }
        state.sync = { offsetMs: best.offsetMs, accuracyMs: best.accuracyMs, rttMs: best.rttMs, source: best.source, syncedAt: Date.now() };
        storage.set(K.sync, JSON.stringify(state.sync));
        state.syncError = false;
        paintSyncStatus();
        state.sunCache = null;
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
  el.syncButton.addEventListener('click', function () { calibrateTime(false); });

  /* ----------------------------------------------------------------------
     闹钟：多闹钟、重复、十种铃声、5 分钟小睡、本地保存
     ---------------------------------------------------------------------- */
  var ALARM_GRACE_MS = 15 * 60 * 1000;
  var REPEAT_LABELS = { once: '仅一次', daily: '每天', weekdays: '工作日', weekends: '周末' };
  function newAlarmId() { return 'alarm-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 100000).toString(36); }
  function computeNextAt(alarm, afterMs) {
    var parts = String(alarm.time || '').split(':');
    var hour = parseInt(parts[0], 10), minute = parseInt(parts[1], 10);
    if (!finite(hour) || !finite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    var base = new Date(afterMs);
    for (var offset = 0; offset <= 8; offset += 1) {
      var target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, hour, minute, 0, 0);
      var ts = target.getTime();
      if (ts <= afterMs) continue;
      if (alarm.repeat === 'once' || alarm.repeat === 'daily') return ts;
      var wd = target.getDay();
      if (alarm.repeat === 'weekdays' && wd >= 1 && wd <= 5) return ts;
      if (alarm.repeat === 'weekends' && (wd === 0 || wd === 6)) return ts;
    }
    return null;
  }
  function normaliseStoredAlarms() {
    var raw = safeParse(storage.get(K.alarms));
    if (!Array.isArray(raw)) return [];
    var now = getNow();
    var cleaned = [];
    raw.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      if (typeof item.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) return;
      var repeat = REPEAT_LABELS[item.repeat] ? item.repeat : 'once';
      var alarm = {
        id: typeof item.id === 'string' && item.id ? item.id : newAlarmId(),
        time: item.time,
        label: typeof item.label === 'string' ? item.label.slice(0, 24) : '',
        repeat: repeat,
        toneId: validTone(item.toneId),
        enabled: item.enabled !== false,
        nextAt: finite(item.nextAt) ? item.nextAt : null,
        snoozeUntil: finite(item.snoozeUntil) ? item.snoozeUntil : null,
        createdAt: finite(item.createdAt) ? item.createdAt : now
      };
      if (alarm.enabled) {
        if (!finite(alarm.nextAt)) alarm.nextAt = computeNextAt(alarm, now);
        else if (alarm.nextAt < now - ALARM_GRACE_MS) {
          if (alarm.repeat === 'once') { alarm.enabled = false; alarm.nextAt = null; }
          else alarm.nextAt = computeNextAt(alarm, now);
        }
      } else if (alarm.snoozeUntil && alarm.snoozeUntil < now - ALARM_GRACE_MS) {
        alarm.snoozeUntil = null;
      }
      if (alarm.snoozeUntil && alarm.snoozeUntil < now - ALARM_GRACE_MS) alarm.snoozeUntil = null;
      cleaned.push(alarm);
    });
    return cleaned;
  }
  function saveAlarms() { storage.set(K.alarms, JSON.stringify(state.alarms)); }
  function getAlarm(id) { for (var i = 0; i < state.alarms.length; i += 1) if (state.alarms[i].id === id) return state.alarms[i]; return null; }
  function repeatLabel(alarm) { return REPEAT_LABELS[alarm.repeat] || '仅一次'; }
  function alarmNextText(alarm, now) {
    if (alarm.snoozeUntil) return '小睡中 · ' + formatCompact(alarm.snoozeUntil - now) + '后';
    if (!alarm.enabled) return '已关闭';
    if (finite(alarm.nextAt)) return formatDayHM(alarm.nextAt, now) + ' · 还有 ' + formatCompact(alarm.nextAt - now);
    return '等待设置时间';
  }
  function alarmSummaryText(now) {
    var enabled = state.alarms.filter(function (a) { return a.enabled; }).length;
    var next = nextAlarmInfo(now);
    if (!state.alarms.length) return '还没有闹钟。新建一个，它会留在这台平板上。';
    if (!enabled && !next) return '闹钟都关着。点开关可以重新开启。';
    var prefix = enabled + ' 个已开启';
    if (next) return prefix + ' · 下一次 ' + formatDayHM(next.at, now);
    return prefix;
  }
  function nextAlarmInfo(now) {
    var best = null;
    state.alarms.forEach(function (alarm) {
      var candidate = null;
      if (alarm.snoozeUntil && alarm.snoozeUntil > now) candidate = { at: alarm.snoozeUntil, snooze: true, alarm: alarm };
      else if (alarm.enabled && finite(alarm.nextAt)) candidate = { at: alarm.nextAt, snooze: false, alarm: alarm };
      if (candidate && (!best || candidate.at < best.at)) best = candidate;
    });
    return best;
  }
  function updateNextAlarm(now) {
    var next = nextAlarmInfo(now);
    if (!next) {
      el.nextAlarmPill.classList.remove('is-on');
      setText(el.nextAlarmPill, '还没有闹钟');
    } else {
      el.nextAlarmPill.classList.add('is-on');
      setText(el.nextAlarmPill, (next.snooze ? '小睡中 · ' : '下一个闹钟 · ') + formatDayHM(next.at, now) + ' · 还有 ' + formatCompact(next.at - now));
    }
  }
  function createTextElement(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function renderAlarms() {
    var now = getNow();
    el.alarmList.textContent = '';
    var sorted = state.alarms.slice().sort(function (a, b) {
      if (a.time !== b.time) return a.time < b.time ? -1 : 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
    var enabledCount = sorted.filter(function (a) { return a.enabled; }).length;
    if (el.alarmBadge) {
      el.alarmBadge.hidden = enabledCount === 0;
      setText(el.alarmBadge, String(enabledCount));
    }
    setText(el.alarmSummary, alarmSummaryText(now));
    el.alarmEmpty.hidden = sorted.length > 0;
    var fragment = document.createDocumentFragment();
    sorted.forEach(function (alarm) {
      var card = createTextElement('article', 'alarm-card' + (alarm.enabled ? '' : ' is-off'));
      card.setAttribute('data-alarm-id', alarm.id);
      var top = createTextElement('div', 'alarm-top');
      top.appendChild(createTextElement('strong', 'alarm-time', alarm.time));
      var toggle = createTextElement('button', 'switch');
      toggle.type = 'button';
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-checked', alarm.enabled ? 'true' : 'false');
      toggle.setAttribute('aria-label', (alarm.enabled ? '关闭 ' : '开启 ') + alarm.time + ' 闹钟');
      toggle.addEventListener('click', function () { toggleAlarm(alarm.id); });
      top.appendChild(toggle);
      card.appendChild(top);
      card.appendChild(createTextElement('p', 'alarm-title', alarm.label || '闹钟'));
      card.appendChild(createTextElement('p', 'alarm-meta', repeatLabel(alarm) + ' · ' + toneLabel(alarm.toneId)));
      card.appendChild(createTextElement('p', 'alarm-next', alarmNextText(alarm, now)));
      var actions = createTextElement('div', 'alarm-actions');
      var edit = createTextElement('button', 'text-btn', '编辑');
      edit.type = 'button'; edit.setAttribute('aria-label', '编辑 ' + alarm.time + ' 闹钟');
      edit.addEventListener('click', function () { openAlarmForm(alarm.id); });
      var del = createTextElement('button', 'text-btn danger', '删除');
      del.type = 'button'; del.setAttribute('aria-label', '删除 ' + alarm.time + ' 闹钟');
      del.addEventListener('click', function () { deleteAlarm(alarm.id); });
      actions.appendChild(edit); actions.appendChild(del);
      card.appendChild(actions);
      fragment.appendChild(card);
    });
    el.alarmList.appendChild(fragment);
    updateNextAlarm(now);
  }
  function refreshAlarmNextLabels(now) {
    setText(el.alarmSummary, alarmSummaryText(now));
    Array.prototype.forEach.call(el.alarmList.querySelectorAll('.alarm-card'), function (card) {
      var alarm = getAlarm(card.getAttribute('data-alarm-id'));
      if (alarm) setText(card.querySelector('.alarm-next'), alarmNextText(alarm, now));
    });
    updateNextAlarm(now);
  }
  function toggleAlarm(id) {
    var alarm = getAlarm(id);
    if (!alarm) return;
    var now = getNow();
    if (alarm.enabled) {
      alarm.enabled = false;
      alarm.nextAt = null;
      alarm.snoozeUntil = null;
      showToast('已关闭 ' + alarm.time + ' 的闹钟。');
    } else {
      alarm.enabled = true;
      alarm.snoozeUntil = null;
      alarm.nextAt = computeNextAt(alarm, now);
      showToast('已开启 ' + alarm.time + ' 的闹钟 · ' + formatDayHM(alarm.nextAt, now));
    }
    saveAlarms();
    renderAlarms();
  }
  function deleteAlarm(id) {
    var alarm = getAlarm(id);
    if (!alarm) return;
    state.alarms = state.alarms.filter(function (a) { return a.id !== id; });
    saveAlarms();
    renderAlarms();
    showToast('闹钟已删除。');
  }

  /* ----------------------------------------------------------------------
     闹钟编辑弹窗与试听
     ---------------------------------------------------------------------- */
  function fillToneSelect(select) {
    select.textContent = '';
    RINGTONES.forEach(function (tone) {
      var opt = document.createElement('option');
      opt.value = tone.id; opt.textContent = tone.label;
      select.appendChild(opt);
    });
  }
  fillToneSelect(el.alarmTone);
  fillToneSelect(el.timerTone);
  var defaultTone = validTone(storage.get(K.defaultTone));
  el.alarmTone.value = defaultTone;
  var savedTimerTone = validTone(storage.get(K.timerTone));
  el.timerTone.value = savedTimerTone;
  var lastFocusBeforeModal = null;

  function defaultAlarmTime() {
    var now = new Date(getNow());
    var mins = now.getHours() * 60 + now.getMinutes() + 5;
    mins = Math.ceil(mins / 5) * 5;
    mins = mins % 1440;
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }
  function formRepeatValue() { return REPEAT_LABELS[el.alarmRepeat.value] ? el.alarmRepeat.value : 'once'; }
  function updateAlarmFormHint() {
    var text = el.alarmTime.value;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) {
      el.alarmFormHint.textContent = '先选一个时间，再保存。';
      el.alarmFormHint.classList.remove('is-error');
      return;
    }
    var next = computeNextAt({ time: text, repeat: formRepeatValue() }, getNow());
    el.alarmFormHint.classList.remove('is-error');
    if (next) el.alarmFormHint.textContent = '下一次会在 ' + formatDayHM(next, getNow()) + ' 响起 · 还有 ' + formatCompact(next - getNow()) + '。';
    else el.alarmFormHint.textContent = '这个时间在最近几天没有合适的日期。';
  }
  function updatePreviewButton() {
    setText(el.tonePreviewBtn, ringMode === 'preview' ? '停止试听' : '试听');
  }
  function openAlarmForm(editId) {
    var alarm = editId ? getAlarm(editId) : null;
    state.editingAlarmId = alarm ? alarm.id : null;
    el.alarmFormTitle.textContent = alarm ? '编辑闹钟' : '新建闹钟';
    el.alarmSave.textContent = alarm ? '保存修改' : '保存闹钟';
    el.alarmTime.value = alarm ? alarm.time : defaultAlarmTime();
    el.alarmRepeat.value = alarm ? alarm.repeat : 'once';
    el.alarmLabel.value = alarm ? alarm.label : '';
    el.alarmTone.value = alarm ? alarm.toneId : defaultTone;
    lastFocusBeforeModal = document.activeElement;
    el.alarmModal.hidden = false;
    document.body.classList.add('modal-open');
    updateAlarmFormHint();
    window.setTimeout(function () { try { el.alarmTime.focus(); } catch (error) { /* 忽略 */ } }, 30);
  }
  function closeAlarmForm() {
    if (el.alarmModal.hidden) return;
    if (ringMode === 'preview') stopPreview();
    el.alarmModal.hidden = true;
    document.body.classList.toggle('modal-open', !el.alertLayer.hidden);
    state.editingAlarmId = null;
    if (lastFocusBeforeModal && typeof lastFocusBeforeModal.focus === 'function') {
      try { lastFocusBeforeModal.focus(); } catch (error) { /* 忽略 */ }
    }
    lastFocusBeforeModal = null;
  }
  el.addAlarmBtn.addEventListener('click', function () { openAlarmForm(null); });
  el.alarmClose.addEventListener('click', closeAlarmForm);
  el.alarmCancel.addEventListener('click', closeAlarmForm);
  el.alarmModal.addEventListener('click', function (event) { if (event.target === el.alarmModal) closeAlarmForm(); });
  el.alarmTime.addEventListener('input', updateAlarmFormHint);
  el.alarmTime.addEventListener('change', updateAlarmFormHint);
  el.alarmRepeat.addEventListener('change', updateAlarmFormHint);
  el.alarmTone.addEventListener('change', function () {
    if (ringMode === 'preview') stopPreview();
    updateAlarmFormHint();
  });
  el.tonePreviewBtn.addEventListener('click', function () {
    if (ringMode === 'preview') {
      stopPreview();
      return;
    }
    startRing(el.alarmTone.value, 'preview');
  });
  el.alarmForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var time = el.alarmTime.value;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      el.alarmFormHint.textContent = '先选一个有效的时间（小时 00–23，分钟 00–59）。';
      el.alarmFormHint.classList.add('is-error');
      try { el.alarmTime.focus(); } catch (error) { /* 忽略 */ }
      return;
    }
    if (ringMode === 'preview') stopPreview();
    var now = getNow();
    var repeat = formRepeatValue();
    var label = el.alarmLabel.value.trim().slice(0, 24);
    var toneId = validTone(el.alarmTone.value);
    var alarm;
    if (state.editingAlarmId) {
      alarm = getAlarm(state.editingAlarmId);
      if (!alarm) return closeAlarmForm();
      alarm.time = time; alarm.label = label; alarm.repeat = repeat; alarm.toneId = toneId;
      alarm.enabled = true; alarm.snoozeUntil = null;
      alarm.nextAt = computeNextAt(alarm, now);
    } else {
      alarm = { id: newAlarmId(), time: time, label: label, repeat: repeat, toneId: toneId, enabled: true, nextAt: null, snoozeUntil: null, createdAt: now };
      alarm.nextAt = computeNextAt(alarm, now);
      state.alarms.push(alarm);
    }
    state.defaultTone = toneId;
    defaultTone = toneId;
    storage.set(K.defaultTone, toneId);
    saveAlarms();
    closeAlarmForm();
    renderAlarms();
    if (alarm.nextAt) showToast('闹钟已保存 · ' + (alarm.label || alarm.time) + ' ' + formatDayHM(alarm.nextAt, now));
    window.setTimeout(function () { masterTick(); }, 70);
  });

  /* ----------------------------------------------------------------------
     铃声播放：一个共享的 audio，循环响铃直到关掉 / 小睡；试听只放一遍
     ---------------------------------------------------------------------- */
  var ringMode = 'idle'; // idle | preview | alert
  var ringToneId = null;
  var ringFallbackUsed = false;
  function tryPlayRing() {
    var result;
    try { result = el.ringAudio.play(); } catch (error) { result = null; }
    if (result && typeof result.then === 'function') {
      result.then(function () { if (ringMode === 'alert') el.alertPlay.hidden = true; }).catch(ringPlayBlocked);
    } else if (!result) {
      ringPlayBlocked();
    }
  }
  function ringPlayBlocked() {
    if (ringMode === 'preview') {
      stopPreview();
      showToast('浏览器拦住了试听。先点一下页面，再按「试听」。');
    } else if (ringMode === 'alert') {
      el.alertPlay.hidden = false;
    }
  }
  function startRing(toneId, mode) {
    var tone = toneById[validTone(toneId)];
    if (ringMode === 'preview') stopPreview();
    else if (ringMode === 'alert') { try { el.ringAudio.pause(); } catch (error) { /* 忽略 */ } }
    ringMode = mode;
    ringToneId = tone.id;
    ringFallbackUsed = false;
    el.ringAudio.loop = mode !== 'preview';
    el.ringAudio.src = 'assets/ringtones/' + tone.slug + '.m4a';
    if (mode === 'preview') setText(el.tonePreviewBtn, '停止试听');
    tryPlayRing();
  }
  function stopPreview() {
    if (ringMode === 'preview') {
      ringMode = 'idle'; ringToneId = null;
      try { el.ringAudio.pause(); } catch (error) { /* 忽略 */ }
    }
    setText(el.tonePreviewBtn, '试听');
  }
  function stopRingPlayback() {
    ringMode = 'idle'; ringToneId = null;
    try { el.ringAudio.pause(); } catch (error) { /* 忽略 */ }
    el.alertPlay.hidden = true;
    setText(el.tonePreviewBtn, '试听');
  }
  el.alertPlay.addEventListener('click', function () {
    if (!state.activeAlert) return;
    if (ringMode !== 'alert') startRing(state.activeAlert.toneId, 'alert');
    else tryPlayRing();
  });
  el.ringAudio.addEventListener('ended', function () {
    if (ringMode === 'preview') { ringMode = 'idle'; ringToneId = null; setText(el.tonePreviewBtn, '试听'); }
  });
  el.ringAudio.addEventListener('error', function () {
    if (!ringToneId || ringMode === 'idle') return;
    var tone = toneById[ringToneId];
    if (!ringFallbackUsed && tone) {
      ringFallbackUsed = true;
      el.ringAudio.src = 'assets/ringtones/' + tone.slug + '.wav';
      tryPlayRing();
    } else if (ringMode === 'alert') {
      el.alertPlay.hidden = false;
      showToast('铃声没能加载，点一下提醒卡片再试试。');
    } else {
      stopPreview();
      showToast('这个铃声暂时没能播放，换一个试试。');
    }
  });

  /* ----------------------------------------------------------------------
     响铃 / 倒计时结束提醒弹层
     ---------------------------------------------------------------------- */
  function saveActiveAlert() {
    if (state.activeAlert) storage.set(K.activeAlert, JSON.stringify(state.activeAlert));
    else storage.remove(K.activeAlert);
  }
  function renderAlert(alert) {
    state.activeAlert = alert;
    setText(el.alertKicker, alert.kicker);
    setText(el.alertTime, alert.timeText);
    setText(el.alertTitle, alert.title);
    setText(el.alertSub, alert.sub);
    el.alertSnooze.hidden = alert.type !== 'alarm';
    setText(el.alertDismiss, alert.type === 'alarm' ? '知道了，关掉' : '知道了');
    el.alertPlay.hidden = true;
    el.alertPlay.textContent = '轻点这里播放铃声';
    el.alertLayer.hidden = false;
    document.body.classList.add('modal-open');
    saveActiveAlert();
    startRing(alert.toneId, 'alert');
    window.setTimeout(function () { try { el.alertDialog.focus(); } catch (error) { /* 忽略 */ } }, 30);
  }
  function showAlarmAlert(alarm, isSnooze) {
    var now = getNow();
    var date = new Date(now);
    var timeText = pad2(date.getHours()) + ':' + pad2(date.getMinutes());
    var tone = toneLabel(alarm.toneId);
    var kicker = isSnooze ? '小睡结束 · SNOOZE' : '闹钟 · ' + repeatLabel(alarm).toUpperCase();
    var title = alarm.label || (isSnooze ? '小睡时间到啦' : '闹钟响啦');
    var sub = tone + ' · ' + (alarm.repeat === 'once' ? '仅此一次' : repeatLabel(alarm) + ' ' + alarm.time) + ' · 按「知道了」停铃，或小睡 5 分钟。';
    renderAlert({ type: 'alarm', alarmId: alarm.id, toneId: alarm.toneId, kicker: kicker, timeText: timeText, title: title, sub: sub, snooze: isSnooze, startedAt: now });
  }
  function showTimerAlert() {
    var now = getNow();
    var date = new Date(now);
    var timeText = pad2(date.getHours()) + ':' + pad2(date.getMinutes());
    var mins = Math.max(1, Math.round(state.timer.totalMs / 60000));
    renderAlert({
      type: 'timer', toneId: state.timer.toneId || '10', kicker: '倒计时 · COUNTDOWN', timeText: timeText,
      title: '时间到啦', sub: '这一段 ' + mins + ' 分钟走完啦。起来动一动，喝口水，慢慢来。', snooze: false, startedAt: now
    });
  }
  function closeAlertOverlay() {
    el.alertLayer.hidden = true;
    stopRingPlayback();
    state.activeAlert = null;
    saveActiveAlert();
    document.body.classList.toggle('modal-open', !el.alarmModal.hidden);
  }
  function afterAlertClosed() {
    window.setTimeout(function () { masterTick(); }, 60);
  }
  el.alertDismiss.addEventListener('click', function () {
    if (!state.activeAlert) return;
    var type = state.activeAlert.type;
    if (type === 'timer') resetTimerAfterAlert();
    closeAlertOverlay();
    try { byId('main').focus(); } catch (error) { /* 忽略 */ }
    afterAlertClosed();
  });
  el.alertSnooze.addEventListener('click', function () {
    if (!state.activeAlert || state.activeAlert.type !== 'alarm') return;
    var alarm = getAlarm(state.activeAlert.alarmId);
    if (alarm) {
      alarm.snoozeUntil = getNow() + 5 * 60 * 1000;
      saveAlarms();
    }
    closeAlertOverlay();
    renderAlarms();
    showToast('好，5 分钟后再叫你。');
    afterAlertClosed();
  });

  /* ----------------------------------------------------------------------
     倒计时：可自定义分秒，跑完弹窗响铃，重开页面也能续上
     ---------------------------------------------------------------------- */
  function saveTimer() { storage.set(K.timer, JSON.stringify(state.timer)); }
  function readTimer() {
    var raw = safeParse(storage.get(K.timer));
    var timer = { status: 'idle', totalMs: 25 * 60000, remainingMs: 25 * 60000, endAt: 0, toneId: savedTimerTone };
    if (raw && typeof raw === 'object') {
      var statuses = ['idle', 'running', 'paused', 'finished'];
      if (statuses.indexOf(raw.status) >= 0) timer.status = raw.status;
      if (finite(raw.totalMs) && raw.totalMs >= 1000 && raw.totalMs <= 180 * 60000 + 59000) timer.totalMs = raw.totalMs;
      if (finite(raw.remainingMs)) timer.remainingMs = clamp(raw.remainingMs, 0, timer.totalMs);
      if (finite(raw.endAt)) timer.endAt = raw.endAt;
      timer.toneId = validTone(raw.toneId || savedTimerTone);
    }
    if (timer.status === 'running' && (!finite(timer.endAt) || timer.endAt <= 0)) {
      timer.status = 'idle'; timer.remainingMs = timer.totalMs;
    }
    if (timer.status !== 'running') timer.endAt = 0;
    return timer;
  }
  state.timer = readTimer();
  el.timerTone.value = state.timer.toneId;
  function timerInputsToMs() {
    var minutes = clamp(parseInt(el.timerMinutes.value, 10) || 0, 0, 180);
    var seconds = clamp(parseInt(el.timerSeconds.value, 10) || 0, 0, 59);
    return (minutes * 60 + seconds) * 1000;
  }
  function setTimerInputs(totalMs) {
    var mins = Math.round(totalMs / 60000);
    el.timerMinutes.value = String(Math.floor(totalMs / 60000));
    el.timerSeconds.value = String(Math.floor((totalMs % 60000) / 1000));
    if (mins < 1 && totalMs >= 1000) el.timerMinutes.value = String(Math.max(1, Math.round(totalMs / 60000)));
  }
  function setTimerPresetState() {
    var idle = state.timer.status === 'idle';
    var current = idle ? timerInputsToMs() : state.timer.totalMs;
    el.timerPresets.forEach(function (button) {
      button.disabled = !idle;
      button.setAttribute('aria-pressed', idle && parseInt(button.getAttribute('data-timer-min'), 10) * 60000 === current ? 'true' : 'false');
    });
  }
  function updateTimerDisplay(now) {
    var timer = state.timer;
    var remaining;
    if (timer.status === 'running') remaining = Math.max(0, timer.endAt - now);
    else if (timer.status === 'paused') remaining = timer.remainingMs;
    else if (timer.status === 'finished') remaining = 0;
    else remaining = timerInputsToMs();
    var text = formatDurationClock(remaining);
    if (text !== state.lastTimerText) { state.lastTimerText = text; el.timerDisplay.textContent = text; }
    var fraction = 0;
    if (timer.status === 'running' || timer.status === 'paused') fraction = clamp(remaining / Math.max(1, timer.totalMs), 0, 1);
    else if (timer.status === 'idle') fraction = 1;
    var rounded = Math.round(fraction * 1000) / 1000;
    if (rounded !== state.lastTimerFrac) { state.lastTimerFrac = rounded; el.timerBar.style.transform = 'scaleX(' + rounded + ')'; }
  }
  function renderTimer(now) {
    now = finite(now) ? now : getNow();
    var timer = state.timer;
    var idle = timer.status === 'idle';
    el.timerIdleControls.hidden = !idle;
    el.timerActiveControls.hidden = idle;
    el.timerMinutes.disabled = !idle;
    el.timerSeconds.disabled = !idle;
    el.timerToggle.textContent = timer.status === 'paused' ? '继续' : '暂停';
    setTimerPresetState();
    if (idle) setText(el.timerTip, '时间到了会弹出来响铃，不要求你放下手上的事。');
    else if (timer.status === 'paused') setText(el.timerTip, '已经停在这里了。准备好了，再点「继续」。');
    else if (timer.status === 'running') setText(el.timerTip, '倒计时进行中。离开这一页再回来，也会接着走。');
    else if (timer.status === 'finished') setText(el.timerTip, '这一段走完啦。');
    updateTimerDisplay(now);
  }
  function readTimerTone() { var tone = validTone(el.timerTone.value); storage.set(K.timerTone, tone); return tone; }
  el.timerTone.addEventListener('change', function () { state.timer.toneId = readTimerTone(); if (state.timer.status !== 'idle') saveTimer(); });
  el.timerMinutes.addEventListener('input', function () { if (state.timer.status === 'idle') { updateTimerDisplay(getNow()); setTimerPresetState(); } });
  el.timerSeconds.addEventListener('input', function () { if (state.timer.status === 'idle') { updateTimerDisplay(getNow()); setTimerPresetState(); } });
  el.timerPresets.forEach(function (button) {
    button.addEventListener('click', function () {
      if (state.timer.status !== 'idle') return;
      var mins = parseInt(button.getAttribute('data-timer-min'), 10) || 25;
      setTimerInputs(mins * 60000);
      updateTimerDisplay(getNow());
      setTimerPresetState();
    });
  });
  el.timerStart.addEventListener('click', function () {
    var total = timerInputsToMs();
    if (total < 1000) { showToast('至少给它 1 秒。'); try { el.timerSeconds.focus(); } catch (error) { /* 忽略 */ } return; }
    state.timer.totalMs = total;
    state.timer.remainingMs = total;
    state.timer.endAt = getNow() + total;
    state.timer.status = 'running';
    state.timer.toneId = readTimerTone();
    saveTimer();
    renderTimer(getNow());
    el.timerToggle.focus({ preventScroll: true });
  });
  el.timerToggle.addEventListener('click', function () {
    var timer = state.timer;
    var now = getNow();
    if (timer.status === 'running') {
      timer.remainingMs = Math.max(0, timer.endAt - now);
      timer.status = timer.remainingMs > 0 ? 'paused' : 'finished';
      timer.endAt = 0;
    } else if (timer.status === 'paused') {
      timer.endAt = now + timer.remainingMs;
      timer.status = 'running';
    }
    saveTimer(); renderTimer(now);
  });
  el.timerReset.addEventListener('click', function () {
    state.timer.status = 'idle';
    state.timer.endAt = 0;
    state.timer.remainingMs = state.timer.totalMs;
    setTimerInputs(state.timer.totalMs);
    state.timer.toneId = readTimerTone();
    saveTimer(); renderTimer(getNow());
  });
  function tickTimer(now) {
    var timer = state.timer;
    if (timer.status === 'running' && now >= timer.endAt) {
      timer.status = 'finished'; timer.remainingMs = 0; timer.endAt = 0;
      saveTimer(); renderTimer(now);
    }
    if (timer.status === 'finished' && !state.activeAlert) showTimerAlert();
    if (timer.status !== 'finished') updateTimerDisplay(now);
  }
  function resetTimerAfterAlert() {
    state.timer.status = 'idle';
    state.timer.endAt = 0;
    state.timer.remainingMs = state.timer.totalMs;
    setTimerInputs(state.timer.totalMs);
    saveTimer(); renderTimer(getNow());
  }

  /* ----------------------------------------------------------------------
     秒表：暂停后也能离开，分段列表保存在本机
     ---------------------------------------------------------------------- */
  function readStopwatch() {
    var raw = safeParse(storage.get(K.stopwatch));
    var result = { running: false, accumulatedMs: 0, startedAt: 0, laps: [] };
    if (raw && typeof raw === 'object') {
      result.running = raw.running === true && finite(raw.startedAt);
      result.accumulatedMs = finite(raw.accumulatedMs) ? Math.max(0, raw.accumulatedMs) : 0;
      result.startedAt = finite(raw.startedAt) ? raw.startedAt : 0;
      if (Array.isArray(raw.laps)) result.laps = raw.laps.filter(finite).map(function (n) { return Math.max(0, n); }).slice(-99);
    }
    return result;
  }
  state.stopwatch = readStopwatch();
  function saveStopwatch() { storage.set(K.stopwatch, JSON.stringify(state.stopwatch)); }
  function stopwatchElapsed() {
    var sw = state.stopwatch;
    return sw.accumulatedMs + (sw.running ? Math.max(0, Date.now() - sw.startedAt) : 0);
  }
  function renderLapList() {
    el.lapList.textContent = '';
    var laps = state.stopwatch.laps;
    el.lapEmpty.hidden = laps.length > 0;
    el.clearLaps.disabled = laps.length === 0;
    var fragment = document.createDocumentFragment();
    for (var i = laps.length - 1; i >= 0; i -= 1) {
      var total = laps[i];
      var previous = i > 0 ? laps[i - 1] : 0;
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.textContent = '第 ' + (i + 1) + ' 圈 · ' + formatStopwatch(total - previous);
      var value = document.createElement('span');
      value.textContent = formatStopwatch(total);
      li.appendChild(name); li.appendChild(value); fragment.appendChild(li);
    }
    el.lapList.appendChild(fragment);
  }
  function renderStopwatch() {
    var sw = state.stopwatch;
    setText(el.stopwatchDisplay, formatStopwatch(stopwatchElapsed()));
    setText(el.stopwatchToggle, sw.running ? '暂停' : (stopwatchElapsed() > 0 ? '继续' : '开始'));
    el.stopwatchLap.disabled = !sw.running;
    el.stopwatchReset.disabled = sw.running || stopwatchElapsed() <= 0;
    el.clearLaps.disabled = sw.running || sw.laps.length === 0;
  }
  function updateStopwatchTicker() {
    if (state.stopwatchTimer) { window.clearInterval(state.stopwatchTimer); state.stopwatchTimer = 0; }
    if (state.stopwatch.running && state.activeTab === 'stopwatch' && !document.hidden) {
      state.stopwatchTimer = window.setInterval(renderStopwatch, 50);
    }
  }
  el.stopwatchToggle.addEventListener('click', function () {
    var sw = state.stopwatch;
    if (sw.running) {
      sw.accumulatedMs = stopwatchElapsed();
      sw.running = false;
      sw.startedAt = 0;
    } else {
      sw.startedAt = Date.now();
      sw.running = true;
    }
    saveStopwatch(); renderStopwatch(); updateStopwatchTicker();
  });
  el.stopwatchLap.addEventListener('click', function () {
    if (!state.stopwatch.running) return;
    state.stopwatch.laps.push(stopwatchElapsed());
    if (state.stopwatch.laps.length > 99) state.stopwatch.laps.shift();
    saveStopwatch(); renderLapList(); renderStopwatch();
  });
  el.stopwatchReset.addEventListener('click', function () {
    if (state.stopwatch.running) return;
    state.stopwatch = { running: false, accumulatedMs: 0, startedAt: 0, laps: [] };
    saveStopwatch(); renderStopwatch(); renderLapList(); updateStopwatchTicker();
  });
  el.clearLaps.addEventListener('click', function () {
    if (state.stopwatch.running || !state.stopwatch.laps.length) return;
    state.stopwatch.laps = [];
    saveStopwatch(); renderLapList(); renderStopwatch();
  });

  /* ----------------------------------------------------------------------
     世界时间：可添加 / 移除城市，默认四座
     ---------------------------------------------------------------------- */
  function readWorldIds() {
    var raw = safeParse(storage.get(K.world));
    if (!Array.isArray(raw)) return DEFAULT_WORLD.slice();
    return raw.filter(function (id, index, array) { return CITIES[id] && array.indexOf(id) === index; });
  }
  state.worldIds = readWorldIds();
  var worldFormatters = {};
  function worldTimeParts(nowMs, tz) {
    var formatter = worldFormatters[tz];
    if (!formatter) {
      try {
        formatter = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', month: 'numeric', day: 'numeric', weekday: 'short' });
      } catch (error) { formatter = null; }
      worldFormatters[tz] = formatter;
    }
    if (!formatter) return null;
    var parts = formatter.formatToParts(new Date(nowMs)), out = {};
    parts.forEach(function (part) { if (part.type !== 'literal') out[part.type] = part.value; });
    return { time: (out.hour === '24' ? '00' : out.hour) + ':' + out.minute, date: out.month + '月' + out.day + '日 ' + out.weekday };
  }
  function fillWorldSelect() {
    el.worldSelect.textContent = '';
    var available = Object.keys(CITIES).filter(function (id) { return state.worldIds.indexOf(id) < 0; });
    if (!available.length) {
      var none = document.createElement('option'); none.value = ''; none.textContent = '已经放满啦'; el.worldSelect.appendChild(none);
      el.worldAddBtn.disabled = true; return;
    }
    available.forEach(function (id) {
      var opt = document.createElement('option'); opt.value = id; opt.textContent = CITIES[id].name; el.worldSelect.appendChild(opt);
    });
    el.worldAddBtn.disabled = false;
  }
  function renderWorldClocks(now) {
    now = finite(now) ? now : getNow();
    el.worldGrid.textContent = '';
    if (!state.worldIds.length) {
      var empty = createTextElement('p', 'world-empty', '还没有添加城市。从上面的列表里选一座吧。');
      el.worldGrid.appendChild(empty);
    }
    var fragment = document.createDocumentFragment();
    state.worldIds.forEach(function (id) {
      var city = CITIES[id]; if (!city) return;
      var parts = worldTimeParts(now, city.tz) || { time: '--:--', date: '' };
      var card = createTextElement('div', 'world-card');
      card.appendChild(createTextElement('span', 'world-name', city.name));
      var time = createTextElement('div', 'world-time', parts.time); time.setAttribute('data-world-time', id); card.appendChild(time);
      var date = createTextElement('div', 'world-date', parts.date); date.setAttribute('data-world-date', id); card.appendChild(date);
      var remove = createTextElement('button', 'world-remove', '×'); remove.type = 'button'; remove.setAttribute('aria-label', '从世界时间移除' + city.name);
      remove.addEventListener('click', function () {
        state.worldIds = state.worldIds.filter(function (x) { return x !== id; });
        storage.set(K.world, JSON.stringify(state.worldIds));
        renderWorldClocks(getNow()); fillWorldSelect();
      });
      card.appendChild(remove); fragment.appendChild(card);
    });
    el.worldGrid.appendChild(fragment);
    fillWorldSelect();
  }
  el.worldAddBtn.addEventListener('click', function () {
    var id = el.worldSelect.value;
    if (!id || !CITIES[id] || state.worldIds.indexOf(id) >= 0) return;
    state.worldIds.push(id);
    storage.set(K.world, JSON.stringify(state.worldIds));
    renderWorldClocks(getNow());
  });
  function tickWorld(now) {
    if (state.activeTab !== 'world') return;
    var minute = Math.floor(now / 60000);
    if (minute === state.lastWorldMinute) return;
    state.lastWorldMinute = minute;
    Array.prototype.forEach.call(el.worldGrid.querySelectorAll('[data-world-time]'), function (node) {
      var id = node.getAttribute('data-world-time'); var city = CITIES[id]; if (!city) return;
      var parts = worldTimeParts(now, city.tz); if (!parts) return;
      setText(node, parts.time);
      var dateNode = el.worldGrid.querySelector('[data-world-date="' + id + '"]');
      setText(dateNode, parts.date);
    });
  }

  /* ----------------------------------------------------------------------
     标签切换、键盘与弹层焦点
     ---------------------------------------------------------------------- */
  function activateTab(name, focusTab) {
    if (TAB_NAMES.indexOf(name) < 0) name = 'alarms';
    state.activeTab = name;
    tabs.forEach(function (tab, index) {
      var active = TAB_NAMES[index] === name;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
      tab.classList.toggle('is-active', active);
    });
    [el.panelAlarms, el.panelTimer, el.panelStopwatch, el.panelWorld].forEach(function (panel, index) {
      panel.hidden = TAB_NAMES[index] !== name;
    });
    if (focusTab) {
      for (var i = 0; i < tabs.length; i += 1) if (TAB_NAMES[i] === name) { try { tabs[i].focus(); } catch (error) { /* 忽略 */ } break; }
    }
    if (name === 'alarms') renderAlarms();
    else if (name === 'timer') renderTimer(getNow());
    else if (name === 'stopwatch') { renderStopwatch(); renderLapList(); }
    else if (name === 'world') { state.lastWorldMinute = -1; renderWorldClocks(getNow()); tickWorld(getNow()); }
    updateStopwatchTicker();
  }
  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { activateTab(TAB_NAMES[index]); });
    tab.addEventListener('keydown', function (event) {
      var next = index;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      activateTab(TAB_NAMES[next], true);
    });
  });

  function visibleFocusable(container) {
    return Array.prototype.slice.call(container.querySelectorAll('button, [href], input, select, textarea, [tabindex]')).filter(function (node) {
      return !node.disabled && !node.hidden && node.getClientRects().length > 0 && node.getAttribute('tabindex') !== '-1';
    });
  }
  function trapFocus(container, event) {
    if (event.key !== 'Tab') return;
    var focusable = visibleFocusable(container);
    if (!focusable.length) { event.preventDefault(); return; }
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  document.addEventListener('keydown', function (event) {
    if (!el.alertLayer.hidden) { if (event.key === 'Tab') trapFocus(el.alertDialog, event); return; }
    if (!el.alarmModal.hidden) {
      if (event.key === 'Escape') { event.preventDefault(); closeAlarmForm(); }
      else if (event.key === 'Tab') trapFocus(el.alarmDialog, event);
    }
  });

  /* ----------------------------------------------------------------------
     屏幕常亮：支持的浏览器才显示按钮；不可用或没权限时只是安静地退回
     ---------------------------------------------------------------------- */
  state.wakeDesired = storage.get(K.wake) === 'on';
  function paintWakeToggle() {
    if (!el.wakeToggle) return;
    el.wakeToggle.setAttribute('aria-pressed', state.wakeLock && state.wakeDesired ? 'true' : 'false');
    el.wakeToggle.setAttribute('title', state.wakeLock && state.wakeDesired ? '屏幕常亮中，点一下关闭' : (state.wakeDesired ? '正在准备屏幕常亮' : '让平板屏幕保持常亮'));
  }
  function tryAcquireWakeLock() {
    if (!state.wakeDesired || !('wakeLock' in navigator) || state.wakeLock) return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    try {
      navigator.wakeLock.request('screen').then(function (lock) {
        state.wakeLock = lock;
        paintWakeToggle();
        lock.addEventListener('release', function () {
          if (state.wakeLock === lock) { state.wakeLock = null; paintWakeToggle(); }
        });
      }).catch(function () {
        state.wakeLock = null;
        if (state.wakeDesired) { state.wakeDesired = false; storage.set(K.wake, 'off'); paintWakeToggle(); showToast('浏览器没有允许保持屏幕常亮。'); }
      });
    } catch (error) { state.wakeLock = null; paintWakeToggle(); }
  }
  if (el.wakeToggle) {
    if ('wakeLock' in navigator) {
      el.wakeToggle.hidden = false;
      paintWakeToggle();
      el.wakeToggle.addEventListener('click', function () {
        if (state.wakeDesired) {
          state.wakeDesired = false;
          storage.set(K.wake, 'off');
          if (state.wakeLock) { try { state.wakeLock.release(); } catch (error) { /* 忽略 */ } state.wakeLock = null; }
          paintWakeToggle();
          showToast('已关闭屏幕常亮。');
        } else {
          state.wakeDesired = true;
          storage.set(K.wake, 'on');
          tryAcquireWakeLock();
          if (state.wakeDesired) showToast('已请求让屏幕保持常亮。');
        }
      });
    }
  }

  /* ----------------------------------------------------------------------
     每秒对齐的主时钟：显示、天光、闹钟、倒计时
     ---------------------------------------------------------------------- */
  function tickClock(now) {
    var date = new Date(now);
    var hh = pad2(date.getHours()), mm = pad2(date.getMinutes()), ss = pad2(date.getSeconds());
    var secondKey = hh + ':' + mm + ':' + ss;
    if (secondKey !== state.lastClockSecond) {
      state.lastClockSecond = secondKey;
      setText(el.clockHM, hh + ':' + mm);
      setText(el.clockSec, ss);
    }
    var day = localDayKey(now);
    if (day !== state.lastClockDay) {
      state.lastClockDay = day;
      setText(el.clockDate, (date.getMonth() + 1) + '月' + date.getDate() + '日 · ' + WEEKDAYS[date.getDay()]);
      setText(el.clockZone, browserTZ.replace(/_/g, ' '));
    }
    var hour = date.getHours();
    if (hour !== state.lastClockHour) {
      state.lastClockHour = hour;
      setText(el.greeting, greetingFor(hour));
    }
  }

  function tickAlarms(now) {
    if (state.activeAlert) return;
    var i, alarm;
    for (i = 0; i < state.alarms.length; i += 1) {
      alarm = state.alarms[i];
      if (alarm.snoozeUntil && finite(alarm.snoozeUntil) && now >= alarm.snoozeUntil) {
        alarm.snoozeUntil = null;
        saveAlarms();
        renderAlarms();
        showAlarmAlert(alarm, true);
        return;
      }
    }
    for (i = 0; i < state.alarms.length; i += 1) {
      alarm = state.alarms[i];
      if (alarm.enabled && finite(alarm.nextAt) && now >= alarm.nextAt) {
        if (alarm.repeat === 'once') {
          alarm.enabled = false; alarm.nextAt = null;
        } else {
          alarm.nextAt = computeNextAt(alarm, now);
        }
        saveAlarms();
        renderAlarms();
        showAlarmAlert(alarm, false);
        return;
      }
    }
  }

  function masterTick() {
    var now = getNow();
    tickClock(now);
    tickSun(now);
    tickAlarms(now);
    tickTimer(now);
    var minute = Math.floor(now / 60000);
    if (minute !== state.lastMinuteKey) {
      state.lastMinuteKey = minute;
      updateNextAlarm(now);
      if (state.activeTab === 'alarms') refreshAlarmNextLabels(now);
      if (state.activeTab === 'world') { state.lastWorldMinute = -1; tickWorld(now); }
      paintSyncStatus();
      maybeAutoSync();
      refreshIpLocation();
    } else {
      updateNextAlarm(now);
    }
    if (state.activeTab === 'timer') updateTimerDisplay(now);
    if (state.activeTab === 'world') tickWorld(now);
    if (state.sync && !state.syncing && Date.now() - state.lastSyncPaint > 60000) paintSyncStatus();
  }
  function tickAndReschedule() {
    masterTick();
    scheduleNextTick();
  }
  function scheduleNextTick() {
    if (state.tickTimer) window.clearTimeout(state.tickTimer);
    var now = getNow();
    var delay = 1000 - (now % 1000) + 10;
    if (delay < 40) delay += 1000;
    state.tickTimer = window.setTimeout(tickAndReschedule, Math.max(40, delay));
  }

  /* ----------------------------------------------------------------------
     首次加载与恢复
     ---------------------------------------------------------------------- */
  state.alarms = normaliseStoredAlarms();
  saveAlarms();
  state.activeTab = 'alarms';
  el.alarmTime.value = defaultAlarmTime();
  setTimerInputs(state.timer.totalMs);
  renderAlarms();
  renderTimer(getNow());
  renderStopwatch();
  renderLapList();
  renderWorldClocks(getNow());
  fillWorldSelect();
  paintSyncStatus();

  // 页面重载时如果闹钟 / 倒计时还在响，先把提醒卡片恢复出来（音频若被拦会显示手动按钮）。
  var storedAlert = safeParse(storage.get(K.activeAlert));
  if (storedAlert && (storedAlert.type === 'alarm' || storedAlert.type === 'timer') && finite(storedAlert.startedAt) && Date.now() - storedAlert.startedAt < 30 * 60 * 1000) {
    storedAlert.toneId = validTone(storedAlert.toneId);
    renderAlert(storedAlert);
  } else {
    storage.remove(K.activeAlert);
  }

  // 初始化：立刻画一遍、对齐到下一秒；若没有近期校准或缓存很旧，就静静对一次时。
  masterTick();
  scheduleNextTick();
  maybeAutoSync();
  refreshIpLocation();
  if (state.wakeDesired) tryAcquireWakeLock();

  document.addEventListener('visibilitychange', function () {
    updateStopwatchTicker();
    if (!document.hidden) {
      masterTick();
      scheduleNextTick();
      if (state.wakeDesired) tryAcquireWakeLock();
      maybeAutoSync();
      refreshIpLocation();
      if (state.activeTab === 'stopwatch') renderStopwatch();
      if (state.activeTab === 'world') { state.lastWorldMinute = -1; tickWorld(getNow()); }
      paintSyncStatus();
    }
  });
  window.addEventListener('online', function () { maybeAutoSync(); refreshIpLocation(); });
  window.addEventListener('pageshow', function () { masterTick(); });
})();
