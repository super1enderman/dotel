/* 雨夜时刻 · 自动 IP 定位
   免密钥、逐个回退的 IP 地理信息接口；只取近似城市 / 经纬度 / 时区用于日出日落。
   结果缓存 24 小时，不申请浏览器定位权限，也不上传任何自填信息。 */
(function () {
  'use strict';
  var KEY = 'lamp-clock-location-v1';
  var TTL = 24 * 60 * 60 * 1000;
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
  var cityByTz = {
    'Asia/Shanghai': 'shanghai', 'Asia/Chongqing': 'chengdu', 'Asia/Harbin': 'harbin', 'Asia/Urumqi': 'urumqi',
    'Asia/Hong_Kong': 'hongkong', 'Asia/Macau': 'hongkong', 'Asia/Taipei': 'taipei', 'Asia/Tokyo': 'tokyo',
    'Asia/Seoul': 'seoul', 'Asia/Singapore': 'singapore', 'Asia/Kuala_Lumpur': 'singapore',
    'Australia/Sydney': 'sydney', 'Australia/Melbourne': 'sydney', 'Europe/London': 'london', 'Europe/Dublin': 'london',
    'Europe/Paris': 'paris', 'Europe/Berlin': 'paris', 'Europe/Madrid': 'paris', 'Europe/Rome': 'paris', 'Europe/Amsterdam': 'paris',
    'America/New_York': 'newyork', 'America/Toronto': 'newyork', 'America/Los_Angeles': 'losangeles', 'America/Vancouver': 'losangeles'
  };
  var browserTZ = 'Asia/Shanghai';
  try { browserTZ = Intl.DateTimeFormat().resolvedOptions().timeZone || browserTZ; } catch (error) { /* 默认时区 */ }
  var autoCityId = cityByTz[browserTZ] || 'shanghai';

  function finite(n) { return typeof n === 'number' && isFinite(n); }
  function storageGet() { try { return window.localStorage.getItem(KEY); } catch (error) { return null; } }
  function storageSet(value) { try { window.localStorage.setItem(KEY, value); return true; } catch (error) { return false; } }
  function validTimezone(tz) {
    if (!tz || typeof tz !== 'string') return false;
    try { new Intl.DateTimeFormat('en', { timeZone: tz }).format(new Date()); return true; }
    catch (error) { return false; }
  }
  function distanceKm(lat1, lon1, lat2, lon2) {
    var rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  }
  function chooseName(rawCity, lat, lon) {
    var city = typeof rawCity === 'string' ? rawCity.trim() : '';
    if (city && /[\u3400-\u9fff]/.test(city)) return city.slice(0, 18);
    var best = null, bestDistance = Infinity;
    for (var id in CITIES) {
      if (!Object.prototype.hasOwnProperty.call(CITIES, id)) continue;
      var d = distanceKm(lat, lon, CITIES[id].lat, CITIES[id].lon);
      if (d < bestDistance) { bestDistance = d; best = CITIES[id]; }
    }
    if (best && bestDistance <= 180) return best.name;
    if (city && /^[\x20-\x7E]{2,24}$/.test(city)) return city;
    return 'IP 所在地';
  }
  function makeLocation(rawCity, lat, lon, tz, source) {
    if (!finite(lat) || !finite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    if (!validTimezone(tz)) tz = browserTZ;
    return { name: chooseName(rawCity, lat, lon), lat: lat, lon: lon, tz: tz, source: source, resolvedAt: Date.now() };
  }
  function readCache() {
    var raw = storageGet();
    if (!raw) return null;
    var loc;
    try { loc = JSON.parse(raw); } catch (error) { return null; }
    if (!loc || !finite(loc.lat) || !finite(loc.lon) || loc.lat < -90 || loc.lat > 90 || loc.lon < -180 || loc.lon > 180) return null;
    if (typeof loc.name !== 'string' || !loc.name || !validTimezone(loc.tz)) return null;
    if (!finite(loc.resolvedAt)) loc.resolvedAt = 0;
    return loc;
  }
  function isFresh(loc) { return !!loc && finite(loc.resolvedAt) && Date.now() - loc.resolvedAt < TTL; }
  function saveCache(loc) {
    if (!loc) return false;
    return storageSet(JSON.stringify({ name: loc.name, lat: loc.lat, lon: loc.lon, tz: loc.tz, source: loc.source || '', resolvedAt: loc.resolvedAt || Date.now() }));
  }
  function fallbackCity() {
    var base = CITIES[autoCityId] || CITIES.shanghai;
    return { key: 'tz:' + autoCityId + ':' + browserTZ, name: base.name + (cityByTz[browserTZ] ? '' : ' · 默认'), lat: base.lat, lon: base.lon, tz: browserTZ, ip: false };
  }
  function getActiveCity(loc) {
    if (loc && finite(loc.lat) && finite(loc.lon) && validTimezone(loc.tz)) {
      return { key: 'ip:' + loc.lat.toFixed(4) + ',' + loc.lon.toFixed(4) + ':' + loc.tz, name: loc.name || 'IP 所在地', lat: loc.lat, lon: loc.lon, tz: loc.tz, ip: true };
    }
    return fallbackCity();
  }
  function requestJSON(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (typeof XMLHttpRequest === 'undefined') { reject(new Error('no xhr')); return; }
      var xhr;
      try { xhr = new XMLHttpRequest(); xhr.open('GET', url, true); xhr.timeout = timeoutMs; xhr.responseType = 'text'; }
      catch (error) { reject(error); return; }
      xhr.onload = function () {
        if (xhr.status < 200 || xhr.status >= 300) { reject(new Error('HTTP ' + xhr.status)); return; }
        try { resolve(JSON.parse(xhr.responseText)); } catch (error) { reject(error); }
      };
      xhr.onerror = function () { reject(new Error('network')); };
      xhr.ontimeout = function () { reject(new Error('timeout')); };
      xhr.onabort = function () { reject(new Error('abort')); };
      try { xhr.send(null); } catch (error) { reject(error); }
    });
  }
  function stamp(url) { return url + (url.indexOf('?') < 0 ? '?' : '&') + '_loc=' + Date.now(); }

  /* 逐个尝试；每个都只在拿到近似城市 / 经纬度 / 时区时才算成功。 */
  var providers = [
    function ipinfo() {
      return requestJSON(stamp('https://ipinfo.io/json'), 3500).then(function (data) {
        if (!data || !data.loc) throw new Error('no loc');
        var parts = String(data.loc).split(',');
        var loc = makeLocation(data.city || data.region || '', parseFloat(parts[0]), parseFloat(parts[1]), data.timezone, 'ipinfo.io');
        if (!loc) throw new Error('bad loc'); return loc;
      });
    },
    function ipwho() {
      return requestJSON(stamp('https://ipwho.is/?lang=zh-CN'), 4500).then(function (data) {
        if (!data || data.success === false) throw new Error('ipwho failed');
        var tz = data.timezone && data.timezone.id ? data.timezone.id : data.timezone;
        var loc = makeLocation(data.city || data.region || '', Number(data.latitude), Number(data.longitude), tz, 'ipwho.is');
        if (!loc) throw new Error('bad loc'); return loc;
      });
    },
    function geojs() {
      return requestJSON(stamp('https://get.geojs.io/v1/ip/geo.json'), 3500).then(function (data) {
        if (!data) throw new Error('no data');
        var loc = makeLocation('', Number(data.latitude), Number(data.longitude), data.timezone, 'geojs.io');
        if (!loc) throw new Error('bad loc'); return loc;
      });
    },
    function freeipapi() {
      return requestJSON(stamp('https://freeipapi.com/api/json'), 4000).then(function (data) {
        if (!data) throw new Error('no data');
        var tz = Array.isArray(data.timeZones) ? data.timeZones[0] : '';
        var loc = makeLocation(data.cityName || data.regionName || '', Number(data.latitude), Number(data.longitude), tz, 'freeipapi.com');
        if (!loc) throw new Error('bad loc'); return loc;
      });
    }
  ];
  function fetchLocation(onlyFirst) {
    return new Promise(function (resolve, reject) {
      var index = 0;
      function next() {
        if (onlyFirst) { reject(new Error('all failed')); return; }
        if (index >= providers.length) { reject(new Error('all providers failed')); return; }
        var fn = providers[index++];
        var attempt;
        try { attempt = fn(); } catch (error) { attempt = Promise.reject(error); }
        attempt.then(resolve, next);
      }
      next();
    });
  }

  window.LampLocation = {
    key: KEY, ttlMs: TTL, browserTZ: browserTZ,
    readCache: readCache, saveCache: saveCache, isFresh: isFresh, fetchLocation: fetchLocation,
    getActiveCity: getActiveCity, fallbackCity: fallbackCity, validTimezone: validTimezone
  };
})();
