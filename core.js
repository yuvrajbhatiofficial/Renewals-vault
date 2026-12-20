/*
 * Renewals Vault core: dates, repeat cycles, status, calendar files (.ics), CSV and backups.
 * Plain ES5 so it runs on older iPhones (iOS 12 and newer). No libraries.
 */
(function (root) {
  'use strict';
  var RV = {};
  RV.VERSION = '1.0.0';
  RV.APP = 'renewals-vault';

  // ------------------------------------------------------------------ dates
  // Dates are kept as 'YYYY-MM-DD' strings in local time. Maths is done in UTC so DST never shifts a day.
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  RV.today = function (now) {
    var t = now || new Date();
    return isoOf(t.getFullYear(), t.getMonth() + 1, t.getDate());
  };
  RV.isIso = function (s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    return y >= 1900 && y <= 2200 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysIn(y, mo);
  };
  function daysIn(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  function parts(iso) { var p = String(iso).split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function utc(iso) { var p = parts(iso); return Date.UTC(p.y, p.m - 1, p.d); }
  RV.daysBetween = function (fromIso, toIso) { return Math.round((utc(toIso) - utc(fromIso)) / 86400000); };
  RV.addDays = function (iso, n) {
    var t = new Date(utc(iso) + n * 86400000);
    return isoOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  };
  // Adds whole months and keeps the day where it can (31 Jan + 1 month = 28 or 29 Feb).
  RV.addMonths = function (iso, n) {
    var p = parts(iso), total = p.y * 12 + (p.m - 1) + n;
    var y = Math.floor(total / 12), m = total - y * 12 + 1;
    return isoOf(y, m, Math.min(p.d, daysIn(y, m)));
  };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  RV.DATE_STYLES = { dmy: '19 Dec 2026', mdy: 'Dec 19, 2026', iso: '2026-12-19' };
  RV.fmtDate = function (iso, style) {
    if (!RV.isIso(iso)) return '';
    var p = parts(iso);
    if (style === 'iso') return iso;
    if (style === 'mdy') return MON[p.m - 1] + ' ' + p.d + ', ' + p.y;
    return p.d + ' ' + MON[p.m - 1] + ' ' + p.y;
  };
  RV.longToday = function (iso, style) {
    var p = parts(iso), wd = DAYS[new Date(utc(iso)).getUTCDay()];
    return style === 'mdy' ? wd + ', ' + MONTHS[p.m - 1] + ' ' + p.d : wd + ', ' + p.d + ' ' + MONTHS[p.m - 1];
  };

  // Reads a date typed by a person or found in a CSV. dayFirst decides 03/04/2027.
  RV.parseDate = function (s, dayFirst) {
    s = String(s === null || s === undefined ? '' : s).trim();
    if (!s) return '';
    var m, y, mo, d;
    if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T ].*)?$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2}|\d{4})$/.exec(s))) {
      var a = +m[1], b = +m[2];
      y = +m[3]; if (m[3].length === 2) y += 2000;
      if (a > 12 && b <= 12) { d = a; mo = b; }
      else if (b > 12 && a <= 12) { mo = a; d = b; }
      else if (dayFirst === false) { mo = a; d = b; }
      else { d = a; mo = b; }
    } else {
      var t = s.replace(/,/g, ' ').replace(/(\d)(st|nd|rd|th)\b/gi, '$1').replace(/\s+/g, ' ').trim().split(' ');
      var mi = -1, nums = [];
      for (var i = 0; i < t.length; i++) {
        var w = t[i].toLowerCase().replace(/[-.]/g, '');
        var k = monthIndex(w);
        if (k >= 0 && mi < 0) mi = k; else if (/^\d+$/.test(w)) nums.push(+w); else if (w) return '';
      }
      if (mi < 0 || nums.length !== 2) return '';
      mo = mi + 1;
      if (nums[0] > 31) { y = nums[0]; d = nums[1]; } else { d = nums[0]; y = nums[1]; }
      if (y < 100) y += 2000;
    }
    var iso = isoOf(y, mo, d);
    return RV.isIso(iso) ? iso : '';
  };
  function monthIndex(w) {
    if (w.length < 3) return -1;
    for (var i = 0; i < 12; i++) if (MONTHS[i].toLowerCase().indexOf(w) === 0 || (w === 'sept' && i === 8)) return i;
    return -1;
  }
  // True when a list of date strings has some like 03/04/2027 that could be read two ways.
  RV.ambiguousDates = function (list) {
    for (var i = 0; i < list.length; i++) {
      var m = /^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2}|\d{4})$/.exec(String(list[i] || '').trim());
      if (m && +m[1] <= 12 && +m[2] <= 12 && m[1] !== m[2]) return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ repeat cycles (in months)
  RV.CYCLES = [[0, 'Does not repeat'], [1, 'Every month'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Every year'],
    [24, 'Every 2 years'], [36, 'Every 3 years'], [60, 'Every 5 years'], [120, 'Every 10 years'], [180, 'Every 15 years'], [240, 'Every 20 years']];
  RV.cycleLabel = function (n) {
    n = +n || 0;
    for (var i = 0; i < RV.CYCLES.length; i++) if (RV.CYCLES[i][0] === n) return RV.CYCLES[i][1];
    if (n % 12 === 0) return 'Every ' + (n / 12) + ' years';
    return 'Every ' + n + ' months';
  };
  RV.cycleShort = function (n) {
    n = +n || 0;
    if (!n) return 'Once';
    if (n === 1) return 'Monthly';
    if (n === 12) return 'Yearly';
    if (n % 12 === 0) return n / 12 + ' years';
    return n + ' months';
  };
  // Reads "yearly", "6 months", "every 2 years", "quarterly", "12", "none".
  RV.parseCycle = function (s) {
    s = String(s === null || s === undefined ? '' : s).trim().toLowerCase();
    if (!s || /^(none|no|once|one time|one-time|never|does not repeat|-|0)$/.test(s)) return 0;
    if (/^(monthly|month|every month)$/.test(s)) return 1;
    if (/^(quarterly|quarter|every quarter)$/.test(s)) return 3;
    if (/^(half[- ]?yearly|half[- ]?year|biannual|semi[- ]?annual(ly)?|six[- ]?monthly)$/.test(s)) return 6;
    if (/^(yearly|annual|annually|year|every year|1 year|one year)$/.test(s)) return 12;
    var m = /^(?:every\s+)?(\d{1,3})\s*(m|mo|mon|month|months|y|yr|yrs|year|years)?$/.exec(s);
    if (m) {
      var n = +m[1], unit = m[2] || 'm';
      if (/^y/.test(unit)) n *= 12;
      return n > 0 && n <= 600 ? n : -1;
    }
    return -1;
  };

  // ------------------------------------------------------------------ categories
  RV.CATS = [
    { id: 'vehicle', label: 'Vehicle', color: '#007aff' },
    { id: 'docs', label: 'ID and documents', color: '#5856d6' },
    { id: 'insurance', label: 'Insurance', color: '#34c759' },
    { id: 'subs', label: 'Subscriptions', color: '#ff2d55' },
    { id: 'web', label: 'Domains and hosting', color: '#32ade6' },
    { id: 'home', label: 'Home', color: '#ff9500' },
    { id: 'health', label: 'Health', color: '#ff3b30' },
    { id: 'other', label: 'Other', color: '#8e8e93' }
  ];
  var CUSTOM_COLORS = ['#af52de', '#a2845e', '#30b0c7', '#ffcc00', '#00c7be', '#ff6482'];
  RV.allCats = function (data) {
    var out = RV.CATS.slice(0, RV.CATS.length - 1);
    (data && data.cats || []).forEach(function (c, i) { out.push({ id: c.id, label: c.label, color: CUSTOM_COLORS[i % CUSTOM_COLORS.length], custom: true }); });
    out.push(RV.CATS[RV.CATS.length - 1]);
    return out;
  };
  RV.catOf = function (data, id) {
    var all = RV.allCats(data);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return all[all.length - 1];
  };
  var CAT_WORDS = [
    ['vehicle', /vehicle|\bcars?\b|\bbikes?\b|scooter|motor|puc|pollution|fastag|\brc\b|registration|fitness|\bmot\b|road ?tax|tyre/],
    ['insurance', /insur|policy|cover/],
    ['docs', /document|passport|licen[cs]e|visa|\bid\b|identity|aadhaar|\bpan\b|card|permit/],
    ['subs', /subscri|netflix|spotify|prime|hotstar|youtube|apple|icloud|google one|membership|plan|\bapp\b|software|saas/],
    ['web', /domain|hosting|server|ssl|website|dns|vps|cloud/],
    ['home', /home|house|rent|lease|purifier|\bro\b|\bac\b|extinguisher|gas|lpg|warranty|appliance|pest/],
    ['health', /health|medical|doctor|checkup|check-up|vaccine|prescription|medicine|dental|eye/]
  ];
  // Finds a category for a CSV value. Returns an id, or '' when nothing fits.
  RV.matchCat = function (data, s) {
    s = String(s || '').trim().toLowerCase();
    if (!s) return '';
    var all = RV.allCats(data), i;
    for (i = 0; i < all.length; i++) if (all[i].id === s || all[i].label.toLowerCase() === s) return all[i].id;
    for (i = 0; i < CAT_WORDS.length; i++) if (CAT_WORDS[i][1].test(s)) return CAT_WORDS[i][0];
    return '';
  };

  // Quick picks in the add form. warn is days before; every is months.
  RV.PRESETS = [
    { name: 'Car insurance', cat: 'vehicle', every: 12, warn: 15 },
    { name: 'Bike insurance', cat: 'vehicle', every: 12, warn: 15 },
    { name: 'Pollution check (PUC)', cat: 'vehicle', every: 6, warn: 7 },
    { name: 'FASTag annual pass', cat: 'vehicle', every: 12, warn: 7 },
    { name: 'Vehicle service', cat: 'vehicle', every: 6, warn: 7 },
    { name: 'Driving licence', cat: 'docs', every: 0, warn: 60 },
    { name: 'Passport', cat: 'docs', every: 120, warn: 180 },
    { name: 'Visa', cat: 'docs', every: 0, warn: 60 },
    { name: 'Health insurance', cat: 'insurance', every: 12, warn: 30 },
    { name: 'Life insurance premium', cat: 'insurance', every: 12, warn: 15 },
    { name: 'Home insurance', cat: 'insurance', every: 12, warn: 15 },
    { name: 'Domain name', cat: 'web', every: 12, warn: 30 },
    { name: 'Web hosting', cat: 'web', every: 12, warn: 15 },
    { name: 'Phone plan', cat: 'subs', every: 1, warn: 3 },
    { name: 'Streaming subscription', cat: 'subs', every: 1, warn: 3 },
    { name: 'Gym membership', cat: 'subs', every: 12, warn: 7 },
    { name: 'Rent agreement', cat: 'home', every: 11, warn: 30 },
    { name: 'Water purifier service', cat: 'home', every: 6, warn: 7 },
    { name: 'Fire extinguisher refill', cat: 'home', every: 12, warn: 14 },
    { name: 'Health check-up', cat: 'health', every: 12, warn: 14 }
  ];

  // ------------------------------------------------------------------ status
  // overdue: date passed. due: inside its warning window. upcoming: within 90 days. later: after that.
  RV.warnOf = function (item, prefs) {
    var w = item.warn;
    return w === null || w === undefined || w === '' || isNaN(+w) ? (+prefs.warn || 0) : +w;
  };
  RV.statusOf = function (item, today, prefs) {
    if (item.arch) return 'archived';
    var days = RV.daysBetween(today, item.exp);
    if (days < 0) return 'overdue';
    if (days <= RV.warnOf(item, prefs)) return 'due';
    if (days <= 90) return 'upcoming';
    return 'later';
  };
  RV.whenText = function (days) {
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days === -1) return 'Yesterday';
    var a = Math.abs(days), s;
    if (a < 45) s = a + ' days';
    else if (a < 548 && Math.abs(a - 365) > 10) { var mo = Math.round(a / 30.44); s = mo + ' month' + (mo === 1 ? '' : 's'); }
    else { var y = Math.max(1, Math.round(a / 365.25)); s = y + ' year' + (y === 1 ? '' : 's'); }
    return days < 0 ? s + ' ago' : 'In ' + s;
  };
  RV.sortByDate = function (items) {
    return items.slice().sort(function (a, b) { return a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : String(a.name).localeCompare(String(b.name)); });
  };
  // Next expiry after a renewal. fromToday is for renewals done after the old date passed.
  RV.nextExpiry = function (item, fromToday, today) {
    var n = +item.every || 0;
    if (!n) return '';
    var base = fromToday ? today : item.exp, next = RV.addMonths(base, n), guard = 0;
    while (next <= today && guard++ < 600) next = RV.addMonths(next, n);
    return next;
  };
  RV.yearlyCost = function (items) {
    var t = 0;
    items.forEach(function (it) {
      if (it.arch || it.cost === '' || isNaN(+it.cost) || !(+it.every)) return;
      t += +it.cost * 12 / +it.every;
    });
    return Math.round(t * 100) / 100;
  };
  // Soft check for the reference field: full ID numbers, card numbers and passwords don't belong here.
  RV.looksSensitive = function (s) {
    s = String(s || '');
    if (/pass(word|code)|\bpin\b|cvv|otp/i.test(s)) return true;
    var digits = s.replace(/[\s-]/g, '');
    return /\d{9,}/.test(digits) || /[A-Z]{5}\d{4}[A-Z]/i.test(s);
  };
  RV.safeLink = function (s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
    return /^https?:\/\/[^\s]+$/i.test(s) ? s : '';
  };

  // ------------------------------------------------------------------ money
  RV.CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD', 'SGD', 'NZD', 'JPY', 'CHF', 'ZAR', 'BRL', 'MXN', 'IDR', 'MYR', 'PHP', 'NGN', 'KES', 'PKR', 'BDT', 'LKR', 'NPR'];
  RV.guessCurrency = function () {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
    var map = { 'Asia/Calcutta': 'INR', 'Asia/Kolkata': 'INR', 'Asia/Dubai': 'AED', 'Europe/London': 'GBP', 'Asia/Singapore': 'SGD', 'Australia/Sydney': 'AUD',
      'Australia/Melbourne': 'AUD', 'Asia/Karachi': 'PKR', 'Asia/Dhaka': 'BDT', 'Asia/Kathmandu': 'NPR', 'Asia/Colombo': 'LKR', 'Asia/Riyadh': 'SAR', 'Africa/Lagos': 'NGN', 'Africa/Nairobi': 'KES' };
    if (map[tz]) return map[tz];
    if (/^Europe\//.test(tz)) return 'EUR';
    if (/^America\/Toronto|^America\/Vancouver/.test(tz)) return 'CAD';
    return 'USD';
  };
  RV.money = function (n, cur) {
    n = +n || 0;
    var whole = Math.round(n) === n;
    try {
      return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency: cur || 'USD', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(n);
    } catch (e) {
      return (cur ? cur + ' ' : '') + (whole ? String(n) : n.toFixed(2));
    }
  };
  RV.cleanCost = function (v) {
    if (v === null || v === undefined) return '';
    var s = String(v).replace(/[^\d.,-]/g, '');
    if (!s) return '';
    // 1,234.50 or 1.234,50: the last separator with 1 or 2 digits after it is the decimal mark
    var m = /^(.*)[.,](\d{1,2})$/.exec(s);
    var n = m ? parseFloat(m[1].replace(/[.,]/g, '') + '.' + m[2]) : parseFloat(s.replace(/[.,]/g, ''));
    return isNaN(n) || n < 0 ? '' : Math.round(n * 100) / 100;
  };

  // ------------------------------------------------------------------ data
  RV.uid = function () { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  RV.emptyData = function () {
    return { app: RV.APP, v: 1, items: [], cats: [], prefs: { theme: 'auto', warn: 7, currency: RV.guessCurrency(), dateStyle: 'dmy', alarmHour: 9, lastBackup: '' } };
  };
  function str(v, max) { return String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max || 200); }
  function int(v, lo, hi, dflt) { var n = parseInt(v, 10); return isNaN(n) ? dflt : Math.max(lo, Math.min(hi, n)); }
  RV.cleanItem = function (o, data) {
    if (!o || typeof o !== 'object') return null;
    var exp = RV.isIso(o.exp) ? o.exp : RV.parseDate(o.exp, true);
    var name = str(o.name, 120).trim();
    if (!name || !exp) return null;
    var cat = String(o.cat || 'other'), known = false;
    RV.allCats(data).forEach(function (c) { if (c.id === cat) known = true; });
    var hist = [];
    (Array.isArray(o.hist) ? o.hist : []).slice(-50).forEach(function (h) {
      if (h && RV.isIso(h.to)) hist.push({ on: RV.isIso(h.on) ? h.on : h.to, from: RV.isIso(h.from) ? h.from : '', to: h.to, cost: RV.cleanCost(h.cost) });
    });
    return {
      id: str(o.id, 40) || RV.uid(), name: name, cat: known ? cat : 'other', exp: exp,
      every: int(o.every, 0, 600, 0),
      warn: o.warn === null || o.warn === undefined || o.warn === '' ? null : int(o.warn, 0, 365, null),
      cost: RV.cleanCost(o.cost), who: str(o.who, 120), link: RV.safeLink(o.link), ref: str(o.ref, 60), notes: str(o.notes, 2000),
      hist: hist, arch: !!o.arch, created: +o.created || Date.now(), updated: +o.updated || Date.now()
    };
  };
  // Reads a backup file. Throws an Error with a readable message when the file is not a backup.
  RV.cleanData = function (raw) {
    var o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(o)) o = { items: o };
    if (!o || typeof o !== 'object' || !Array.isArray(o.items)) throw new Error('That file is not a Renewals Vault backup.');
    var d = RV.emptyData(), p = o.prefs || {};
    var seen = {};
    (Array.isArray(o.cats) ? o.cats : []).slice(0, 30).forEach(function (c) {
      var id = str(c && c.id, 40), label = str(c && c.label, 40).trim();
      if (/^c_[a-z0-9]+$/.test(id) && label && !seen[id]) { seen[id] = 1; d.cats.push({ id: id, label: label }); }
    });
    if (p.theme === 'light' || p.theme === 'dark' || p.theme === 'auto') d.prefs.theme = p.theme;
    d.prefs.warn = int(p.warn, 0, 365, 7);
    if (/^[A-Z]{3}$/.test(p.currency)) d.prefs.currency = p.currency;
    if (RV.DATE_STYLES[p.dateStyle]) d.prefs.dateStyle = p.dateStyle;
    d.prefs.alarmHour = int(p.alarmHour, 0, 23, 9);
    d.prefs.lastBackup = RV.isIso(p.lastBackup) ? p.lastBackup : '';
    var ids = {};
    o.items.forEach(function (it) {
      var c = RV.cleanItem(it, d);
      if (!c) return;
      if (ids[c.id]) c.id = RV.uid();
      ids[c.id] = 1; d.items.push(c);
    });
    return d;
  };
  RV.sameItem = function (a, b) { return String(a.name).trim().toLowerCase() === String(b.name).trim().toLowerCase() && a.exp === b.exp; };

  // ------------------------------------------------------------------ calendar (.ics)
  function icsText(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function utf8Len(ch) { var c = ch.charCodeAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xd800 && c <= 0xdbff) ? 4 : (c >= 0xdc00 && c <= 0xdfff) ? 0 : 3; }
  // Lines longer than 75 bytes are folded (RFC 5545), never inside a character.
  function fold(line) {
    var out = '', n = 0, chars = line.split('');
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], len = utf8Len(ch);
      if (n + len > 75) { out += '\r\n '; n = 1; }
      out += ch; n += len;
    }
    return out;
  }
  function stamp(now) {
    var t = now || new Date();
    return t.getUTCFullYear() + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate()) + 'T' + pad(t.getUTCHours()) + pad(t.getUTCMinutes()) + pad(t.getUTCSeconds()) + 'Z';
  }
  // Alarm time for an all-day event: `days` before the date, at `hour` local time.
  RV.trigger = function (days, hour) {
    var h = days * 24 - hour;
    if (h <= 0) return 'PT' + (-h) + 'H';
    var d = Math.floor(h / 24), r = h - d * 24;
    return '-P' + (d ? d + 'D' : '') + (r ? 'T' + r + 'H' : '');
  };
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  // Builds one calendar file. Only the name, category, repeat and where-to-renew go in; reference and notes stay on the phone.
  RV.ics = function (items, data, now) {
    var prefs = data.prefs, hour = prefs.alarmHour === undefined ? 9 : +prefs.alarmHour;
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Renewals Vault//' + RV.VERSION + '//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    items.forEach(function (it) {
      var warn = RV.warnOf(it, prefs), cat = RV.catOf(data, it.cat).label;
      var desc = cat + '. ' + RV.cycleLabel(it.every) + '.' + (it.who ? ' Renew at: ' + it.who + '.' : '') + ' From Renewals Vault.';
      L.push('BEGIN:VEVENT');
      L.push('UID:' + it.id + '-' + it.exp.replace(/-/g, '') + '@renewals-vault');
      L.push('DTSTAMP:' + stamp(now));
      L.push('DTSTART;VALUE=DATE:' + it.exp.replace(/-/g, ''));
      L.push('DTEND;VALUE=DATE:' + RV.addDays(it.exp, 1).replace(/-/g, ''));
      L.push('SUMMARY:' + icsText(it.name + ' expires'));
      L.push('DESCRIPTION:' + icsText(desc));
      if (it.link) L.push('URL:' + it.link);
      L.push('TRANSP:TRANSPARENT');
      if (warn > 0) {
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(it.name + ' expires in ' + plural(warn, 'day')), 'TRIGGER:' + RV.trigger(warn, hour), 'END:VALARM');
      }
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(it.name + ' expires today'), 'TRIGGER:' + RV.trigger(0, hour), 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };

  // ------------------------------------------------------------------ CSV
  RV.parseCSV = function (text) {
    text = String(text || '').replace(/^\ufeff/, '');
    var first = text.split(/\r?\n/)[0] || '';
    var counts = { ',': (first.match(/,/g) || []).length, ';': (first.match(/;/g) || []).length, '\t': (first.match(/\t/g) || []).length };
    var delim = counts['\t'] > counts[','] && counts['\t'] >= counts[';'] ? '\t' : counts[';'] > counts[','] ? ';' : ',';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (q) {
        if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"' && cell === '') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(cell); cell = ''; rows.push(row); row = [];
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.join('').trim() !== ''; });
  };
  var HEADS = {
    name: /^(name|item|title|what|renewal|description)$/,
    cat: /^(category|cat|type|group)$/,
    exp: /^(expiry|expires|expiry date|expiration|expiration date|expires on|due|due date|date|renewal date|valid till|valid until|end date)$/,
    every: /^(repeat|repeats|cycle|every|frequency|renews|renewal cycle|period)$/,
    warn: /^(remind days|remind|reminder|remind me|warn|warn days|days before|alert days)$/,
    cost: /^(cost|price|amount|fee|premium)$/,
    who: /^(where|where to renew|provider|company|vendor|insurer|renew at|registrar)$/,
    link: /^(website|link|url|site)$/,
    ref: /^(reference|ref|ref no|reference number|policy number|policy no|number|account)$/,
    notes: /^(notes|note|comments|comment|details)$/
  };
  // Turns CSV rows into items. Returns { items, skipped, dates, newCats }.
  RV.csvToItems = function (rows, data, dayFirst) {
    var out = { items: [], skipped: [], dates: [], newCats: [] };
    if (!rows.length) return out;
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase().replace(/[_*]/g, ' ').replace(/\s+/g, ' '); });
    var col = {}, k;
    head.forEach(function (h, i) { for (k in HEADS) if (HEADS.hasOwnProperty(k) && col[k] === undefined && HEADS[k].test(h)) col[k] = i; });
    var body = rows.slice(1);
    if (col.name === undefined || col.exp === undefined) {
      // no header row we know: expect name, expiry, then the rest in export order
      if (RV.parseDate(rows[0][1], dayFirst)) { body = rows; col = { name: 0, exp: 1, cat: 2, every: 3, warn: 4, cost: 5, who: 6, link: 7, ref: 8, notes: 9 }; }
      else { out.skipped.push({ row: 1, why: 'No "name" and "expiry" columns found' }); return out; }
    }
    var startRow = body === rows ? 1 : 2;
    var cats = { list: data.cats.slice() };
    function get(r, key) { return col[key] === undefined ? '' : String(r[col[key]] === undefined ? '' : r[col[key]]).trim(); }
    body.forEach(function (r, i) {
      var n = i + startRow, name = get(r, 'name'), rawDate = get(r, 'exp');
      out.dates.push(rawDate);
      if (!name) { out.skipped.push({ row: n, why: 'no name' }); return; }
      var exp = RV.parseDate(rawDate, dayFirst);
      if (!exp) { out.skipped.push({ row: n, why: rawDate ? 'date "' + rawDate.slice(0, 20) + '" not understood' : 'no expiry date' }); return; }
      var every = RV.parseCycle(get(r, 'every'));
      if (every < 0) every = 0;
      var catText = get(r, 'cat'), cat = catText ? RV.matchCat({ cats: cats.list }, catText) : RV.matchCat({ cats: cats.list }, name);
      if (!cat && catText) {
        if (cats.list.length < 30) { var c = { id: 'c_' + Math.random().toString(36).slice(2, 9), label: catText.slice(0, 40) }; cats.list.push(c); out.newCats.push(c); cat = c.id; }
      }
      var warnTxt = get(r, 'warn').replace(/[^\d]/g, '');
      var item = RV.cleanItem({ name: name, exp: exp, cat: cat || 'other', every: every, warn: warnTxt === '' ? null : warnTxt, cost: get(r, 'cost'), who: get(r, 'who'), link: get(r, 'link'), ref: get(r, 'ref'), notes: get(r, 'notes') }, { cats: cats.list });
      if (item) out.items.push(item);
    });
    return out;
  };
  function csvCell(v) {
    v = String(v === null || v === undefined ? '' : v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; // stops spreadsheet formulas running
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  RV.CSV_HEAD = ['name', 'category', 'expiry', 'repeat', 'remind_days', 'cost', 'where_to_renew', 'website', 'reference', 'notes'];
  RV.toCSV = function (items, data) {
    var lines = [RV.CSV_HEAD.join(',')];
    RV.sortByDate(items).forEach(function (it) {
      lines.push([it.name, RV.catOf(data, it.cat).label, it.exp, it.every ? (it.every % 12 === 0 ? it.every / 12 + ' years' : it.every + ' months') : 'none',
        it.warn === null ? '' : it.warn, it.cost, it.who, it.link, it.ref, it.notes].map(csvCell).join(','));
    });
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  };

  // ------------------------------------------------------------------ sample data
  // Dates are set around today so every section of the app shows something.
  RV.sampleData = function (today, base) {
    var d = base || RV.emptyData();
    var list = [
      ['Car insurance', 'vehicle', 9, 12, 15, 14500, 'Your insurer or a comparison site', 'Policy ending 4821'],
      ['Pollution check (PUC)', 'vehicle', -3, 6, 7, 100, 'Any PUC centre at a petrol pump', ''],
      ['FASTag annual pass', 'vehicle', 41, 12, 7, 3000, 'Rajmargyatra app', ''],
      ['Scooter insurance', 'vehicle', 128, 12, 15, 1800, '', ''],
      ['Passport', 'docs', 1460, 120, 180, 1500, 'Passport office website', 'Ends with 7Q'],
      ['Driving licence', 'docs', 2900, 0, 60, '', 'Transport office', ''],
      ['Health insurance', 'insurance', 63, 12, 30, 21000, 'Family floater', ''],
      ['Domain name', 'web', 5, 12, 30, 899, 'Your domain registrar', ''],
      ['Web hosting', 'web', 210, 12, 15, 4800, '', ''],
      ['Music subscription', 'subs', 2, 1, 3, 119, '', ''],
      ['Phone plan', 'subs', 17, 3, 3, 799, '', ''],
      ['Water purifier service', 'home', 26, 6, 7, 1200, 'Service centre', ''],
      ['Fire extinguisher refill', 'home', 330, 12, 14, 600, '', '']
    ];
    list.forEach(function (s, i) {
      d.items.push(RV.cleanItem({ id: 'sample' + i, name: s[0], cat: s[1], exp: RV.addDays(today, s[2]), every: s[3], warn: s[4], cost: s[5], who: s[6], ref: s[7] }, d));
    });
    return d;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RV;
  else root.RVCore = RV;
})(this);
