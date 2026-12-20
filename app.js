/*
 * Renewals Vault screens. Uses RVCore from core.js.
 * Everything is kept in this browser's storage on this device. Nothing is sent anywhere.
 */
(function () {
  'use strict';
  var Core = window.RVCore;
  var KEY = 'renewalsvault_data_v1';
  var APP_NAME = 'Renewals Vault';

  // ---------------------------------------------------------------- basics
  var html = document.documentElement;
  var view = document.getElementById('view');
  var scroller = document.getElementById('scroll');
  var bar = document.getElementById('bar');
  var data = load();
  var state = { view: 'home', id: '', from: '', q: '', cat: 'all', edit: null, editKind: '', justRenewed: '', cal: null, day: Core.today() };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(label === undefined ? v : label) + '</option>'; }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.style.display = 'none'; }, 3400);
  }
  function closest(el, sel) {
    while (el && el !== document) { if (el.matches && el.matches(sel)) return el; el = el.parentNode; }
    return null;
  }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function find(id) { for (var i = 0; i < data.items.length; i++) if (data.items[i].id === id) return data.items[i]; return null; }
  function today() { return Core.today(); }
  function date(iso) { return Core.fmtDate(iso, data.prefs.dateStyle); }
  function money(n) { return Core.money(n, data.prefs.currency); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function active() { return data.items.filter(function (i) { return !i.arch; }); }
  function status(it) { return Core.statusOf(it, today(), data.prefs); }
  function days(it) { return Core.daysBetween(today(), it.exp); }
  function hourLabel(h) { return h === 0 ? '12:00 AM' : h < 12 ? h + ':00 AM' : h === 12 ? '12:00 PM' : (h - 12) + ':00 PM'; }
  function warnLabel(n) { return n === 0 ? 'On the day' : plural(n, 'day') + ' before'; }
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  var I = {
    cal: '<svg class="ic" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/></svg>',
    box: '<svg class="ic" viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="5" rx="1.5"/><path d="M5 9.5v8.5a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18V9.5M10 13h4"/></svg>',
    gear: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5"/></svg>',
    chev: '<svg class="ic sm chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    search: '<svg class="ic sm" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>',
    bell: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    vehicle: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 16.5V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4.5"/><path d="M4 12h16v4.5H4zM6.5 16.5V19M17.5 16.5V19"/><circle cx="7.8" cy="14.2" r=".6"/><circle cx="16.2" cy="14.2" r=".6"/></svg>',
    docs: '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.5-1.5 1.6-2.2 3-2.2s2.5.7 3 2.2M14 10h4M14 13.5h3"/></svg>',
    insurance: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3l7 3v5.5c0 4.3-3 7.9-7 9.5-4-1.6-7-5.2-7-9.5V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    subs: '<svg class="ic" viewBox="0 0 24 24"><path d="M4.5 11a7.5 7.5 0 0 1 13-4.5L19.5 8.5M19.5 4v4.5H15M19.5 13a7.5 7.5 0 0 1-13 4.5l-2-2M4.5 20v-4.5H9"/></svg>',
    web: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/></svg>',
    home: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 11l8-6.5 8 6.5M6 9.5V19.5h12V9.5"/><path d="M10 19.5v-5h4v5"/></svg>',
    health: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/><path d="M12 10.5v5M9.5 13h5"/></svg>',
    tag: '<svg class="ic" viewBox="0 0 24 24"><path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2l-6.8 6.8a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.3"/></svg>',
    warn: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 4l9 15.5H3z"/><path d="M12 10v4.5M12 17.3v.2"/></svg>'
  };
  function catIcon(cat, lg) {
    var c = Core.catOf(data, cat);
    return '<span class="ci' + (lg ? ' lg' : '') + '" style="background:' + c.color + '">' + (I[c.id] || I.tag) + '</span>';
  }

  // ---------------------------------------------------------------- storage
  function load() {
    var raw = '';
    try { raw = localStorage.getItem(KEY) || ''; } catch (e) { raw = ''; }
    if (!raw) return Core.emptyData();
    try { return Core.cleanData(raw); }
    catch (e) {
      try { localStorage.setItem(KEY + '_unreadable_' + Date.now(), raw); } catch (e2) { /* storage full */ }
      return Core.emptyData();
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
    catch (e) { toast('Could not save. Storage on this device may be full.'); return false; }
  }
  function askPersist() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* not supported */ }
  }

  // ---------------------------------------------------------------- theme and layout
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    var t = data.prefs.theme, dark = t === 'dark' || (t === 'auto' && darkQuery && darkQuery.matches);
    html.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = document.getElementById('themeColor');
    if (m) m.setAttribute('content', dark ? '#000000' : '#f2f2f7');
  }
  if (darkQuery) {
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);
    else if (darkQuery.addListener) darkQuery.addListener(applyTheme);
  }
  function applyLayout() {
    html.style.setProperty('--appH', window.innerHeight + 'px');
    html.setAttribute('data-l', window.innerWidth >= 900 ? 'desk' : 'phone');
  }
  window.addEventListener('resize', function () { clearTimeout(applyLayout.t); applyLayout.t = setTimeout(applyLayout, 120); });

  // ---------------------------------------------------------------- navigation
  var TABS = [['home', 'Upcoming', I.bell], ['vault', 'Vault', I.box], ['settings', 'Settings', I.gear]];
  function navHtml(cls) {
    var top = state.view === 'item' ? (state.from || 'home') : state.view;
    var need = attention().length;
    return TABS.map(function (t) {
      var label = t[1] + (t[0] === 'home' && need && cls ? '<span class="badge">' + need + '</span>' : '');
      return '<button type="button" class="' + cls + (top === t[0] ? ' on' : '') + '" data-go="' + t[0] + '">' + t[2] + '<span>' + label + '</span></button>';
    }).join('');
  }
  function go(v, id, from) {
    state.view = v; state.id = id || ''; state.from = from || '';
    if (v !== 'item') state.justRenewed = '';
    render();
    scroller.scrollTop = 0;
  }
  function title() {
    if (state.view === 'item') { var it = find(state.id); return it ? it.name : 'Renewal'; }
    return state.view === 'vault' ? 'Vault' : state.view === 'settings' ? 'Settings' : 'Upcoming';
  }
  function attention() { return active().filter(function (it) { var s = status(it); return s === 'overdue' || s === 'due'; }); }
  function render() {
    state.day = today();
    document.getElementById('tabs').innerHTML = navHtml('');
    document.getElementById('sideNav').innerHTML = navHtml('sItem');
    var detail = state.view === 'item';
    document.getElementById('backBtn').classList.toggle('hide', !detail);
    document.getElementById('barLeftPad').classList.toggle('hide', detail);
    document.getElementById('backLabel').textContent = state.from === 'vault' ? 'Vault' : 'Upcoming';
    document.getElementById('addBtn').classList.toggle('hide', !(state.view === 'home' || state.view === 'vault'));
    document.getElementById('editBtn').classList.toggle('hide', !detail);
    document.getElementById('barTitle').textContent = title();
    var need = attention().length;
    document.title = (need ? '(' + need + ') ' : '') + APP_NAME;
    if (state.view === 'item') return renderItem();
    if (state.view === 'vault') return renderVault();
    if (state.view === 'settings') return renderSettings();
    return renderHome();
  }
  scroller.addEventListener('scroll', function () { bar.classList.toggle('scrolled', scroller.scrollTop > 30); });

  // ---------------------------------------------------------------- lists
  function matches(it, q) {
    if (!q) return true;
    var hay = [it.name, it.who, it.notes, it.ref, Core.catOf(data, it.cat).label].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }
  function cell(it, from) {
    var s = status(it), n = days(it);
    var when = s === 'archived' ? 'Not tracking' : n < 0 ? 'Expired' : Core.whenText(n);
    var sub = (s === 'overdue' ? Core.whenText(n) + ' · ' : '') + date(it.exp) + (it.every ? ' · ' + Core.cycleShort(it.every) : '');
    return '<button type="button" class="cell tap" data-open="' + esc(it.id) + '" data-from="' + from + '">' + catIcon(it.cat) +
      '<div class="grow"><div class="t trunc">' + esc(it.name) + '</div><div class="t2 trunc">' + esc(sub) + '</div></div>' +
      '<div class="when ' + s + '">' + esc(when) + '</div>' + I.chev + '</button>';
  }
  var SECTIONS = [['overdue', 'Expired'], ['due', 'Due soon'], ['upcoming', 'Next 3 months'], ['later', 'Later']];
  function homeListHtml() {
    var q = state.q.trim().toLowerCase(), list = Core.sortByDate(active()).filter(function (it) { return matches(it, q); });
    if (!list.length) return '<div class="group"><p class="empty">' + (q ? 'Nothing matches "' + esc(state.q) + '".' : 'Nothing here.') + '</p></div>';
    var h = '';
    SECTIONS.forEach(function (sec) {
      var part = list.filter(function (it) { return status(it) === sec[0]; });
      if (sec[0] === 'overdue') part.reverse();
      if (!part.length) return;
      h += '<h2 class="sec">' + sec[1] + '<span class="muted" style="font-weight:400;font-size:15px">' + part.length + '</span></h2><div class="group">' + part.map(function (it) { return cell(it, 'home'); }).join('') + '</div>';
    });
    return h;
  }
  function renderHome() {
    var all = active(), t = today();
    var h = '<h1 class="large">Upcoming</h1><p class="sub">' + esc(Core.longToday(t, data.prefs.dateStyle)) + '</p>';
    if (!data.items.length) {
      h += '<div class="group pad"><div class="t" style="font-weight:600">Nothing tracked yet</div>' +
        '<p class="muted" style="margin:6px 0 4px">Add anything with an expiry date: vehicle insurance, pollution check, passport, domain, subscriptions. You get a warning before each one runs out.</p>' +
        '<div class="btns"><button type="button" class="btn primary" data-act="add">Add a renewal</button><button type="button" class="btn" data-act="sample">Try with sample data</button></div>' +
        '<button type="button" class="btn wide" data-act="importCsv">Import from a spreadsheet (CSV)</button></div>';
      view.innerHTML = h; return;
    }
    var over = all.filter(function (it) { return status(it) === 'overdue'; });
    var due = all.filter(function (it) { return status(it) === 'due'; });
    if (over.length || due.length) {
      var lead = over.length ? over : due, names = Core.sortByDate(lead).slice(0, 3).map(function (it) { return it.name; });
      var more = lead.length > 3 ? ' and ' + (lead.length - 3) + ' more' : '';
      var head = over.length ? plural(over.length, 'item') + ' expired' + (due.length ? ', ' + due.length + ' due soon' : '') : plural(due.length, 'item') + ' due soon';
      h += '<div class="alert' + (over.length ? '' : ' due') + '">' + I.warn + '<div><b>' + esc(head) + '</b><p>' + esc(names.join(', ') + more) + '</p></div></div>';
    }
    var next30 = all.filter(function (it) { var n = days(it); return n >= 0 && n <= 30; }).length;
    var yearly = Core.yearlyCost(all);
    h += '<div class="tiles">' +
      '<div class="tile"><div class="lb">Expired</div><div class="v" style="color:' + (over.length ? 'var(--red)' : 'inherit') + '">' + over.length + '</div><div class="d">need renewing</div></div>' +
      '<div class="tile"><div class="lb">Due soon</div><div class="v" style="color:' + (due.length ? 'var(--orange)' : 'inherit') + '">' + due.length + '</div><div class="d">inside their warning</div></div>' +
      '<div class="tile"><div class="lb">Next 30 days</div><div class="v">' + next30 + '</div><div class="d">' + plural(all.length, 'item') + ' tracked</div></div>' +
      '<div class="tile"><div class="lb">Yearly cost</div><div class="v">' + esc(money(yearly)) + '</div><div class="d">repeating items</div></div></div>';
    h += '<div class="search">' + I.search + '<input type="search" id="q" placeholder="Search" value="' + esc(state.q) + '" autocomplete="off"></div>';
    h += '<div id="homeList">' + homeListHtml() + '</div>';
    h += '<div class="btns"><button type="button" class="btn" data-act="calAll">' + I.cal + 'Add all to Calendar</button></div>' +
      '<p class="foot">Your phone\'s Calendar then reminds you before each date, even when this app is closed.</p>';
    view.innerHTML = h;
  }
  function vaultListHtml() {
    var q = state.q.trim().toLowerCase(), h = '';
    var list = Core.sortByDate(data.items).filter(function (it) { return matches(it, q) && (state.cat === 'all' || it.cat === state.cat); });
    var live = list.filter(function (it) { return !it.arch; }), old = list.filter(function (it) { return it.arch; });
    if (!list.length) return '<div class="group"><p class="empty">' + (q ? 'Nothing matches "' + esc(state.q) + '".' : 'Nothing in this category yet.') + '</p></div>';
    if (state.cat === 'all') {
      Core.allCats(data).forEach(function (c) {
        var part = live.filter(function (it) { return it.cat === c.id; });
        if (part.length) h += '<h3>' + esc(c.label) + '</h3><div class="group">' + part.map(function (it) { return cell(it, 'vault'); }).join('') + '</div>';
      });
    } else if (live.length) h += '<div class="group">' + live.map(function (it) { return cell(it, 'vault'); }).join('') + '</div>';
    if (old.length) h += '<h3>Not tracking</h3><div class="group">' + old.map(function (it) { return cell(it, 'vault'); }).join('') + '</div>';
    return h;
  }
  function renderVault() {
    var h = '<h1 class="large">Vault</h1><p class="sub">' + plural(active().length, 'item') + ' tracked</p>';
    if (!data.items.length) {
      h += '<div class="group pad"><p class="muted" style="margin:0 0 4px">Your vault is empty.</p><div class="btns"><button type="button" class="btn primary" data-act="add">Add a renewal</button><button type="button" class="btn" data-act="importCsv">Import CSV</button></div></div>';
      view.innerHTML = h; return;
    }
    var counts = {};
    data.items.forEach(function (it) { counts[it.cat] = (counts[it.cat] || 0) + 1; });
    if (state.cat !== 'all' && !counts[state.cat]) state.cat = 'all';
    h += '<div class="chips"><button type="button" class="chip' + (state.cat === 'all' ? ' on' : '') + '" data-cat="all">All <span class="n">' + data.items.length + '</span></button>' +
      Core.allCats(data).filter(function (c) { return counts[c.id]; }).map(function (c) {
        return '<button type="button" class="chip' + (state.cat === c.id ? ' on' : '') + '" data-cat="' + esc(c.id) + '">' + esc(c.label) + ' <span class="n">' + counts[c.id] + '</span></button>';
      }).join('') + '</div>';
    h += '<div class="search">' + I.search + '<input type="search" id="q" placeholder="Search name, notes, where to renew" value="' + esc(state.q) + '" autocomplete="off"></div>';
    h += '<div id="vaultList">' + vaultListHtml() + '</div>';
    view.innerHTML = h;
  }

  // ---------------------------------------------------------------- one item
  function row(label, value, raw) {
    return '<div class="cell"><div class="grow">' + esc(label) + '</div><div class="val trunc" style="max-width:62%">' + (raw ? value : esc(value)) + '</div></div>';
  }
  function renderItem() {
    var it = find(state.id);
    if (!it) { go(state.from || 'home'); return; }
    var s = status(it), n = days(it), c = Core.catOf(data, it.cat), warn = Core.warnOf(it, data.prefs);
    var big = s === 'archived' ? 'Not tracking' : n < 0 ? 'Expired ' + Core.whenText(n).toLowerCase() : n === 0 ? 'Expires today' : Core.whenText(n);
    var h = '<div class="hero">' + catIcon(it.cat, true) + '<div class="nm">' + esc(it.name) + '</div><div class="ct">' + esc(c.label) + '</div>' +
      '<div class="big ' + s + '">' + esc(big) + '</div><div class="dt">' + (n < 0 ? 'Expired on ' : 'Expires on ') + esc(date(it.exp)) + '</div></div>';
    if (state.justRenewed === it.id) h += '<div class="preview new">Renewed. Add the new date to Calendar so your phone reminds you next time.</div>';
    if (it.arch) h += '<div class="btns"><button type="button" class="btn primary" data-act="unarchive">Track again</button></div>';
    else h += '<div class="btns"><button type="button" class="btn primary" data-act="renew">Renew</button><button type="button" class="btn" data-act="cal">' + I.cal + 'Add to Calendar</button></div>';
    h += '<div class="group">' + row('Repeats', Core.cycleLabel(it.every)) + row('Warn me', warnLabel(warn) + (it.warn === null ? ' (default)' : ''));
    if (it.cost !== '') h += row('Cost', money(it.cost) + (it.every && it.every !== 12 ? ' · ' + money(Core.yearlyCost([it])) + ' a year' : ''));
    if (it.who) h += row('Where to renew', it.who);
    if (it.link) h += row('Website', '<a href="' + esc(it.link) + '" target="_blank" rel="noopener noreferrer">' + esc(it.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')) + '</a>', true);
    if (it.ref) h += row('Reference', it.ref);
    h += '</div>';
    if (it.notes) h += '<h3>Notes</h3><div class="group pad note">' + esc(it.notes) + '</div>';
    if (it.hist.length) {
      h += '<h3>Renewal history</h3><div class="group">' + it.hist.slice().reverse().map(function (r, i) {
        return '<div class="cell"><div class="grow"><div class="t">Until ' + esc(date(r.to)) + '</div><div class="t2">Renewed ' + esc(date(r.on)) + (r.cost !== '' ? ' · ' + esc(money(r.cost)) : '') + '</div></div>' +
          (i === 0 && !it.arch ? '<button type="button" class="btn sm" data-act="undoRenew">Undo</button>' : '') + '</div>';
      }).join('') + '</div>';
    }
    h += '<div class="group" style="margin-top:22px"><button type="button" class="cell tap" data-act="edit"><div class="grow" style="color:var(--blue)">Edit details</div></button>' +
      '<button type="button" class="cell tap" data-act="' + (it.arch ? 'unarchive' : 'archive') + '"><div class="grow" style="color:var(--blue)">' + (it.arch ? 'Track again' : 'Stop tracking') + '</div></button>' +
      '<button type="button" class="cell tap" data-act="delete"><div class="grow danger">Delete</div></button></div>';
    if (!it.arch) h += '<p class="foot">Stop tracking keeps the item and its history but hides it from Upcoming, for example after you sell a car.</p>';
    view.innerHTML = h;
  }

  // ---------------------------------------------------------------- sheets
  var sheetWrap = document.getElementById('sheetWrap'), sheetBody = document.getElementById('sheetBody');
  function openSheet(titleText, bodyHtml, saveLabel, kind) {
    document.getElementById('sheetTitle').textContent = titleText;
    var sv = document.getElementById('sheetSave');
    sv.textContent = saveLabel || 'Save';
    sv.classList.toggle('hide', saveLabel === false);
    sheetBody.innerHTML = bodyHtml;
    sheetBody.scrollTop = 0;
    sheetWrap.className = 'open';
    state.editKind = kind || '';
  }
  function closeSheet() { sheetWrap.className = ''; state.edit = null; state.editKind = ''; state.cal = null; sheetBody.innerHTML = ''; }
  function closeSheetIfOpen() { if (sheetWrap.className === 'open') closeSheet(); }
  function field(label, id, value, type, extra) {
    return '<label class="l" for="' + id + '">' + label + '</label><input type="' + (type || 'text') + '" id="' + id + '" value="' + esc(value) + '"' + (extra || '') + '>';
  }
  function v(id) { var e = document.getElementById(id); return e ? e.value : ''; }
  function readDate(id) { var s = v(id); return Core.isIso(s) ? s : Core.parseDate(s, data.prefs.dateStyle !== 'mdy'); }
  var WARN_CHOICES = [0, 1, 2, 3, 5, 7, 10, 14, 15, 21, 30, 45, 60, 90, 180];

  // ---- add and edit
  function itemForm(it, isNew) {
    state.edit = copy(it); state.edit.isNew = !!isNew;
    var e = state.edit, cats = Core.allCats(data);
    var known = false; Core.CYCLES.forEach(function (cy) { if (cy[0] === e.every) known = true; });
    var h = '';
    if (isNew) {
      h += '<label class="l">Quick pick</label><div class="chips">' + Core.PRESETS.map(function (p, i) {
        return '<button type="button" class="chip" data-preset="' + i + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>';
    }
    h += field('Name', 'f_name', e.name, 'text', ' placeholder="Car insurance" autocomplete="off" maxlength="120"');
    h += '<label class="l" for="f_cat">Category</label><select id="f_cat">' + cats.map(function (c) { return opt(c.id, c.label, e.cat); }).join('') + '</select>';
    h += field('Expiry date', 'f_exp', e.exp, 'date');
    h += '<label class="l" for="f_every">Repeats</label><select id="f_every">' + Core.CYCLES.map(function (cy) { return opt(cy[0], cy[1], known ? e.every : ''); }).join('') + opt('other', 'Other number of months', known ? '' : 'other') + '</select>';
    h += '<div id="everyBox" class="' + (known ? 'hide' : '') + '">' + field('Every how many months?', 'f_everyN', known ? '' : e.every, 'number', ' inputmode="numeric" min="1" max="600"') + '</div>';
    h += '<label class="l" for="f_warn">Warn me</label><select id="f_warn">' + opt('', 'Default (' + warnLabel(+data.prefs.warn) + ')', e.warn === null ? '' : e.warn) +
      WARN_CHOICES.map(function (n) { return opt(n, warnLabel(n), e.warn === null ? '' : e.warn); }).join('') +
      (e.warn !== null && WARN_CHOICES.indexOf(+e.warn) < 0 ? opt(e.warn, warnLabel(+e.warn), e.warn) : '') + '</select>';
    h += field('Cost (' + esc(data.prefs.currency) + ')', 'f_cost', e.cost, 'text', ' inputmode="decimal" placeholder="Optional"');
    h += field('Where to renew', 'f_who', e.who, 'text', ' placeholder="Insurer, office, app or shop (optional)" maxlength="120"');
    h += field('Website', 'f_link', e.link, 'url', ' placeholder="Optional" autocapitalize="off"');
    h += field('Reference', 'f_ref', e.ref, 'text', ' placeholder="Last 4 digits, e.g. policy ending 4821" maxlength="60" autocomplete="off"');
    h += '<p class="tiny" style="margin:6px 2px 0">Keep this short. Don\'t save full ID numbers, card numbers or passwords here. The last few digits are enough to find the paper.</p><div id="refWarn"></div>';
    h += '<label class="l" for="f_notes">Notes</label><textarea id="f_notes" maxlength="2000" placeholder="Optional">' + esc(e.notes) + '</textarea>';
    openSheet(isNew ? 'New renewal' : 'Edit', h, 'Save', 'item');
    refWarn();
  }
  function refWarn() {
    var box = document.getElementById('refWarn');
    if (box) box.innerHTML = Core.looksSensitive(v('f_ref')) ? '<div class="warnbox">This looks like a full number or a password. Anyone holding this phone could read it. Consider keeping only the last 4 digits.</div>' : '';
  }
  function readEvery() {
    var s = v('f_every');
    if (s !== 'other') return +s || 0;
    var n = parseInt(v('f_everyN'), 10);
    return isNaN(n) || n < 1 ? -1 : Math.min(n, 600);
  }
  function saveItem() {
    var e = state.edit, name = v('f_name').trim(), exp = readDate('f_exp'), every = readEvery();
    if (!name) { toast('Add a name.'); document.getElementById('f_name').focus(); return; }
    if (!exp) { toast('Pick the expiry date.'); return; }
    if (every < 0) { toast('Enter how many months it repeats, or pick another option.'); return; }
    var warn = v('f_warn');
    var it = e.isNew ? null : find(e.id);
    var fresh = Core.cleanItem({ id: e.isNew ? Core.uid() : e.id, name: name, cat: v('f_cat'), exp: exp, every: every, warn: warn === '' ? null : warn,
      cost: v('f_cost'), who: v('f_who'), link: v('f_link'), ref: v('f_ref'), notes: v('f_notes'), hist: it ? it.hist : [], arch: it ? it.arch : false, created: it ? it.created : Date.now(), updated: Date.now() }, data);
    if (v('f_link').trim() && !fresh.link) { toast('That website address doesn\'t look right. It should start with https://'); return; }
    if (it) { var idx = data.items.indexOf(it); data.items[idx] = fresh; } else data.items.push(fresh);
    if (!save()) return;
    askPersist();
    closeSheet();
    go('item', fresh.id, state.view === 'item' ? state.from : state.view === 'vault' ? 'vault' : 'home');
    toast(e.isNew ? 'Added. ' + Core.whenText(days(fresh)).replace(/^In /, 'Expires in ') + '.' : 'Saved');
  }
  function newItem() {
    var cat = state.view === 'vault' && state.cat !== 'all' ? state.cat : 'other';
    itemForm({ name: '', cat: cat, exp: '', every: 12, warn: null, cost: '', who: '', link: '', ref: '', notes: '', hist: [], arch: false }, true);
  }

  // ---- renew
  function renewForm(it) {
    var t = today(), over = it.exp < t;
    state.edit = { id: it.id, fromToday: over };
    var next = it.every ? Core.nextExpiry(it, over, t) : '';
    var h = '<div class="preview">' + esc(it.name) + '<br><span class="muted">' + (over ? 'Expired on ' : 'Expires on ') + esc(date(it.exp)) + ' · ' + esc(Core.cycleLabel(it.every)) + '</span></div>';
    if (it.every) {
      h += '<label class="l">New period starts from</label><div class="seg" id="fromSeg">' +
        '<button type="button" data-from="0" class="' + (over ? '' : 'on') + '">Old expiry date</button><button type="button" data-from="1" class="' + (over ? 'on' : '') + '">Today</button></div>' +
        '<p class="tiny" style="margin:-6px 2px 0">' + (over ? 'It expired, so a new period usually starts today.' : 'Renewed before it ran out, so the new period usually starts when the old one ends.') + '</p>';
    } else {
      h += '<p class="muted" style="margin:12px 2px 0">This one doesn\'t repeat on a schedule. Enter the new expiry date from the renewed document.</p>';
    }
    h += field('New expiry date', 'r_exp', next, 'date');
    h += field('Amount paid (' + esc(data.prefs.currency) + ')', 'r_cost', it.cost, 'text', ' inputmode="decimal" placeholder="Optional"');
    h += field('Renewed on', 'r_on', t, 'date');
    openSheet('Renew', h, 'Renew', 'renew');
  }
  function saveRenew() {
    var it = find(state.edit.id); if (!it) { closeSheet(); return; }
    var exp = readDate('r_exp'), on = readDate('r_on') || today();
    if (!exp) { toast('Pick the new expiry date.'); return; }
    if (exp <= it.exp && !window.confirm('The new date is not later than the old one (' + date(it.exp) + '). Save anyway?')) return;
    var cost = Core.cleanCost(v('r_cost'));
    it.hist.push({ on: on, from: it.exp, to: exp, cost: cost });
    if (it.hist.length > 50) it.hist.shift();
    it.exp = exp;
    if (cost !== '') it.cost = cost;
    it.updated = Date.now();
    if (!save()) return;
    closeSheet();
    state.justRenewed = it.id;
    var keep = it.id; render(); scroller.scrollTop = 0; state.justRenewed = keep;
    toast('Renewed until ' + date(exp));
  }
  function undoRenew(it) {
    var last = it.hist[it.hist.length - 1];
    if (!last || !last.from) return;
    if (!window.confirm('Undo the last renewal? The expiry date goes back to ' + date(last.from) + '.')) return;
    it.hist.pop(); it.exp = last.from; it.updated = Date.now(); save(); state.justRenewed = ''; render(); toast('Renewal undone');
  }

  // ---- calendar
  function calForm(items, label) {
    var t = today(), list = items.filter(function (it) { return !it.arch && it.exp >= t; });
    var skipped = items.length - list.length;
    if (!list.length) { toast(items.length === 1 ? 'This date has passed. Renew it first, then add the new date.' : 'Nothing upcoming to add.'); return; }
    var ics = Core.ics(Core.sortByDate(list), data);
    state.cal = { ics: ics, name: (list.length === 1 ? list[0].name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'renewal' : 'renewals') + '.ics' };
    var hour = hourLabel(+data.prefs.alarmHour);
    var h = '<div class="preview"><b>' + esc(label) + '</b><br><span class="muted">' + (list.length === 1 ?
      'One all-day event on ' + esc(date(list[0].exp)) + ', with alerts at ' + hour + ' ' + (Core.warnOf(list[0], data.prefs) ? esc(warnLabel(Core.warnOf(list[0], data.prefs)).toLowerCase()) + ' and on the day.' : 'on the day.') :
      list.length + ' all-day events. Each one alerts at ' + hour + ' on its own warning day and on the day itself.') + '</span></div>';
    if (skipped) h += '<p class="tiny" style="margin:0 2px 8px">' + plural(skipped, 'item') + ' already expired or not tracked ' + (skipped === 1 ? 'is' : 'are') + ' left out.</p>';
    if (isIOS) {
      h += '<button type="button" class="btn primary wide" data-act="calOpen">' + I.cal + 'Open in Calendar</button>';
      if (canShareFile(new Blob([''], { type: 'text/calendar' }), 'x.ics')) h += '<div style="height:8px"></div><button type="button" class="btn wide" data-act="calShare">Share calendar file</button>';
      h += '<p class="foot" style="margin:12px 2px">Calendar opens with an <b>Add</b> button. If it doesn\'t, tap Share calendar file, pick <b>Save to Files</b>, then open the file in Files and tap <b>Add All</b>.</p>';
    } else {
      h += '<button type="button" class="btn primary wide" data-act="calDownload">' + I.cal + 'Download calendar file</button>';
      h += '<p class="foot" style="margin:12px 2px">Open the downloaded file to add it to Google Calendar, Outlook or your computer\'s calendar. On Android, tap the file in the download bar.</p>';
    }
    h += '<p class="foot" style="margin:4px 2px">Only the name, category, repeat and where to renew go into your calendar. Reference numbers and notes stay in this app. After you renew, add the new date again.</p>';
    openSheet('Add to Calendar', h, false, 'cal');
  }
  function canShareFile(blob, name) {
    try {
      var f = new File([blob], name, { type: blob.type });
      return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] }));
    } catch (e) { return false; }
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function shareOrDownload(text, name, type, done) {
    var blob = new Blob([text], { type: type });
    if (canShareFile(blob, name)) {
      navigator.share({ files: [new File([blob], name, { type: type })], title: name }).then(function () { if (done) done(); }, function (err) {
        if (err && err.name !== 'AbortError') { download(blob, name); if (done) done(); }
      });
    } else { download(blob, name); if (done) done(); }
  }
  function calOpen() {
    if (!state.cal) return;
    var url = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(state.cal.ics);
    var w = null;
    try { w = window.open(url, '_blank'); } catch (e) { w = null; }
    if (!w) { try { window.location.href = url; } catch (e2) { toast('Could not open Calendar. Use Share calendar file instead.'); } }
  }

  // ---------------------------------------------------------------- settings
  function renderSettings() {
    var p = data.prefs;
    var h = '<h1 class="large">Settings</h1><p class="sub">Everything here stays on this device.</p>';
    function srow(part, label, value) {
      return '<button type="button" class="cell tap" data-part="' + part + '"><div class="grow">' + label + '</div><div class="val trunc" style="max-width:50%">' + esc(value) + '</div>' + I.chev + '</button>';
    }
    h += '<h3>Reminders</h3><div class="group">' + srow('warn', 'Warn me by default', warnLabel(+p.warn)) + srow('hour', 'Calendar alert time', hourLabel(+p.alarmHour)) +
      '<button type="button" class="cell tap" data-act="calAll"><div class="grow" style="color:var(--blue)">Add all to Calendar</div></button></div>' +
      '<p class="foot">Each item can have its own warning, like 6 months for a passport. Calendar alerts work even when this app is closed.</p>';
    h += '<h3>Money and dates</h3><div class="group">' + srow('cur', 'Currency', p.currency) + srow('date', 'Date format', Core.fmtDate(today(), p.dateStyle)) + '</div>';
    h += '<h3>Categories</h3><div class="group">' + Core.allCats(data).map(function (c) {
      var n = data.items.filter(function (it) { return it.cat === c.id; }).length;
      return c.custom ? '<button type="button" class="cell tap" data-editcat="' + esc(c.id) + '">' + catIcon(c.id) + '<div class="grow">' + esc(c.label) + '</div><div class="val">' + n + '</div>' + I.chev + '</button>' :
        '<div class="cell">' + catIcon(c.id) + '<div class="grow">' + esc(c.label) + '</div><div class="val">' + n + '</div></div>';
    }).join('') + '<button type="button" class="cell tap" data-act="addCat"><div class="grow" style="color:var(--blue)">Add a category</div></button></div>';
    h += '<h3>Appearance</h3><div class="group pad"><div class="seg" style="margin:0">' + [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
      return '<button type="button" data-themepick="' + t[0] + '" class="' + (p.theme === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
    }).join('') + '</div></div>';
    var last = p.lastBackup ? 'Last backup ' + date(p.lastBackup) : 'No backup yet';
    h += '<h3>Your data</h3><div class="group"><button type="button" class="cell tap" data-act="exportData"><div class="grow">Export backup</div><div class="val">' + esc(last) + '</div></button>' +
      '<button type="button" class="cell tap" data-act="importData"><div class="grow">Restore from a backup</div></button>' +
      '<button type="button" class="cell tap" data-act="importCsv"><div class="grow">Import from a spreadsheet (CSV)</div></button>' +
      '<button type="button" class="cell tap" data-act="exportCsv"><div class="grow">Export as a spreadsheet (CSV)</div></button></div>' +
      '<p class="foot">Your renewals live only on this device. Export a backup now and then and keep the file somewhere safe, like Files or Google Drive. CSV columns: name, category, expiry, repeat, remind_days, cost, where_to_renew, website, reference, notes.</p>';
    if (!data.items.length) h += '<div class="group"><button type="button" class="cell tap" data-act="sample"><div class="grow" style="color:var(--blue)">Try with sample data</div></button></div>';
    h += '<div class="group"><button type="button" class="cell tap" data-act="wipe"><div class="grow danger">Erase all data</div></button></div>';
    h += '<p class="foot">' + esc(APP_NAME) + ' ' + esc(Core.VERSION) + '. Works offline. No account, no tracking, nothing is sent anywhere.</p>';
    view.innerHTML = h;
  }
  function settingsForm(part) {
    var p = data.prefs, h = '', titleText = '';
    if (part === 'warn') {
      titleText = 'Warn me by default';
      h = '<label class="l" for="s_val">How long before the expiry date</label><select id="s_val">' + WARN_CHOICES.map(function (n) { return opt(n, warnLabel(n), p.warn); }).join('') + '</select>' +
        '<p class="foot" style="margin:8px 2px">Used by every item that doesn\'t have its own warning. Items show as Due soon from that day.</p>';
    } else if (part === 'hour') {
      titleText = 'Calendar alert time';
      var hs = []; for (var i = 5; i <= 22; i++) hs.push(i);
      h = '<label class="l" for="s_val">Time of day for calendar alerts</label><select id="s_val">' + hs.map(function (n) { return opt(n, hourLabel(n), p.alarmHour); }).join('') + '</select>' +
        '<p class="foot" style="margin:8px 2px">Applies to calendar files you add from now on.</p>';
    } else if (part === 'cur') {
      titleText = 'Currency';
      h = '<label class="l" for="s_val">Currency for costs</label><select id="s_val">' + Core.CURRENCIES.map(function (c) { return opt(c, c + ' · ' + Core.money(1000, c), p.currency); }).join('') +
        (Core.CURRENCIES.indexOf(p.currency) < 0 ? opt(p.currency, p.currency, p.currency) : '') + '</select>' +
        '<p class="foot" style="margin:8px 2px">Only changes how amounts are shown. Amounts are not converted.</p>';
    } else if (part === 'date') {
      titleText = 'Date format';
      h = '<label class="l" for="s_val">Show dates as</label><select id="s_val">' + Object.keys(Core.DATE_STYLES).map(function (k) { return opt(k, Core.fmtDate(today(), k), p.dateStyle); }).join('') + '</select>';
    }
    state.edit = { part: part };
    openSheet(titleText, h, 'Save', 'settings');
  }
  function saveSettings() {
    var part = state.edit.part, val = v('s_val'), p = data.prefs;
    if (part === 'warn') p.warn = +val;
    if (part === 'hour') p.alarmHour = +val;
    if (part === 'cur') p.currency = val;
    if (part === 'date') p.dateStyle = val;
    save(); closeSheet(); render(); toast('Saved');
  }
  function catForm(id) {
    var c = id ? Core.catOf(data, id) : { label: '' };
    state.edit = { id: id || '' };
    var h = field('Category name', 'c_name', c.label, 'text', ' maxlength="40" placeholder="Pets, Business, Office"');
    if (id) h += '<div class="btns"><button type="button" class="btn danger wide" data-act="delCat">Delete category</button></div><p class="foot" style="margin:0 2px">Items in it move to Other.</p>';
    openSheet(id ? 'Edit category' : 'New category', h, 'Save', 'cat');
  }
  function saveCat() {
    var name = v('c_name').trim();
    if (!name) { toast('Add a name.'); return; }
    var clash = Core.allCats(data).some(function (c) { return c.id !== state.edit.id && c.label.toLowerCase() === name.toLowerCase(); });
    if (clash) { toast('There is already a category called ' + name + '.'); return; }
    if (state.edit.id) data.cats.forEach(function (c) { if (c.id === state.edit.id) c.label = name; });
    else { if (data.cats.length >= 30) { toast('That is the most categories you can add.'); return; } data.cats.push({ id: 'c_' + Math.random().toString(36).slice(2, 9), label: name }); }
    save(); closeSheet(); render(); toast('Saved');
  }
  function delCat() {
    var id = state.edit.id, n = data.items.filter(function (it) { return it.cat === id; }).length;
    if (!window.confirm('Delete this category?' + (n ? ' Its ' + plural(n, 'item') + ' move to Other.' : ''))) return;
    data.cats = data.cats.filter(function (c) { return c.id !== id; });
    data.items.forEach(function (it) { if (it.cat === id) it.cat = 'other'; });
    if (state.cat === id) state.cat = 'all';
    save(); closeSheet(); render(); toast('Category deleted');
  }

  // ---------------------------------------------------------------- backup and CSV
  function exportData() {
    data.prefs.lastBackup = today();
    save();
    shareOrDownload(JSON.stringify(data, null, 1), 'renewals-vault-backup-' + today() + '.json', 'application/json', function () { toast('Backup exported'); });
    render();
  }
  function readFile(file, cb) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('That file is too big.'); return; }
    var fr = new FileReader();
    fr.onload = function () { cb(String(fr.result)); };
    fr.onerror = function () { toast('That file could not be read.'); };
    fr.readAsText(file);
  }
  function importData(file) {
    readFile(file, function (text) {
      var next;
      try { next = Core.cleanData(text); } catch (e) { toast(e && e.message && /backup/.test(e.message) ? e.message : 'That file is not a Renewals Vault backup.'); return; }
      state.edit = { next: next };
      var fresh = next.items.filter(function (n) { return !data.items.some(function (o) { return o.id === n.id || Core.sameItem(o, n); }); }).length;
      var h = '<div class="preview">This backup has <b>' + plural(next.items.length, 'item') + '</b>' + (next.cats.length ? ' and ' + next.cats.length + ' own categor' + (next.cats.length === 1 ? 'y' : 'ies') : '') + '.</div>' +
        '<button type="button" class="btn primary wide" data-act="restoreMerge">Add the ' + plural(fresh, 'new item') + ' to this device</button><div style="height:8px"></div>' +
        '<button type="button" class="btn danger wide" data-act="restoreReplace">Replace everything on this device</button>' +
        '<p class="foot" style="margin:12px 2px">Adding keeps what you have and skips items already here. Replacing also brings back the backup\'s settings.</p>';
      openSheet('Restore', h, false, 'restore');
    });
  }
  function restore(replace) {
    var next = state.edit && state.edit.next; if (!next) return;
    if (replace) {
      if (!window.confirm('Replace all ' + plural(data.items.length, 'item') + ' on this device with the backup?')) return;
      data = next;
    } else {
      next.cats.forEach(function (c) { if (!data.cats.some(function (o) { return o.id === c.id; })) data.cats.push(c); });
      var added = 0;
      next.items.forEach(function (n) { if (!data.items.some(function (o) { return o.id === n.id || Core.sameItem(o, n); })) { data.items.push(n); added++; } });
      state.edit.added = added;
    }
    save(); applyTheme(); closeSheet(); go('home'); toast(replace ? 'Backup restored' : 'Backup added');
  }
  function importCsv(file) {
    readFile(file, function (text) {
      var rows = Core.parseCSV(text);
      if (rows.length < 1) { toast('That file is empty.'); return; }
      state.edit = { rows: rows, dayFirst: data.prefs.dateStyle !== 'mdy' };
      csvPreview();
    });
  }
  function csvPreview() {
    var e = state.edit, res = Core.csvToItems(e.rows, data, e.dayFirst);
    var dupes = 0;
    res.items = res.items.filter(function (n) { var d = data.items.some(function (o) { return Core.sameItem(o, n); }); if (d) dupes++; return !d; });
    e.res = res;
    var h = '<div class="preview">Ready to add <b>' + plural(res.items.length, 'item') + '</b>' + (res.newCats.length ? ' and ' + res.newCats.length + ' new categor' + (res.newCats.length === 1 ? 'y' : 'ies') : '') + '.</div>';
    if (Core.ambiguousDates(res.dates)) {
      h += '<label class="l">Dates like 03/04/2027 mean</label><div class="seg"><button type="button" data-dayfirst="1" class="' + (e.dayFirst ? 'on' : '') + '">3 April (day first)</button><button type="button" data-dayfirst="0" class="' + (e.dayFirst ? '' : 'on') + '">March 4 (month first)</button></div>';
    }
    if (res.items.length) h += '<div class="group">' + Core.sortByDate(res.items).slice(0, 8).map(function (it) {
      return '<div class="cell">' + catIcon(it.cat) + '<div class="grow"><div class="t trunc">' + esc(it.name) + '</div><div class="t2">' + esc(date(it.exp)) + ' · ' + esc(Core.cycleShort(it.every)) + '</div></div></div>';
    }).join('') + (res.items.length > 8 ? '<p class="empty">and ' + (res.items.length - 8) + ' more</p>' : '') + '</div>';
    if (dupes) h += '<p class="foot" style="margin:0 2px 8px">' + plural(dupes, 'row') + ' already in your vault, skipped.</p>';
    if (res.skipped.length) h += '<h3 style="margin-left:2px">Skipped</h3><div class="group pad tiny">' + res.skipped.slice(0, 12).map(function (s) { return 'Row ' + s.row + ': ' + esc(s.why); }).join('<br>') + (res.skipped.length > 12 ? '<br>and ' + (res.skipped.length - 12) + ' more' : '') + '</div>';
    h += '<p class="foot" style="margin:8px 2px">Needs at least a name column and an expiry date column. Other columns it reads: category, repeat, remind_days, cost, where_to_renew, website, reference, notes.</p>';
    openSheet('Import CSV', h, res.items.length ? 'Add ' + res.items.length : false, 'csv');
  }
  function saveCsv() {
    var res = state.edit.res; if (!res || !res.items.length) return;
    res.newCats.forEach(function (c) { data.cats.push(c); });
    res.items.forEach(function (it) { data.items.push(it); });
    var n = res.items.length;
    save(); askPersist(); closeSheet(); go('home'); toast(plural(n, 'item') + ' added');
  }
  function exportCsv() {
    if (!data.items.length) { toast('Nothing to export yet.'); return; }
    shareOrDownload(Core.toCSV(data.items, data), 'renewals-' + today() + '.csv', 'text/csv', function () { toast('Spreadsheet exported'); });
  }
  function applyPreset(i) {
    var p = Core.PRESETS[i]; if (!p) return;
    var name = document.getElementById('f_name');
    name.value = p.name;
    document.getElementById('f_cat').value = p.cat;
    document.getElementById('f_every').value = String(p.every);
    document.getElementById('everyBox').classList.add('hide');
    document.getElementById('f_warn').value = String(p.warn);
    var exp = document.getElementById('f_exp');
    if (exp.focus) exp.focus();
  }

  // ---------------------------------------------------------------- events
  document.addEventListener('click', function (ev) {
    var t = ev.target, el;
    if ((el = closest(t, '[data-go]'))) { ev.preventDefault(); state.q = ''; closeSheetIfOpen(); go(el.getAttribute('data-go')); return; }
    if ((el = closest(t, '[data-open]'))) { go('item', el.getAttribute('data-open'), el.getAttribute('data-from') || 'home'); return; }
    if ((el = closest(t, '[data-cat]'))) { state.cat = el.getAttribute('data-cat'); render(); return; }
    if ((el = closest(t, '[data-part]'))) { settingsForm(el.getAttribute('data-part')); return; }
    if ((el = closest(t, '[data-editcat]'))) { catForm(el.getAttribute('data-editcat')); return; }
    if ((el = closest(t, '[data-themepick]'))) { data.prefs.theme = el.getAttribute('data-themepick'); save(); applyTheme(); render(); return; }
    if ((el = closest(t, '[data-preset]'))) { applyPreset(+el.getAttribute('data-preset')); return; }
    if ((el = closest(t, '[data-from]')) && closest(el, '#fromSeg')) {
      var it0 = find(state.edit.id); state.edit.fromToday = el.getAttribute('data-from') === '1';
      Array.prototype.forEach.call(el.parentNode.children, function (b) { b.classList.toggle('on', b === el); });
      document.getElementById('r_exp').value = Core.nextExpiry(it0, state.edit.fromToday, today());
      return;
    }
    if ((el = closest(t, '[data-dayfirst]'))) { state.edit.dayFirst = el.getAttribute('data-dayfirst') === '1'; csvPreview(); return; }
    if (!(el = closest(t, '[data-act]'))) return;
    var act = el.getAttribute('data-act'), it = state.view === 'item' ? find(state.id) : null;
    switch (act) {
      case 'add': newItem(); break;
      case 'sample':
        if (data.items.length) return;
        data = Core.sampleData(today(), data); save(); go('home'); toast('Sample data loaded. Erase it in Settings when you are ready.'); break;
      case 'renew': if (it) renewForm(it); break;
      case 'undoRenew': if (it) undoRenew(it); break;
      case 'cal': if (it) calForm([it], it.name); break;
      case 'calAll': calForm(active(), 'All renewals'); break;
      case 'calOpen': calOpen(); break;
      case 'calShare': if (state.cal) shareOrDownload(state.cal.ics, state.cal.name, 'text/calendar'); break;
      case 'calDownload': if (state.cal) download(new Blob([state.cal.ics], { type: 'text/calendar' }), state.cal.name); break;
      case 'edit': if (it) itemForm(it, false); break;
      case 'archive': if (it) { it.arch = true; it.updated = Date.now(); save(); render(); toast('Stopped tracking ' + it.name); } break;
      case 'unarchive': if (it) { it.arch = false; it.updated = Date.now(); save(); render(); toast('Tracking ' + it.name + ' again'); } break;
      case 'delete':
        if (it && window.confirm('Delete ' + it.name + ' and its history? This cannot be undone.')) {
          data.items = data.items.filter(function (x) { return x.id !== it.id; }); save(); go(state.from || 'home'); toast('Deleted');
        }
        break;
      case 'addCat': catForm(''); break;
      case 'delCat': delCat(); break;
      case 'exportData': exportData(); break;
      case 'importData': document.getElementById('importFile').click(); break;
      case 'restoreMerge': restore(false); break;
      case 'restoreReplace': restore(true); break;
      case 'importCsv': document.getElementById('csvFile').click(); break;
      case 'exportCsv': exportCsv(); break;
      case 'wipe':
        if (window.confirm('Erase all renewals, categories and settings on this device? Export a backup first if you might need them.') &&
          window.confirm('Are you sure? This cannot be undone.')) {
          var theme = data.prefs.theme; data = Core.emptyData(); data.prefs.theme = theme; save(); go('home'); toast('All data erased');
        }
        break;
    }
  });
  document.getElementById('backBtn').addEventListener('click', function () { go(state.from || 'home'); });
  document.getElementById('addBtn').addEventListener('click', newItem);
  document.getElementById('editBtn').addEventListener('click', function () { var it = find(state.id); if (it) itemForm(it, false); });
  document.getElementById('sheetClose').addEventListener('click', closeSheet);
  document.getElementById('shade').addEventListener('click', closeSheet);
  document.getElementById('sheetSave').addEventListener('click', function () {
    if (state.editKind === 'item') saveItem();
    else if (state.editKind === 'renew') saveRenew();
    else if (state.editKind === 'settings') saveSettings();
    else if (state.editKind === 'cat') saveCat();
    else if (state.editKind === 'csv') saveCsv();
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && sheetWrap.className === 'open') closeSheet(); });
  document.getElementById('importFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; importData(f); });
  document.getElementById('csvFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; importCsv(f); });
  view.addEventListener('input', function (ev) {
    if (ev.target.id !== 'q') return;
    state.q = ev.target.value;
    var box = document.getElementById(state.view === 'vault' ? 'vaultList' : 'homeList');
    if (box) box.innerHTML = state.view === 'vault' ? vaultListHtml() : homeListHtml();
  });
  sheetBody.addEventListener('input', function (ev) { if (ev.target.id === 'f_ref') refWarn(); });
  sheetBody.addEventListener('change', function (ev) {
    if (ev.target.id === 'f_every') document.getElementById('everyBox').classList.toggle('hide', ev.target.value !== 'other');
  });
  // A new day while the app sat open in the background: redraw so counts stay right.
  function wake() { if (state.day !== today() && sheetWrap.className !== 'open') render(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
  window.addEventListener('focus', wake);
  window.addEventListener('pageshow', wake);
  window.addEventListener('storage', function (ev) { if (ev.key === KEY && sheetWrap.className !== 'open') { data = load(); applyTheme(); render(); } });

  // ---------------------------------------------------------------- start
  applyTheme();
  applyLayout();
  render();
  if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline mode not available */ }); });
  }
  // For the tests and for anyone extending the app.
  window.RenewalsVault = { state: state, render: render, getData: function () { return data; } };
})();
