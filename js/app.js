/*
 * Campus Lab Hardware Reservation System, UI prototype.
 *
 * Front end only: no database, no server-side code. Every screen reads and writes a
 * plain JavaScript object (db) built from js/data.js. Actions such as approving a
 * request or recording a return are simulated on the client so the interface can be
 * demonstrated end to end. Refreshing the page restores the sample data.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ constants */
  var DAY = 864e5;
  var ROLES = { student: 'Student', faculty: 'Faculty / Adviser', staff: 'Lab Administrator / Staff' };
  var COND_RANK = { 'Good': 0, 'Fair': 1, 'Needs repair': 2, 'Damaged': 3 };
  var CONDS = Object.keys(COND_RANK);
  var STATUS_CLS = { 'Pending endorsement': 'warn', 'Pending approval': 'info', 'Approved': 'ok', 'Released': 'accent',
    'Overdue': 'bad', 'Returned': 'mute', 'Rejected': 'bad', 'Cancelled': 'mute' };
  var NAV = [
    { g: 'Workspace', id: 'dashboard', label: 'Dashboard', icon: 'speedometer2', roles: 'student faculty staff' },
    { g: 'Workspace', id: 'equipment', label: 'Equipment', icon: 'box-seam', roles: 'student faculty staff' },
    { g: 'Workspace', id: 'calendar', label: 'Schedule', icon: 'calendar3', roles: 'student faculty staff' },
    { g: 'Workspace', id: 'reserve', label: 'New reservation', icon: 'calendar-plus', roles: 'student faculty' },
    { g: 'Workspace', id: 'my-reservations', label: 'My reservations', icon: 'journal-check', roles: 'student faculty' },
    { g: 'Workspace', id: 'requests', label: 'Requests', icon: 'inboxes', roles: 'faculty staff', badge: true },
    { g: 'Workspace', id: 'verify', label: 'QR verification', icon: 'qr-code-scan', roles: 'staff' },
    { g: 'Records', id: 'transactions', label: 'Transactions', icon: 'arrow-left-right', roles: 'student faculty staff' },
    { g: 'Records', id: 'violations', label: 'Violations', icon: 'exclamation-octagon', roles: 'student staff' },
    { g: 'Records', id: 'reports', label: 'Reports', icon: 'bar-chart-line', roles: 'staff' },
    { g: 'Records', id: 'audit-trail', label: 'Audit trail', icon: 'shield-check', roles: 'staff' },
    { g: 'Records', id: 'notifications', label: 'Notifications', icon: 'bell', roles: 'student faculty staff' },
    { g: 'Administration', id: 'accounts', label: 'Accounts', icon: 'people', roles: 'staff' },
    { g: 'Administration', id: 'lab-rules', label: 'Lab rules', icon: 'sliders', roles: 'staff' }
  ];

  /* ------------------------------------------------------------------ state */
  var db = window.SAMPLE.build(new Date());
  var session = '';
  var ui = {
    route: 'dashboard',
    eq: { q: '', lab: 'all', cat: 'all', avail: 'all', cond: 'all' },
    resFilter: 'all', reqTab: 'open', reqLab: 'all',
    trans: { q: '', status: 'all', lab: 'all' },
    reportTab: 'reservation', reportLab: 'all',
    audit: { q: '', type: 'all' },
    cal: { start: mondayOf(new Date()), lab: 'all', item: 'all', day: 0, mine: false },
    reserveItem: '', verify: { code: '', rid: '', msg: '', done: null }, scanIdx: 0, loginRole: 'student'
  };

  /* ------------------------------------------------------------------ helpers */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function uid() { return 'x' + Math.random().toString(36).slice(2, 9); }
  function fmtDT(v) {
    if (!v) return '';
    var d = new Date(v), o = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
    if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    return d.toLocaleString('en-US', o);
  }
  function fmtD(v) { return new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function toInput(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function icon(n) { return '<i class="bi bi-' + n + '" aria-hidden="true"></i>'; }
  function me() { return db.users.find(function (u) { return u.id === session; }); }
  function U(id) { return db.users.find(function (u) { return u.id === id; }) || { name: 'Unknown', short: 'Unknown', role: '' }; }
  function E(id) { return db.equipment.find(function (e) { return e.id === id; }); }
  function L(id) { return db.labs.find(function (l) { return l.id === id; }); }
  function R(id) { return db.reservations.find(function (r) { return r.id === id; }); }
  function byCode(code) { code = String(code || '').trim().toUpperCase(); return db.reservations.find(function (r) { return r.code === code; }); }
  function initials(n) { return n.replace(/^(Prof\.|Ms\.|Mr\.)\s*/, '').split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  function mondayOf(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function fmtTime(d) { return new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function dispStatus(r) { return (r.status === 'Released' && new Date(r.end) < new Date()) ? 'Overdue' : r.status; }
  function effEnd(r) { return r.status === 'Released' ? new Date(Math.max(new Date(r.end).getTime(), Date.now())) : new Date(r.end); }
  function holding(r) { return r.status === 'Approved' || r.status === 'Released'; }
  /* A released item counts as out from the moment it was handed over, even if pickup was booked for later. */
  function effStart(r) { return r.status === 'Released' && r.release ? new Date(Math.min(new Date(r.start).getTime(), new Date(r.release.at).getTime())) : new Date(r.start); }
  function overlaps(itemId, start, end, exclude) {
    return db.reservations.filter(function (r) {
      return r.itemId === itemId && r.id !== exclude && holding(r) && effStart(r) < end && effEnd(r) > start;
    });
  }
  function usedIn(itemId, start, end, exclude) { return overlaps(itemId, start, end, exclude).reduce(function (a, r) { return a + r.qty; }, 0); }
  function availNow(e) { return Math.max(0, e.total - usedIn(e.id, new Date(), new Date(Date.now() + 6e4))); }
  function loanedQty(e) { return db.reservations.filter(function (r) { return r.itemId === e.id && r.status === 'Released'; }).reduce(function (a, r) { return a + r.qty; }, 0); }

  function badge(s) { return '<span class="st st-' + (STATUS_CLS[s] || 'mute') + '">' + esc(s) + '</span>'; }
  function condBadge(c) { var k = c === 'Good' ? 'ok' : c === 'Fair' ? 'warn' : 'bad'; return '<span class="cd cd-' + k + '">' + esc(c) + '</span>'; }
  /* Equipment picture: uses e.img when set, otherwise assets/equipment/<code>.svg.
     To use a real photo, drop it in assets/equipment/ and set img: 'assets/equipment/<file>.jpg' on the item in data.js. */
  function eqThumb(e, size) {
    var src = e.img || ('assets/equipment/' + e.id + '.svg');
    return '<img class="eq-thumb eq-' + (size || 'md') + '" src="' + esc(src) + '" alt="' + esc(e.name) + '" title="' + esc(e.name) + '" loading="lazy" onerror="this.onerror=null;this.src=\'assets/equipment/_generic.svg\'">';
  }
  function eqCell(e, extra) { return '<div class="eq-cell">' + eqThumb(e, 'sm') + '<div class="eq-txt">' + esc(e.name) + (extra || '') + '</div></div>'; }
  function assetCode(c) { return '<code class="asset">' + esc(c) + '</code>'; }
  function meter(n, t) {
    var p = t ? Math.round(n / t * 100) : 0, cls = p === 0 ? 'low' : p <= 34 ? 'mid' : '';
    return '<span class="meter ' + cls + '"><i style="width:' + p + '%"></i></span>';
  }
  function emptyState(ic, text) { return '<div class="empty">' + icon(ic) + esc(text) + '</div>'; }
  function qrTag(text) {
    try {
      var q = qrcode(0, 'M'); q.addData(String(text)); q.make();
      return '<div class="qr" role="img" aria-label="QR code for ' + esc(text) + '">' + q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }) + '</div>';
    } catch (e) { return '<div class="qr mono" style="line-height:1.4">' + esc(text) + '</div>'; }
  }
  function dueText(r) {
    var ms = new Date(r.end) - Date.now();
    if (ms < 0) { var d = Math.floor(-ms / DAY); return d >= 1 ? 'Overdue by ' + plural(d, 'day') : 'Overdue since ' + fmtDT(r.end); }
    if (ms < DAY) return 'Due today, ' + new Date(r.end).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return 'Due ' + fmtDT(r.end);
  }

  /* ------------------------------------------------------------------ logging & notifications */
  function log(action, target, detail) { db.audit.unshift({ id: uid(), at: new Date().toISOString(), userId: session, action: action, target: target, detail: detail }); }
  function notify(userId, type, text, resId) { if (userId) db.notes.unshift({ id: uid(), userId: userId, type: type, text: text, at: new Date().toISOString(), resId: resId || '', read: false }); }
  function notifyStaff(labId, text, resId) {
    db.users.filter(function (u) { return u.role === 'staff' && u.active && u.lab === labId; }).forEach(function (u) { notify(u.id, 'info', text, resId); });
  }

  /* Due-date reminders. A real system would run this on a schedule; the prototype checks whenever a screen is drawn. */
  /* ------------------------------------------------------------------ violations and account standing
     Students earn points for late returns and for returning equipment damaged or short.
     Points lead to a warning, a timed suspension, then deactivation. Staff can waive a violation. */
  var POLICY = { warnAt: 1, suspendAt: 3, deactivateAt: 5, suspendDays: 7, graceMin: 15, longLateDays: 3,
    pts: { late: 1, lateLong: 2, repair: 3, damaged: 5, missing: 3 } };
  function isStudent(u) { return !!u && u.role === 'student'; }
  function pointsOf(uid) { return db.violations.filter(function (v) { return v.userId === uid && !v.waived; }).reduce(function (a, v) { return a + v.points; }, 0); }
  function standing(u) {
    var pts = pointsOf(u.id), until = u.suspendedUntil ? new Date(u.suspendedUntil).getTime() : 0;
    var level = !u.active ? 'deact' : until > Date.now() ? 'susp' : pts >= POLICY.warnAt ? 'warn' : 'good';
    var toS = POLICY.suspendAt - pts, toD = POLICY.deactivateAt - pts, next;
    if (level === 'deact') next = 'This account is deactivated after repeated or serious violations. A laboratory administrator must review it.';
    else if (level === 'susp') next = 'Suspended until ' + fmtDT(until) + '. You can browse equipment but cannot make reservations.';
    else if (pts === 0) next = 'No violations. Return equipment on time and in good condition to keep it that way.';
    else if (toS > 0) next = plural(toS, 'more point') + ' will suspend the account for ' + plural(POLICY.suspendDays, 'day') + '.';
    else next = 'Any new violation suspends the account again. ' + plural(Math.max(toD, 0), 'more point') + ' will deactivate it.';
    return { pts: pts, level: level, until: until, next: next,
      label: { good: 'Good standing', warn: 'Warning', susp: 'Suspended', deact: 'Deactivated' }[level],
      cls: { good: 'ok', warn: 'warn', susp: 'bad', deact: 'bad' }[level] };
  }
  function standBadge(u) { var s = standing(u); return '<span class="st st-' + s.cls + '">' + s.label + '</span>'; }
  function canReserve(u) {
    if (!isStudent(u)) return { ok: true };
    var s = standing(u);
    if (s.level === 'susp') return { ok: false, text: 'Your account is suspended until ' + fmtDT(s.until) + ' because of violation points. You can browse but not reserve.' };
    if (db.reservations.some(function (r) { return r.userId === u.id && dispStatus(r) === 'Overdue'; })) return { ok: false, text: 'You have overdue equipment. Return it before making a new reservation.' };
    return { ok: true };
  }
  /* What a return would cost the borrower: late return, damage, or missing units. */
  function assess(r, cond, qty, when) {
    var out = [], e = E(r.itemId), b = U(r.userId); if (!isStudent(b)) return out;
    var over = when.getTime() - new Date(r.end).getTime();
    if (over > POLICY.graceMin * 6e4) {
      var days = Math.ceil(over / DAY), long = days > POLICY.longLateDays;
      out.push({ type: 'Late return', pts: long ? POLICY.pts.lateLong : POLICY.pts.late, detail: e.name + ' returned ' + plural(days, 'day') + ' late (' + r.code + ')' });
    }
    var worse = COND_RANK[cond] > COND_RANK[r.release.cond] && COND_RANK[cond] >= 2;
    if (worse && cond === 'Damaged') out.push({ type: 'Damaged item', pts: POLICY.pts.damaged, detail: e.name + ' returned damaged (' + r.code + ')' });
    else if (worse) out.push({ type: 'Item needs repair', pts: POLICY.pts.repair, detail: e.name + ' returned needing repair (' + r.code + ')' });
    if (qty < r.release.qty) out.push({ type: 'Missing units', pts: POLICY.pts.missing, detail: plural(r.release.qty - qty, 'unit') + ' of ' + e.name + ' not returned (' + r.code + ')' });
    return out;
  }
  function recordViolation(b, r, o) {
    db.violations.unshift({ id: uid(), userId: b.id, resId: r ? r.id : '', code: r ? r.code : '', type: o.type, points: o.pts, detail: o.detail, at: new Date().toISOString(), by: session, waived: false, waivedBy: '', waivedAt: '', waiveNote: '' });
    log('Violation', r ? r.code : b.username, o.type + ' (+' + o.pts + ') for ' + b.name + ': ' + o.detail);
  }
  /* Apply the consequence for the student's new total. Returns a short sentence for staff. */
  function enforce(b, added, list) {
    var pts = pointsOf(b.id), was = standing(b), what = list.map(function (o) { return o.type + ' (+' + o.pts + ')'; }).join(', ');
    var adv = b.adviserId;
    if (b.active && pts >= POLICY.deactivateAt) {
      b.active = false; b.suspendedUntil = '';
      log('Account change', b.username, 'Deactivated automatically at ' + pts + ' violation points');
      notify(b.id, 'danger', 'Violation recorded: ' + what + '. You now have ' + pts + ' points, so your account was deactivated. Visit the laboratory administrator to have it reviewed.');
      notify(adv, 'danger', b.name + '\'s account was deactivated after ' + pts + ' violation points (' + what + ').');
      return b.name + ' is now at ' + pts + ' points and the account was deactivated.';
    }
    if (b.active && pts >= POLICY.suspendAt && was.level !== 'susp') {
      b.suspendedUntil = new Date(Date.now() + POLICY.suspendDays * DAY).toISOString();
      log('Account change', b.username, 'Suspended for ' + plural(POLICY.suspendDays, 'day') + ' at ' + pts + ' violation points');
      notify(b.id, 'danger', 'Violation recorded: ' + what + '. You now have ' + pts + ' points, so you are suspended from reserving equipment until ' + fmtDT(b.suspendedUntil) + '.');
      notify(adv, 'warn', b.name + ' was suspended from reserving equipment for ' + plural(POLICY.suspendDays, 'day') + ' (' + what + ').');
      return b.name + ' is now at ' + pts + ' points and is suspended for ' + plural(POLICY.suspendDays, 'day') + '.';
    }
    notify(b.id, 'warn', 'Warning. Violation recorded: ' + what + '. You now have ' + pts + ' points. ' + standing(b).next);
    return b.name + ' received a warning and is now at ' + pts + ' points.';
  }
  function refreshReminders() {
    var now = Date.now();
    db.reservations.forEach(function (r) {
      if (r.status !== 'Released' || !r.release) return;
      var end = new Date(r.end).getTime(), e = E(r.itemId);
      if (end < now && !r.remindOver) {
        r.remindOver = true;
        notify(r.userId, 'danger', e.name + ' x' + r.release.qty + ' was due ' + fmtDT(r.end) + '. Please return it to the ' + L(e.lab).name + '. Late returns add violation points.', r.id);
        notifyStaff(e.lab, 'Overdue: ' + e.name + ' x' + r.release.qty + ' (' + U(r.userId).name + ').', r.id);
      } else if (end >= now && end - now <= DAY && !r.remindSoon) {
        r.remindSoon = true;
        notify(r.userId, 'warn', e.name + ' x' + r.release.qty + ' is due ' + fmtDT(r.end) + '.', r.id);
      }
    });
  }

  /* ------------------------------------------------------------------ feedback widgets */
  function toast(msg, kind) {
    var wrap = $('#toasts'); if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast align-items-center show mb-2'; el.setAttribute('role', 'status');
    var ic = kind === 'bad' ? 'exclamation-octagon' : kind === 'warn' ? 'exclamation-triangle' : 'check-circle';
    var col = kind === 'bad' ? 'var(--bad)' : kind === 'warn' ? 'var(--warn)' : 'var(--ok)';
    el.innerHTML = '<div class="d-flex"><div class="toast-body"><span style="color:' + col + '">' + icon(ic) + '</span> ' + esc(msg) + '</div><button type="button" class="btn-close me-2 m-auto" aria-label="Close"></button></div>';
    wrap.appendChild(el);
    var kill = function () { el.remove(); };
    el.querySelector('.btn-close').addEventListener('click', kill);
    setTimeout(kill, 4200);
  }
  function modalInst() { return bootstrap.Modal.getOrCreateInstance($('#appModal')); }
  function openModal(html, size) {
    $('#modalDialog').className = 'modal-dialog modal-dialog-scrollable ' + (size || '');
    $('#modalDialog').innerHTML = html;
    modalInst().show();
  }
  function closeModal() { modalInst().hide(); }
  function modalShell(title, body, footer, formId) {
    var inner = '<div class="modal-header"><h2 class="modal-title fs-5">' + title + '</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body">' + body + '</div><div class="modal-footer">' + footer + '</div>';
    return formId ? '<form class="modal-content" id="' + formId + '" data-form="' + formId + '" novalidate>' + inner + '</form>' : '<div class="modal-content">' + inner + '</div>';
  }
  var CLOSE_BTN = '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>';

  /* ------------------------------------------------------------------ shell */
  function allowed(id) { var n = NAV.find(function (x) { return x.id === id; }); return !!n && n.roles.split(' ').indexOf(me().role) > -1; }
  function pendingCount() {
    var u = me();
    if (u.role === 'staff') return db.reservations.filter(function (r) { return r.status === 'Pending approval'; }).length;
    if (u.role === 'faculty') return db.reservations.filter(function (r) { return r.status === 'Pending endorsement' && U(r.userId).adviserId === u.id; }).length;
    return 0;
  }
  function unreadCount() { var u = me(); return db.notes.filter(function (n) { return n.userId === u.id && !n.read; }).length; }

  function renderLogin() {
    var role = ui.loginRole;
    var accts = db.users.filter(function (u) { return u.role === role; });
    var rp = [['student', 'mortarboard', 'Student'], ['faculty', 'person-workspace', 'Faculty or adviser'], ['staff', 'clipboard2-check', 'Lab admin or staff']]
      .map(function (r) {
        return '<div><input type="radio" name="role" id="role-' + r[0] + '" value="' + r[0] + '"' + (role === r[0] ? ' checked' : '') + '><label for="role-' + r[0] + '">' + icon(r[1]) + r[2] + '</label></div>';
      }).join('');
    $('#app').innerHTML =
      '<div class="login"><section class="login-side" aria-label="About"><div class="login-brand"><span class="brand-mark">CLR</span><span>Lab Reservation</span></div>' +
      '<div class="login-copy"><span class="eyebrow">Davao del Norte State College</span><h1>Reserve laboratory equipment without the paperwork.</h1>' +
      '<p>One place to request, approve, release, and return reusable equipment for the IT, Science, Food Technology, and Fisheries and Aquatic Sciences laboratories.</p>' +
      '<ul class="feat"><li>' + icon('calendar-check') + '<span><b>Reserve online</b>Check availability and lab rules before you submit.</span></li>' +
      '<li>' + icon('patch-check') + '<span><b>Clear approvals</b>Adviser endorsement and laboratory approval, tracked end to end.</span></li>' +
      '<li>' + icon('qr-code-scan') + '<span><b>QR verification</b>Show a code at pickup and return; staff scan to confirm.</span></li></ul></div>' +
      '<p class="login-foot">Institute of Computing</p></section>' +
      '<section class="login-main"><div class="login-card"><h2>Welcome back</h2>' +
      '<p class="text-muted-2 mb-4">Interface prototype. Pick a sample account; any password works and nothing is stored.</p>' +
      '<form id="loginForm" data-form="login" novalidate>' +
      '<div class="small-label mb-2">Sign in as</div><div class="role-pick mb-3" role="radiogroup" aria-label="Role">' + rp + '</div>' +
      '<div class="mb-3"><label class="form-label" for="login-user">Sample account</label><select class="form-select" id="login-user" name="user" required>' +
      accts.map(function (u) { return '<option value="' + u.id + '">' + esc(u.name) + ' (' + esc(u.username) + ')' + (u.active ? '' : ' - deactivated') + '</option>'; }).join('') + '</select></div>' +
      '<div class="mb-3"><label class="form-label" for="login-pass">Password</label><div class="input-group"><input class="form-control" type="password" id="login-pass" name="pass" value="sample123" required autocomplete="off">' +
      '<button class="btn btn-outline-secondary" type="button" data-action="toggle-pass" aria-label="Show or hide password">' + icon('eye') + '</button></div>' +
      '<div class="invalid-feedback">Enter a password.</div></div>' +
      '<div id="loginMsg" class="mb-3" aria-live="polite"></div>' +
      '<button class="btn btn-primary btn-lg w-100" type="submit">Sign in</button></form></div></section></div>';
  }

  function renderShell() {
    var u = me();
    var groups = {};
    NAV.forEach(function (n) { if (n.roles.split(' ').indexOf(u.role) > -1) (groups[n.g] = groups[n.g] || []).push(n); });
    var nav = Object.keys(groups).map(function (g) {
      return '<div class="nav-group"><span class="small-label">' + g + '</span>' + groups[g].map(function (n) {
        return '<a class="navl" href="#' + n.id + '" data-nav="' + n.id + '">' + icon(n.icon) + '<span>' + n.label + '</span><span class="count" data-count="' + n.id + '" hidden></span></a>';
      }).join('') + '</div>';
    }).join('');
    var demo = ['student', 'faculty', 'staff'].map(function (r) {
      var x = db.users.find(function (d) { return d.role === r && d.active; });
      return x ? '<li><button class="dropdown-item" data-action="switch" data-id="' + x.id + '">' + esc(ROLES[r]) + ': ' + esc(x.short) + '</button></li>' : '';
    }).join('');
    $('#app').innerHTML =
      '<header class="topbar"><button class="icon-btn" id="menuBtn" data-action="menu" aria-label="Open menu">' + icon('list') + '</button>' +
      '<a class="brand" href="#dashboard"><span class="brand-mark">CLR</span><span class="brand-text"><strong>Lab Reservation</strong><span>Davao del Norte State College</span></span></a>' +
      '<span class="proto-pill" title="All records are sample data; nothing is saved and a refresh restores the originals.">' + icon('stars') + ' Prototype, sample data</span><span class="ms-auto"></span><a class="icon-btn" href="#notifications" aria-label="Notifications">' + icon('bell') + '<span class="dot-badge" id="bellCount" hidden></span></a>' +
      '<div class="dropdown"><button class="user-chip" data-bs-toggle="dropdown" aria-expanded="false"><span class="avatar">' + esc(initials(u.name)) + '</span>' +
      '<span class="meta"><b>' + esc(u.short) + '</b><span>' + esc(ROLES[u.role]) + '</span></span>' + icon('chevron-down') + '</button>' +
      '<ul class="dropdown-menu dropdown-menu-end"><li><h6 class="dropdown-header">Switch sample account</h6></li>' + demo + '<li><hr class="dropdown-divider"></li>' +
      '<li><button class="dropdown-item" data-action="logout">' + icon('box-arrow-right') + ' Sign out</button></li></ul></div></header>' +
      '<div class="scrim" data-action="menu-close"></div>' +
      '<nav class="sidenav" id="sidenav" aria-label="Main"><a class="side-brand" href="#dashboard"><span class="brand-mark">CLR</span><span class="brand-text"><strong>Lab Reservation</strong><span>Davao del Norte State College</span></span></a>' + nav +
      '<div class="side-foot"><button class="btn btn-sm btn-outline-secondary w-100 mb-2" data-action="reset">' + icon('arrow-counterclockwise') + ' Reset sample data</button>Sample data only. This prototype has no database or backend.</div></nav>' +
      '<main class="content" id="main" tabindex="-1"></main>';
  }

  function updateBadges() {
    var p = pendingCount(), n = unreadCount();
    $$('[data-count]').forEach(function (el) {
      var v = el.dataset.count === 'requests' ? p : el.dataset.count === 'notifications' ? n : 0;
      el.hidden = !v; el.textContent = v;
    });
    var b = $('#bellCount'); if (b) { b.hidden = !n; b.textContent = n; }
  }

  function render() {
    if (!session) { renderLogin(); return; }
    if (!$('#main')) renderShell();
    if (!allowed(ui.route)) ui.route = 'dashboard';
    refreshReminders();
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === ui.route); });
    var views = { 'dashboard': viewDashboard, 'equipment': viewEquipment, 'calendar': viewCalendar, 'reserve': viewReserve, 'my-reservations': viewMine, 'requests': viewRequests,
      'verify': viewVerify, 'transactions': viewTransactions, 'reports': viewReports, 'audit-trail': viewAudit, 'accounts': viewAccounts,
      'lab-rules': viewRules, 'notifications': viewNotifications, 'violations': viewViolations };
    $('#main').innerHTML = views[ui.route]();
    updateBadges();
    if (ui.route === 'reserve') updateReserveCheck();
    if (ui.route === 'equipment') renderEquipmentRows();
    if (ui.route === 'verify') updateRetPenalty();
  }
  function go(route) { ui.route = route; if (location.hash !== '#' + route) location.hash = route; else render(); }

  /* ------------------------------------------------------------------ shared tables */
  function resRows(list, opt) {
    opt = opt || {};
    if (!list.length) return emptyState('inbox', opt.empty || 'No reservations to show.');
    return '<div class="tbl-wrap"><table class="table tbl table-hover"><thead><tr><th>Code</th>' + (opt.user ? '<th>Borrower</th>' : '') + '<th>Equipment</th><th class="num">Qty</th><th>Schedule</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(function (r) {
        var e = E(r.itemId), s = dispStatus(r);
        return '<tr><td>' + assetCode(r.code) + '</td>' + (opt.user ? '<td>' + esc(U(r.userId).name) + '<span class="sub">' + esc(U(r.userId).unit) + '</span></td>' : '') +
          '<td>' + eqCell(e, '<span class="sub">' + esc(L(e.lab).name) + '</span>') + '</td><td class="num">' + r.qty + '</td>' +
          '<td class="nowrap">' + fmtDT(r.start) + '<span class="sub">to ' + fmtDT(r.end) + '</span></td><td>' + badge(s) + '</td>' +
          '<td class="text-end nowrap"><button class="btn btn-sm btn-outline-secondary" data-action="view-res" data-id="' + r.id + '">Details</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ------------------------------------------------------------------ dashboard */
  function greeting() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

  function viewDashboard() {
    var u = me();
    return u.role === 'staff' ? dashStaff(u) : dashUser(u);
  }
  function dashUser(u) {
    var mine = db.reservations.filter(function (r) { return r.userId === u.id; });
    var onLoan = mine.filter(function (r) { return r.status === 'Released'; });
    var waiting = mine.filter(function (r) { return r.status === 'Pending endorsement' || r.status === 'Pending approval'; });
    var ready = mine.filter(function (r) { return r.status === 'Approved'; });
    var overdue = onLoan.filter(function (r) { return dispStatus(r) === 'Overdue'; });
    var recent = mine.slice().sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt) || b.id.localeCompare(a.id); }).slice(0, 5);
    var endorse = u.role === 'faculty' ? db.reservations.filter(function (r) { return r.status === 'Pending endorsement' && U(r.userId).adviserId === u.id; }) : [];
    function loanRow(r) {
      var e = E(r.itemId), bad = dispStatus(r) === 'Overdue';
      return '<div class="list-row">' + eqThumb(e, 'md') + '<div class="grow"><div class="t">' + esc(e.name) + ' x' + r.qty + '</div><div class="s" style="' + (bad ? 'color:var(--bad)' : '') + '">' + dueText(r) + '</div></div><button class="btn btn-sm btn-outline-secondary" data-action="view-res" data-id="' + r.id + '">Details</button></div>';
    }
    function readyRow(r) {
      var e = E(r.itemId);
      return '<div class="list-row">' + eqThumb(e, 'md') + '<div class="grow"><div class="t">' + esc(e.name) + ' x' + r.qty + '</div><div class="s">Pickup ' + fmtDT(r.start) + ' at ' + esc(e.loc) + '</div></div><button class="btn btn-sm btn-primary" data-action="view-res" data-id="' + r.id + '">' + icon('qr-code') + ' Show QR</button></div>';
    }
    return '<div class="page-head"><div><h1>' + greeting() + ', ' + esc(u.short) + '</h1><p>' + esc(ROLES[u.role]) + ', ' + esc(u.unit) + '</p></div><a class="btn btn-primary" href="#reserve">' + icon('calendar-plus') + ' Reserve equipment</a></div>' +
      '<div class="strip"><div class="t-accent">' + icon('box-seam') + '<b>' + onLoan.length + '</b><span>On loan now</span></div><div class="t-bad ' + (overdue.length ? 'alert-n' : '') + '">' + icon('alarm') + '<b>' + overdue.length + '</b><span>Overdue</span></div><div class="t-ok">' + icon('bag-check') + '<b>' + ready.length + '</b><span>Ready for pickup</span></div><div class="t-warn">' + icon('hourglass-split') + '<b>' + waiting.length + '</b><span>Awaiting a decision</span></div></div>' +
      (isStudent(u) ? standingCard(u) : '') +
      (endorse.length ? '<div class="callout callout-warn mb-3">' + icon('hand-thumbs-up') + '<div><strong>' + plural(endorse.length, 'request') + ' waiting for your endorsement.</strong> <a href="#requests">Review requests</a></div></div>' : '') +
      '<div class="row g-3 mb-3"><div class="col-lg-6"><div class="panel h-100"><div class="panel-h"><h2>Return soon</h2></div>' + (onLoan.length ? onLoan.map(loanRow).join('') : emptyState('check2-circle', 'Nothing on loan.')) + '</div></div>' +
      '<div class="col-lg-6"><div class="panel h-100"><div class="panel-h"><h2>Ready for pickup</h2></div>' + (ready.length ? ready.map(readyRow).join('') : emptyState('box', 'No approved reservations waiting.')) + '</div></div></div>' +
      '<div class="panel"><div class="panel-h"><h2>Recent reservations</h2><a href="#my-reservations" class="small">View all</a></div>' + resRows(recent, { empty: 'You have not made any reservations yet.' }) + '</div>';
  }
  function standingCard(u) {
    var s = standing(u), pips = '';
    for (var i = 1; i <= POLICY.deactivateAt; i++) pips += '<span class="pip' + (i <= s.pts ? ' on ' + (i >= POLICY.deactivateAt ? 'pip-d' : i >= POLICY.suspendAt ? 'pip-s' : 'pip-w') : '') + '"></span>';
    var ic = { good: 'shield-check', warn: 'exclamation-triangle-fill', susp: 'slash-circle-fill', deact: 'x-octagon-fill' }[s.level];
    return '<div class="panel mb-3 standing standing-' + s.level + '"><div class="panel-b d-flex flex-wrap align-items-center gap-3">' +
      '<div class="standing-ic">' + icon(ic) + '</div><div class="grow" style="flex:1;min-width:220px"><div class="d-flex align-items-center gap-2 flex-wrap"><strong>Account standing</strong><span class="st st-' + s.cls + '">' + s.label + '</span></div>' +
      '<div class="small text-muted-2 mt-1">' + esc(s.next) + '</div></div>' +
      '<div><div class="pips" aria-label="' + s.pts + ' of ' + POLICY.deactivateAt + ' violation points">' + pips + '</div><div class="small text-muted-2 mt-1">' + plural(s.pts, 'violation point') + ' of ' + POLICY.deactivateAt + '</div></div>' +
      '<a class="btn btn-sm btn-outline-secondary" href="#violations">View record and rules</a></div></div>';
  }
  /* Equipment status donut (admin dashboard): every unit of equipment counted once.
     Out of service = items whose condition is Needs repair or Damaged. Reserved = approved bookings holding units now. */
  function stockBreakdown() {
    var out = { avail: 0, loan: 0, resv: 0, down: 0, total: 0, good: 0, fair: 0, bad: 0 };
    db.equipment.forEach(function (e) {
      out.total += e.total;
      if (e.cond === 'Good') out.good++; else if (e.cond === 'Fair') out.fair++; else out.bad++;
      if (e.cond === 'Needs repair' || e.cond === 'Damaged') { out.down += e.total; return; }
      var l = Math.min(loanedQty(e), e.total);
      var rv = Math.min(db.reservations.filter(function (r) { return r.itemId === e.id && r.status === 'Approved'; }).reduce(function (a, r) { return a + r.qty; }, 0), e.total - l);
      out.loan += l; out.resv += rv; out.avail += e.total - l - rv;
    });
    return out;
  }
  function donutSvg(parts, total, centerLabel) {
    var r = 80, c = 2 * Math.PI * r, gap = 5, off = 0, arcs = '';
    var live = parts.filter(function (p) { return p.n > 0; });
    live.forEach(function (p) {
      var len = p.n / total * c, draw = live.length > 1 ? Math.max(0.5, len - gap) : len;
      arcs += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="18" stroke-linecap="round" stroke-dasharray="' + draw.toFixed(2) + ' ' + (c - draw).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)"><title>' + esc(p.label) + ': ' + p.n + '</title></circle>';
      off += len;
    });
    return '<svg class="donut" viewBox="0 0 200 200" role="img" aria-label="' + esc(parts.map(function (p) { return p.n + ' ' + p.label; }).join(', ')) + '"><circle cx="100" cy="100" r="' + r + '" fill="none" stroke="var(--surface-2)" stroke-width="18"/>' + arcs +
      '<text x="100" y="102" text-anchor="middle" class="donut-n">' + total + '</text><text x="100" y="124" text-anchor="middle" class="donut-l">' + esc(centerLabel) + '</text></svg>';
  }
  function stockCard() {
    var b = stockBreakdown(), parts = [
      { label: 'Available', n: b.avail, color: 'var(--ok)' },
      { label: 'On loan', n: b.loan, color: 'var(--accent)' },
      { label: 'Reserved, awaiting pickup', n: b.resv, color: 'var(--warn)' },
      { label: 'Out of service', n: b.down, color: 'var(--bad)' }
    ];
    var pct = function (n) { return b.total ? Math.round(n / b.total * 100) : 0; };
    return '<div class="panel h-100"><div class="panel-h"><h2>' + icon('pie-chart') + ' Equipment status</h2><a href="#equipment" class="small">Open equipment</a></div>' +
      '<div class="donut-wrap">' + donutSvg(parts, b.total, 'UNITS') + '</div>' +
      '<div class="donut-legend">' + parts.map(function (p) {
        return '<div class="lg-row"><span class="dot" style="background:' + p.color + '"></span><span class="lg-t">' + esc(p.label) + '</span><b>' + p.n + '</b><span class="lg-p">(' + pct(p.n) + '%)</span></div>';
      }).join('') + '</div>' +
      '<div class="donut-foot">Item condition &middot; ' + b.good + ' good &middot; ' + b.fair + ' fair &middot; ' + b.bad + ' needs repair</div></div>';
  }
  function labUsageCard() {
    var rows = db.labs.map(function (l) {
      var tot = 0, used = 0;
      db.equipment.filter(function (e) { return e.lab === l.id; }).forEach(function (e) {
        var held = db.reservations.filter(function (r) { return r.itemId === e.id && holding(r); }).reduce(function (a, r) { return a + r.qty; }, 0);
        tot += e.total; used += Math.min(held, e.total);
      });
      var p = tot ? Math.round(used / tot * 100) : 0;
      return '<div class="lab-use"><div class="d-flex justify-content-between small"><span class="fw-semibold">' + esc(l.name) + '</span><span class="text-muted-2"><b class="text-body">' + used + '</b> of ' + tot + ' units out or reserved (' + p + '%)</span></div><span class="meter meter-lg ' + (p >= 70 ? 'low' : p >= 40 ? 'mid' : '') + '"><i style="width:' + Math.max(p, used ? 2 : 0) + '%"></i></span></div>';
    }).join('');
    return '<div class="panel"><div class="panel-h"><h2>' + icon('bar-chart-steps') + ' Laboratory utilization</h2><a href="#reports" class="small">Open reports</a></div><div class="panel-b d-grid gap-3">' + rows + '</div></div>';
  }
  function dashStaff(u) {
    var pend = db.reservations.filter(function (r) { return r.status === 'Pending approval'; });
    var appr = db.reservations.filter(function (r) { return r.status === 'Approved'; });
    var loans = db.reservations.filter(function (r) { return r.status === 'Released'; });
    var over = loans.filter(function (r) { return dispStatus(r) === 'Overdue'; });
    var low = db.equipment.filter(function (e) { return availNow(e) <= 1; }).slice(0, 5);
    function row(r, btn) {
      var e = E(r.itemId);
      return '<div class="list-row">' + eqThumb(e, 'md') + '<div class="grow"><div class="t">' + esc(e.name) + ' x' + r.qty + '</div><div class="s">' + esc(U(r.userId).name) + ' &middot; ' + fmtDT(r.start) + '</div></div>' + btn + '</div>';
    }
    return '<div class="page-head"><div><h1>' + greeting() + ', ' + esc(u.short) + '</h1><p>' + esc(u.unit) + ', ' + esc(L(u.lab).name) + '</p></div><a class="btn btn-primary" href="#verify">' + icon('qr-code-scan') + ' Verify a QR code</a></div>' +
      '<div class="strip"><div class="t-warn">' + icon('hourglass-split') + '<b>' + pend.length + '</b><span>Awaiting approval</span></div><div class="t-ok">' + icon('patch-check') + '<b>' + appr.length + '</b><span>Approved, not yet released</span></div><div class="t-accent">' + icon('box-seam') + '<b>' + loans.length + '</b><span>Currently borrowed</span></div><div class="t-bad ' + (over.length ? 'alert-n' : '') + '">' + icon('alarm') + '<b>' + over.length + '</b><span>Overdue returns</span></div></div>' +
      '<div class="row g-3"><div class="col-lg-6"><div class="panel h-100"><div class="panel-h"><h2>Requests awaiting approval</h2><a href="#requests" class="small">Open requests</a></div>' +
      (pend.length ? pend.slice(0, 5).map(function (r) { return row(r, '<a class="btn btn-sm btn-primary" href="#requests">Review</a>'); }).join('') : emptyState('check2-all', 'No requests are waiting.')) + '</div></div>' +
      '<div class="col-lg-6"><div class="panel h-100"><div class="panel-h"><h2>Overdue returns</h2><a href="#reports" class="small">Overdue report</a></div>' +
      (over.length ? over.map(function (r) { return row(r, '<span class="st st-bad">' + dueText(r) + '</span>'); }).join('') : emptyState('check2-circle', 'Nothing is overdue.')) + '</div></div>' +
      '<div class="col-lg-8"><div class="d-grid gap-3"><div class="panel"><div class="panel-h"><h2>Low availability right now</h2><a href="#equipment" class="small">Open equipment</a></div>' +
      (low.length ? low.map(function (e) { return '<div class="list-row">' + eqThumb(e, 'md') + '<div class="grow"><div class="t">' + esc(e.name) + '</div><div class="s">' + assetCode(e.id) + ' ' + esc(L(e.lab).name) + '</div></div><strong>' + availNow(e) + ' / ' + e.total + '</strong></div>'; }).join('') : emptyState('boxes', 'All equipment has units free.')) + '</div>' + labUsageCard() + '</div></div>' +
      '<div class="col-lg-4">' + stockCard() + '</div></div>';
  }

  /* ------------------------------------------------------------------ equipment catalog */
  function catsFor(lab) {
    var set = [];
    db.labs.forEach(function (l) { if (lab === 'all' || l.id === lab) l.cats.forEach(function (c) { if (set.indexOf(c) < 0) set.push(c); }); });
    return set;
  }
  function viewEquipment() {
    var u = me(), f = ui.eq, staff = u.role === 'staff';
    return '<div class="page-head"><div><h1>Equipment catalog</h1><p>Reusable equipment across the four laboratories, with what is free right now.</p></div>' +
      (staff ? '<div class="d-flex gap-2"><button class="btn btn-outline-secondary" data-action="cats">' + icon('tags') + ' Categories</button><button class="btn btn-primary" data-action="eq-add">' + icon('plus-lg') + ' Add equipment</button></div>' : '') + '</div>' +
      '<div class="panel"><div class="filters"><div class="grow position-relative"><label class="visually-hidden" for="eq-q">Search equipment</label><input type="search" class="form-control" id="eq-q" placeholder="Search name, code, or type, or location" value="' + esc(f.q) + '"></div>' +
      '<label class="visually-hidden" for="eq-lab">Laboratory</label><select class="form-select" id="eq-lab"><option value="all">All laboratories</option>' + db.labs.map(function (l) { return '<option value="' + l.id + '"' + (f.lab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select>' +
      '<label class="visually-hidden" for="eq-cat">Category</label><select class="form-select" id="eq-cat">' + catOptions() + '</select>' +
      '<label class="visually-hidden" for="eq-avail">Availability</label><select class="form-select" id="eq-avail"><option value="all">Any availability</option><option value="free"' + (f.avail === 'free' ? ' selected' : '') + '>Available now</option><option value="none"' + (f.avail === 'none' ? ' selected' : '') + '>None free now</option></select>' +
      '<label class="visually-hidden" for="eq-cond">Condition</label><select class="form-select" id="eq-cond"><option value="all">Any condition</option>' + CONDS.map(function (c) { return '<option' + (f.cond === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div id="eqRows"></div></div>';
  }
  function catOptions() {
    return '<option value="all">All categories</option>' + catsFor(ui.eq.lab).map(function (c) { return '<option' + (ui.eq.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
  }
  function renderEquipmentRows() {
    var u = me(), f = ui.eq, q = f.q.trim().toLowerCase();
    var list = db.equipment.filter(function (e) {
      if (f.lab !== 'all' && e.lab !== f.lab) return false;
      if (f.cat !== 'all' && e.cat !== f.cat) return false;
      if (f.cond !== 'all' && e.cond !== f.cond) return false;
      var a = availNow(e);
      if (f.avail === 'free' && a < 1) return false;
      if (f.avail === 'none' && a > 0) return false;
      return !q || [e.id, e.name, e.desc, e.loc, e.cat].join(' ').toLowerCase().indexOf(q) > -1;
    });
    var html = !list.length ? emptyState('search', 'No equipment matches these filters.') :
      '<div class="tbl-wrap"><table class="table tbl table-hover"><thead><tr><th>Code</th><th>Equipment</th><th class="d-none d-lg-table-cell">Laboratory</th><th>Free now</th><th class="d-none d-md-table-cell">Location</th><th>Condition</th><th></th></tr></thead><tbody>' +
      list.map(function (e) {
        var a = availNow(e);
        return '<tr><td>' + assetCode(e.id) + '</td><td>' + eqCell(e, (e.spec ? ' <span class="st st-warn" title="Specialized equipment">Specialized</span>' : '') + '<span class="sub">' + esc(e.desc) + '</span>') + '</td>' +
          '<td class="d-none d-lg-table-cell">' + esc(L(e.lab).name) + '<span class="sub">' + esc(e.cat) + '</span></td>' +
          '<td class="nowrap"><strong>' + a + '</strong> of ' + e.total + meter(a, e.total) + '</td><td class="d-none d-md-table-cell">' + esc(e.loc) + '</td><td>' + condBadge(e.cond) + '</td>' +
          '<td class="text-end nowrap">' + (u.role === 'staff' ? '<button class="btn btn-sm btn-outline-secondary" data-action="eq-edit" data-id="' + e.id + '">Edit</button>' :
            '<button class="btn btn-sm btn-primary" data-action="reserve-item" data-id="' + e.id + '">Reserve</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    $('#eqRows').innerHTML = '<div class="px-3 py-2 small text-muted-2" aria-live="polite">' + plural(list.length, 'item') + ' shown</div>' + html;
  }
  function eqForm(e) {
    var edit = !!e; e = e || { lab: me().lab || 'IT', cat: '', name: '', desc: '', total: 1, loc: '', cond: 'Good', spec: false };
    var body = '<div class="row g-3"><div class="col-sm-6"><label class="form-label" for="eq-f-lab">Laboratory</label><select class="form-select" id="eq-f-lab" name="lab" required>' +
      db.labs.map(function (l) { return '<option value="' + l.id + '"' + (e.lab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="col-sm-6"><label class="form-label" for="eq-f-cat">Category</label><select class="form-select" id="eq-f-cat" name="cat" required></select><div class="invalid-feedback">This laboratory has no categories. Create one first under Categories.</div></div>' +
      '<div class="col-12"><label class="form-label" for="eq-f-name">Item name</label><input class="form-control" id="eq-f-name" name="name" required maxlength="60" value="' + esc(e.name) + '"><div class="invalid-feedback">Enter the item name.</div></div>' +
      '<div class="col-12"><label class="form-label" for="eq-f-desc">Description</label><input class="form-control" id="eq-f-desc" name="desc" maxlength="90" value="' + esc(e.desc) + '"></div>' +
      '<div class="col-sm-4"><label class="form-label" for="eq-f-total">Quantity</label><input type="number" class="form-control" id="eq-f-total" name="total" min="1" max="500" required value="' + e.total + '"><div class="invalid-feedback">Enter 1 or more.</div></div>' +
      '<div class="col-sm-8"><label class="form-label" for="eq-f-loc">Storage location</label><input class="form-control" id="eq-f-loc" name="loc" required maxlength="60" value="' + esc(e.loc) + '"><div class="invalid-feedback">Enter where it is kept.</div></div>' +
      '<div class="col-sm-6"><label class="form-label" for="eq-f-cond">Condition</label><select class="form-select" id="eq-f-cond" name="cond">' + CONDS.map(function (c) { return '<option' + (e.cond === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="col-sm-6 d-flex align-items-end"><div class="form-check"><input class="form-check-input" type="checkbox" id="eq-f-spec" name="spec"' + (e.spec ? ' checked' : '') + '><label class="form-check-label" for="eq-f-spec">Specialized equipment (needs endorsement)</label></div></div></div>' +
      '<input type="hidden" name="id" value="' + (edit ? esc(e.id) : '') + '">';
    openModal(modalShell(edit ? 'Edit ' + esc(e.id) : 'Add equipment', body, CLOSE_BTN + '<button class="btn btn-primary" type="submit">' + (edit ? 'Save changes' : 'Add equipment') + '</button>', 'eqForm'));
    fillCats(e.cat);
  }
  function fillCats(selected) {
    var lab = L($('#eq-f-lab').value);
    $('#eq-f-cat').innerHTML = lab.cats.length ? lab.cats.map(function (c) { return '<option' + (c === selected ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') : '<option value="">No categories yet</option>';
  }
  function catsModal() {
    var body = '<div class="mb-3"><label class="form-label" for="cat-lab">Laboratory</label><select class="form-select" id="cat-lab">' + db.labs.map(function (l) { return '<option value="' + l.id + '">' + esc(l.name) + '</option>'; }).join('') + '</select></div>' +
      '<div id="catList" class="chips mb-3"></div><form id="catForm" data-form="catForm" class="d-flex gap-2" novalidate><label class="visually-hidden" for="cat-name">New category name</label><input class="form-control" id="cat-name" placeholder="New category name" maxlength="40" required><button class="btn btn-primary" type="submit">Add</button></form><div class="invalid-feedback d-block" id="catErr"></div>';
    openModal(modalShell('Laboratory categories', body, CLOSE_BTN));
    drawCats();
  }
  function drawCats() {
    var l = L($('#cat-lab').value);
    $('#catList').innerHTML = l.cats.map(function (c) { return '<span class="st st-mute">' + esc(c) + ' (' + db.equipment.filter(function (e) { return e.lab === l.id && e.cat === c; }).length + ')</span>'; }).join('');
  }

  /* ------------------------------------------------------------------ schedule / calendar */
  function canOpen(r) { var u = me(); return u.role === 'staff' || r.userId === u.id || U(r.userId).adviserId === u.id; }
  /* ------------------------------------------------------------------ schedule
     Pick a day in the week strip; see that day's bookings in plain words and how many units of each item are still free. */
  var STATUS_HELP = {
    'Pending endorsement': 'Waiting for the adviser to endorse it. It does not hold the equipment yet.',
    'Pending approval': 'Waiting for the lab to approve it. It does not hold the equipment yet.',
    'Approved': 'Approved. The equipment is set aside, waiting to be picked up.',
    'Released': 'On loan. The equipment has been handed over to the borrower.',
    'Overdue': 'Overdue. The equipment was not returned on time.',
    'Returned': 'Returned. Nothing more to do.'
  };
  function dayStart(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function calSelected(c) {
    var end = c.start.getTime() + 7 * DAY, today = dayStart(new Date());
    if (c.day && c.day >= c.start.getTime() && c.day < end) return new Date(c.day);
    return (today.getTime() >= c.start.getTime() && today.getTime() < end) ? today : new Date(c.start);
  }
  /* Most units in use at any one hour of the day (from now on, for today). */
  function peakUsed(id, s, e) {
    var m = 0, t = Math.max(s.getTime(), Math.floor(Date.now() / 36e5) * 36e5);
    for (; t < e.getTime(); t += 36e5) m = Math.max(m, usedIn(id, new Date(t), new Date(t + 36e5)));
    return m;
  }
  /* Earliest sensible borrow time on a day, or null when the lab's notice rule rules the day out. */
  function bookStart(lead, dayMs) {
    var d8 = new Date(dayMs + 8 * 36e5), minS = new Date(Math.ceil((Date.now() + lead * DAY) / 36e5) * 36e5), cand = d8 > minS ? d8 : minS;
    return (dayStart(cand).getTime() === dayMs && cand.getHours() < 17) ? cand : null;
  }
  function whenText(r, s, e) {
    var st = new Date(r.start), en = new Date(r.end), startsToday = st >= s, endsToday = en <= e;
    if (startsToday && endsToday) return fmtTime(st) + ' to ' + fmtTime(en);
    if (startsToday) return 'From ' + fmtTime(st) + ', keeps it until ' + fmtDT(en);
    if (endsToday) return 'Has it since ' + fmtDT(st) + ', due back ' + fmtTime(en);
    return 'All day. ' + fmtDT(st) + ' to ' + fmtDT(en);
  }
  function viewCalendar() {
    var c = ui.cal, u = me(), days = [], i, today = dayStart(new Date());
    for (i = 0; i < 7; i++) { var d = new Date(c.start); d.setDate(d.getDate() + i); days.push(d); }
    var sel = calSelected(c), ss = dayStart(sel), se = new Date(ss.getTime() + DAY);
    var list = db.reservations.filter(function (r) {
      return !/^(Rejected|Cancelled)$/.test(r.status) && (c.lab === 'all' || E(r.itemId).lab === c.lab) && (c.item === 'all' || r.itemId === c.item) && (!c.mine || u.role === 'staff' || r.userId === u.id);
    });
    function onDay(r, s, e) { return new Date(r.start) < e && new Date(r.end) > s; }

    var strip = days.map(function (d) {
      var s = dayStart(d), e = new Date(s.getTime() + DAY), evs = list.filter(function (r) { return onDay(r, s, e); }), seen = {}, dots = '';
      evs.forEach(function (r) { var k = STATUS_CLS[dispStatus(r)] || 'mute'; if (!seen[k]) { seen[k] = 1; dots += '<i class="dot dot-' + k + '"></i>'; } });
      var isSel = s.getTime() === ss.getTime(), isToday = s.getTime() === today.getTime();
      return '<button type="button" class="day-btn' + (isSel ? ' sel' : '') + (e.getTime() <= Date.now() ? ' past' : '') + '" data-action="cal-day" data-d="' + s.getTime() + '" aria-pressed="' + isSel + '">' +
        '<span class="wd">' + d.toLocaleDateString('en-US', { weekday: 'short' }) + (isToday ? ' (today)' : '') + '</span><span class="dn">' + d.getDate() + '</span><span class="mo">' + d.toLocaleDateString('en-US', { month: 'short' }) + '</span>' +
        '<span class="ct">' + (evs.length ? plural(evs.length, 'booking') : 'No bookings') + '</span><span class="dots">' + dots + '</span></button>';
    }).join('');

    var evs = list.filter(function (r) { return onDay(r, ss, se); }).sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
    var bookings = evs.length ? evs.map(function (r) {
      var it = E(r.itemId), st = dispStatus(r), open = canOpen(r), mine = r.userId === u.id;
      return '<div class="book">' + eqThumb(it, 'md') + '<div class="grow"><div class="d-flex flex-wrap align-items-center gap-2"><strong>' + esc(it.name) + ' x' + r.qty + '</strong>' + badge(st) + '</div>' +
        '<div class="when">' + whenText(r, ss, se) + '</div>' +
        '<div class="small text-muted-2">' + (open ? esc(U(r.userId).name) + (mine ? ' (you)' : '') : 'Another borrower') + ' &middot; ' + esc(L(it.lab).name) + '</div>' +
        '<div class="small text-muted-2 mt-1">' + esc(STATUS_HELP[st] || '') + '</div></div>' +
        (open ? '<button class="btn btn-sm btn-outline-secondary" data-action="view-res" data-id="' + r.id + '">Details</button>' : '') + '</div>';
    }).join('') : emptyState('calendar-check', 'Nothing is booked on this day' + (c.mine && u.role !== 'staff' ? ' by you' : '') + '.');

    var avail;
    if (se.getTime() <= Date.now()) avail = '<div class="px-4 pb-3 small text-muted-2">Availability is shown for today and coming days.</div>';
    else {
      var its = db.equipment.filter(function (x) { return (c.lab === 'all' || x.lab === c.lab) && (c.item === 'all' || x.id === c.item); }).map(function (x) {
        return { e: x, free: Math.max(0, x.total - peakUsed(x.id, ss, se)) };
      }).sort(function (a, b) { return (a.free / a.e.total) - (b.free / b.e.total); });
      avail = db.labs.map(function (l) {
        var mineIts = its.filter(function (o) { return o.e.lab === l.id; }); if (!mineIts.length) return '';
        return '<div class="avail-lab">' + esc(l.name) + '</div><div class="avail-grid">' + mineIts.map(function (o) {
          var x = o.e, k = o.free === 0 ? 'bad' : o.free < x.total ? 'warn' : 'ok', lead = l.rules.lead, act = '', hint = '';
          if (u.role !== 'staff' && o.free > 0) {
            if (bookStart(lead, ss.getTime())) act = '<button class="btn btn-sm btn-primary" data-action="reserve-day" data-id="' + x.id + '" data-d="' + ss.getTime() + '">Reserve</button>';
            else hint = '<div class="small text-muted-2">' + (lead > 0 ? 'Needs ' + plural(lead, 'day') + ' notice' : 'Too late to book today') + '</div>';
          }
          return '<div class="avail av-' + k + '">' + eqThumb(x, 'md') + '<div class="grow"><div class="fw-semibold">' + esc(x.name) + '</div>' +
            '<div class="bar"><i style="width:' + Math.round(o.free / x.total * 100) + '%"></i></div><div class="small"><b>' + (o.free === 0 ? 'Fully booked' : o.free === x.total ? 'All ' + x.total + ' free' : o.free + ' of ' + x.total + ' free') + '</b></div>' + hint + '</div>' + act + '</div>';
        }).join('') + '</div>';
      }).join('');
    }

    var items = db.equipment.filter(function (e) { return c.lab === 'all' || e.lab === c.lab; });
    var range = days[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' to ' + days[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    var selLabel = ss.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), selShort = ss.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    var legend = '<div class="legend"><b>What the dots mean:</b><span><i class="dot dot-warn"></i>Waiting for endorsement</span><span><i class="dot dot-info"></i>Waiting for approval</span><span><i class="dot dot-ok"></i>Approved, to be picked up</span><span><i class="dot dot-accent"></i>On loan</span><span><i class="dot dot-bad"></i>Overdue</span><span><i class="dot dot-mute"></i>Returned</span></div>';
    return '<div class="page-head"><div><h1>Schedule</h1><p>Pick a day to see what is booked and what is still free.</p></div>' + (u.role !== 'staff' ? '<a class="btn btn-primary" href="#reserve">' + icon('calendar-plus') + ' Reserve equipment</a>' : '') + '</div>' +
      '<div class="panel mb-3"><div class="filters"><div class="btn-group" role="group" aria-label="Week"><button class="btn btn-outline-secondary" data-action="cal-prev" aria-label="Previous week">' + icon('chevron-left') + '</button><button class="btn btn-outline-secondary" data-action="cal-today">This week</button><button class="btn btn-outline-secondary" data-action="cal-next" aria-label="Next week">' + icon('chevron-right') + '</button></div>' +
      '<strong class="align-self-center px-2" id="calRange">' + range + '</strong>' +
      '<select class="form-select ms-auto" id="cal-lab" aria-label="Laboratory"><option value="all">All laboratories</option>' + db.labs.map(function (l) { return '<option value="' + l.id + '"' + (c.lab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select>' +
      '<select class="form-select" id="cal-item" aria-label="Equipment"><option value="all">All equipment</option>' + items.map(function (e) { return '<option value="' + e.id + '"' + (c.item === e.id ? ' selected' : '') + '>' + esc(e.name) + '</option>'; }).join('') + '</select>' +
      (u.role !== 'staff' ? '<label class="form-check align-self-center mb-0"><input class="form-check-input" type="checkbox" id="cal-mine"' + (c.mine ? ' checked' : '') + '> <span class="form-check-label">Only my bookings</span></label>' : '') + '</div>' +
      '<div class="day-strip" role="group" aria-label="Days of the week">' + strip + '</div>' + legend + '</div>' +
      '<div class="panel mb-3"><div class="panel-h"><div><h2>Booked on ' + selLabel + '</h2><div class="small text-muted-2">' + (evs.length ? plural(evs.length, 'booking') + ' on this day' : 'No bookings on this day') + '</div></div></div>' + bookings +
      (u.role === 'staff' ? '' : '<div class="px-4 py-2 small text-muted-2 border-top">You can open details for your own bookings' + (u.role === 'faculty' ? ' and your advisees\'' : '') + '. Other bookings show the item and status only.</div>') + '</div>' +
      '<div class="panel"><div class="panel-h"><div><h2>Equipment availability on ' + selShort + '</h2><div class="small text-muted-2">Units that can still be borrowed, counted at the busiest hour of the day. Only approved and on-loan bookings hold equipment.</div></div></div>' + avail + '</div>';
  }

  /* ------------------------------------------------------------------ reservation form */
  function defaultStart(lead) { var d = new Date(Date.now() + (lead + 1) * DAY); d.setHours(8, 0, 0, 0); return d; }
  function viewReserve() {
    var u = me(), cur = E(ui.reserveItem) || E('ITL-001'); ui.reserveItem = cur.id;
    var lead = L(cur.lab).rules.lead, s = defaultStart(lead), e = new Date(s); e.setHours(17, 0, 0, 0);
    if (ui.reserveDay) { var pre = bookStart(lead, ui.reserveDay); if (pre) { s = pre; e = new Date(pre); e.setHours(17, 0, 0, 0); } ui.reserveDay = 0; }
    var opts = db.labs.map(function (l) {
      return '<optgroup label="' + esc(l.name) + '">' + db.equipment.filter(function (x) { return x.lab === l.id; }).map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === cur.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.id + ')</option>';
      }).join('') + '</optgroup>';
    }).join('');
    return '<div class="page-head"><div><h1>New reservation</h1><p>Choose equipment, a schedule, and the purpose. The checklist updates as you type.</p></div></div>' +
      '<div class="row g-3"><div class="col-lg-7"><form class="panel" id="reserveForm" data-form="reserve" novalidate><div class="panel-b"><div class="row g-3">' +
      '<div class="col-sm-8"><label class="form-label" for="rv-item">Equipment</label><select class="form-select" id="rv-item" name="itemId" required>' + opts + '</select></div>' +
      '<div class="col-sm-4"><label class="form-label" for="rv-qty">Quantity</label><input type="number" class="form-control" id="rv-qty" name="qty" min="1" value="1" required><div class="invalid-feedback">Enter 1 or more.</div></div>' +
      '<div class="col-sm-6"><label class="form-label" for="rv-start">Borrow date and time</label><input type="datetime-local" class="form-control" id="rv-start" name="start" value="' + toInput(s) + '" required></div>' +
      '<div class="col-sm-6"><label class="form-label" for="rv-end">Return date and time</label><input type="datetime-local" class="form-control" id="rv-end" name="end" value="' + toInput(e) + '" required></div>' +
      '<div class="col-12"><label class="form-label" for="rv-purpose">Purpose</label><textarea class="form-control" id="rv-purpose" name="purpose" rows="3" required minlength="5" maxlength="200" placeholder="Course, activity, or project that needs this equipment"></textarea><div class="invalid-feedback">Describe the purpose (at least 5 characters).</div></div>' +
      '</div></div><div class="panel-b d-flex flex-wrap gap-2 justify-content-between align-items-center" style="border-top:1px solid var(--line)"><span class="small text-muted-2" id="routeText"></span><button class="btn btn-primary" type="submit">' + icon('send') + ' Submit request</button></div></form></div>' +
      '<div class="col-lg-5"><div id="reserveCheck"></div></div></div>';
  }
  function readReserve() {
    var f = $('#reserveForm');
    return { itemId: f.itemId.value, qty: parseInt(f.qty.value, 10) || 0, start: f.start.value, end: f.end.value, purpose: f.purpose.value.trim() };
  }
  function routeFor(u, item) {
    var lab = L(item.lab);
    var endorse = u.role === 'student' && (lab.rules.endorse || item.spec) && u.adviserId;
    return endorse ? { endorse: true, text: 'Route: adviser endorsement, then lab approval, then QR code' } : { endorse: false, text: 'Route: lab approval, then QR code' };
  }
  function checkReserve(v) {
    var item = E(v.itemId), lab = L(item.lab), rules = lab.rules;
    var s = new Date(v.start), e = new Date(v.end), valid = !isNaN(s) && !isNaN(e), checks = [];
    function add(ok, okText, badText) { checks.push({ ok: ok, text: ok ? okText : badText }); }
    var gate = canReserve(me()); add(gate.ok, 'Your account is allowed to reserve equipment.', gate.text);
    add(v.qty >= 1 && v.qty <= item.total, 'Quantity of ' + v.qty + ' is within the ' + item.total + ' units on record.', v.qty < 1 ? 'Enter a quantity of 1 or more.' : 'Only ' + item.total + ' units of this item exist.');
    add(valid && e > s, 'Return time is after the borrow time.', 'Pick a return time after the borrow time.');
    add(valid && s - Date.now() >= rules.lead * DAY, 'Requested ' + plural(rules.lead, 'day') + ' or more ahead, as ' + lab.name + ' requires.', lab.name + ' needs requests at least ' + plural(rules.lead, 'day') + ' before pickup.');
    add(valid && e > s && (e - s) / DAY <= rules.max, 'Borrowing period is within the ' + plural(rules.max, 'day') + ' limit.', 'The longest allowed borrowing period is ' + plural(rules.max, 'day') + ' for this laboratory.');
    var ov = valid && e > s ? overlaps(item.id, s, e) : [];
    var avail = valid && e > s ? item.total - ov.reduce(function (a, r) { return a + r.qty; }, 0) : item.total;
    add(valid && e > s && v.qty <= avail && v.qty >= 1, avail + ' of ' + item.total + ' units are free for this period.', 'Only ' + Math.max(avail, 0) + ' of ' + item.total + ' units are free for this period. Reduce the quantity or choose another time.');
    return { checks: checks, avail: avail, ov: ov, ok: checks.every(function (c) { return c.ok; }), item: item, lab: lab };
  }
  function updateReserveCheck() {
    var box = $('#reserveCheck'); if (!box || !$('#reserveForm')) return;
    var v = readReserve(), r = checkReserve(v), u = me(), item = r.item, route = routeFor(u, item);
    $('#routeText').textContent = route.text;
    var rules = r.lab.rules;
    box.innerHTML = '<div class="panel mb-3"><div class="panel-h"><h2>' + esc(item.name) + '</h2>' + condBadge(item.cond) + '</div><div class="eq-hero">' + eqThumb(item, 'xl') + '<span>' + esc(item.desc) + '</span></div><div class="panel-b">' +
      '<dl class="kv"><dt>Code</dt><dd>' + assetCode(item.id) + '</dd><dt>Laboratory</dt><dd>' + esc(r.lab.name) + '</dd><dt>Kept at</dt><dd>' + esc(item.loc) + '</dd><dt>Free right now</dt><dd>' + availNow(item) + ' of ' + item.total + '</dd>' +
      '<dt>Lab rules</dt><dd>Request ' + plural(rules.lead, 'day') + ' ahead; borrow up to ' + plural(rules.max, 'day') + '</dd></dl>' +
      (item.spec ? '<div class="callout callout-warn mt-3">' + icon('exclamation-triangle') + '<div>Specialized equipment. Laboratory staff confirm operator training and give final authorization.</div></div>' : '') + '</div></div>' +
      '<div class="panel"><div class="panel-h"><h2>Request checklist</h2><span class="st st-' + (r.ok ? 'ok' : 'warn') + '">' + (r.ok ? 'Ready to submit' : 'Needs attention') + '</span></div><div class="panel-b">' +
      '<ul class="checks">' + r.checks.map(function (c) { return '<li class="' + (c.ok ? 'ok' : 'no') + '">' + icon(c.ok ? 'check-circle-fill' : 'x-circle-fill') + '<span>' + esc(c.text) + '</span></li>'; }).join('') + '</ul>' +
      (r.ov.length ? '<hr><div class="small-label mb-2">Overlapping reservations</div>' + r.ov.map(function (o) { return '<div class="small mb-1">' + assetCode(o.code) + ' x' + o.qty + ', ' + fmtDT(o.start) + ' to ' + fmtDT(o.end) + ' ' + badge(dispStatus(o)) + '</div>'; }).join('') : '') + '</div></div>';
  }
  function submitReservation() {
    var f = $('#reserveForm'); f.classList.add('was-validated');
    if (!f.checkValidity()) { toast('Complete the highlighted fields.', 'warn'); return; }
    var v = readReserve(), c = checkReserve(v);
    if (!c.ok) { toast('Fix the items marked in the checklist before submitting.', 'warn'); return; }
    var u = me(), route = routeFor(u, c.item), code = 'CLR-' + String(db.codeSeq++).padStart(4, '0');
    var r = { id: 'R' + (db.resSeq++), code: code, userId: u.id, itemId: c.item.id, qty: v.qty, start: new Date(v.start).toISOString(), end: new Date(v.end).toISOString(),
      purpose: v.purpose, status: route.endorse ? 'Pending endorsement' : 'Pending approval', createdAt: new Date().toISOString(), endorsedBy: '', endorsedAt: '', decidedBy: '', decidedAt: '', note: '', release: null, ret: null };
    db.reservations.unshift(r);
    log('Reservation request', code, c.item.name + ' x' + v.qty + ' requested by ' + u.name);
    if (route.endorse) notify(u.adviserId, 'info', u.name + ' asks for your endorsement: ' + c.item.name + ' x' + v.qty + '.', r.id);
    else notifyStaff(c.item.lab, 'New request awaiting approval: ' + c.item.name + ' x' + v.qty + ' (' + u.name + ').', r.id);
    toast('Request ' + code + ' submitted.');
    ui.resFilter = 'all'; go('my-reservations');
  }

  /* ------------------------------------------------------------------ my reservations */
  var FILTERS = [['all', 'All'], ['pending', 'Pending'], ['approved', 'Ready for pickup'], ['loan', 'On loan'], ['done', 'Returned'], ['closed', 'Rejected or cancelled']];
  function filterMatch(r, k) {
    var s = dispStatus(r);
    return k === 'all' || (k === 'pending' && /^Pending/.test(s)) || (k === 'approved' && s === 'Approved') || (k === 'loan' && (s === 'Released' || s === 'Overdue')) || (k === 'done' && s === 'Returned') || (k === 'closed' && (s === 'Rejected' || s === 'Cancelled'));
  }
  function viewMine() {
    var u = me();
    var mine = db.reservations.filter(function (r) { return r.userId === u.id; });
    var list = mine.filter(function (r) { return filterMatch(r, ui.resFilter); });
    return '<div class="page-head"><div><h1>My reservations</h1><p>Every request you have made, with its current status.</p></div><a class="btn btn-primary" href="#reserve">' + icon('calendar-plus') + ' New reservation</a></div>' +
      '<div class="panel"><div class="filters"><div class="chips" role="group" aria-label="Filter by status">' + FILTERS.map(function (f) {
        var n = mine.filter(function (r) { return filterMatch(r, f[0]); }).length;
        return '<button class="chip' + (ui.resFilter === f[0] ? ' on' : '') + '" data-action="res-filter" data-k="' + f[0] + '">' + f[1] + ' (' + n + ')</button>';
      }).join('') + '</div></div>' + resRows(list, { empty: 'No reservations in this view.' }) + '</div>';
  }
  function resDetail(id) {
    var r = R(id), u = me(); if (!r) return;
    var e = E(r.itemId), s = dispStatus(r), owner = r.userId === u.id;
    var steps = [{ k: 'Request submitted', at: r.createdAt, by: U(r.userId).name, done: true }];
    if (r.endorsedAt || r.status === 'Pending endorsement') steps.push({ k: 'Adviser endorsement', at: r.endorsedAt, by: r.endorsedBy && U(r.endorsedBy).name, done: !!r.endorsedAt });
    if (r.status === 'Rejected') steps.push({ k: 'Rejected', at: r.decidedAt, by: U(r.decidedBy).name, done: true, bad: true, note: r.note });
    else if (r.status === 'Cancelled') steps.push({ k: 'Cancelled', at: r.cancelledAt, by: U(r.userId).name, done: true, bad: true });
    else {
      steps.push({ k: 'Laboratory approval', at: r.decidedAt, by: r.decidedBy && U(r.decidedBy).name, done: !!r.decidedAt });
      steps.push({ k: 'Released to borrower', at: r.release && r.release.at, by: r.release && U(r.release.by).name, done: !!r.release, note: r.release && r.release.notes });
      steps.push({ k: 'Returned', at: r.ret && r.ret.at, by: r.ret && U(r.ret.by).name, done: !!r.ret, note: r.ret && ('Condition: ' + r.ret.cond + (r.ret.notes ? '. ' + r.ret.notes : '')) });
    }
    var stepHtml = '<ol class="steps">' + steps.map(function (st) {
      return '<li class="' + (st.bad ? 'bad' : st.done ? 'done' : 'todo') + '"><strong>' + esc(st.k) + '</strong><span class="when">' + (st.at ? fmtDT(st.at) + (st.by ? ' by ' + esc(st.by) : '') : 'Waiting') + '</span>' + (st.note ? '<span class="when">' + esc(st.note) + '</span>' : '') + '</li>';
    }).join('') + '</ol>';
    var qrBlock = (r.status === 'Approved' || r.status === 'Released') ? '<div class="tag-card">' + qrTag(r.code) + '<div class="code">' + esc(r.code) + '</div><div class="small text-muted-2 mt-1">Show this code at pickup and at return.</div></div>' : '';
    var body = '<div class="row g-4"><div class="col-md-7"><dl class="kv mb-3"><dt>Status</dt><dd>' + badge(s) + '</dd><dt>Code</dt><dd>' + assetCode(r.code) + '</dd><dt>Equipment</dt><dd><div class="eq-cell">' + eqThumb(e, 'lg') + '<div class="eq-txt">' + esc(e.name) + ' x' + r.qty + '<br><span class="text-muted-2">' + esc(L(e.lab).name) + ', ' + esc(e.loc) + '</span></div></div></dd>' +
      '<dt>Borrower</dt><dd>' + esc(U(r.userId).name) + '</dd><dt>Schedule</dt><dd>' + fmtDT(r.start) + ' to ' + fmtDT(r.end) + '</dd><dt>Purpose</dt><dd>' + esc(r.purpose) + '</dd>' + (r.note ? '<dt>Decision note</dt><dd>' + esc(r.note) + '</dd>' : '') + '</dl>' + stepHtml + '</div>' +
      '<div class="col-md-5">' + qrBlock + '</div></div>';
    var foot = CLOSE_BTN;
    if (owner && /^Pending|^Approved/.test(r.status)) foot = '<button class="btn btn-outline-danger me-auto" data-action="cancel-res" data-id="' + r.id + '">Cancel reservation</button>' + foot;
    if (u.role === 'staff' && (r.status === 'Approved' || r.status === 'Released')) foot += '<button class="btn btn-primary" data-action="verify-res" data-id="' + r.id + '">' + icon('qr-code-scan') + ' Open in QR verification</button>';
    openModal(modalShell('Reservation ' + esc(r.code), body, foot), 'modal-lg');
  }

  /* ------------------------------------------------------------------ requests (endorse / approve) */
  function viewRequests() {
    var u = me(), staff = u.role === 'staff';
    var base = db.reservations.filter(function (r) { return staff ? true : U(r.userId).adviserId === u.id && r.userId !== u.id; });
    if (staff && ui.reqLab !== 'all') base = base.filter(function (r) { return E(r.itemId).lab === ui.reqLab; });
    var need = staff ? 'Pending approval' : 'Pending endorsement';
    var list = ui.reqTab === 'open' ? base.filter(function (r) { return r.status === need; }) : base;
    var rows = !list.length ? emptyState('check2-all', ui.reqTab === 'open' ? 'Nothing is waiting for you.' : 'No requests to show.') :
      '<div class="tbl-wrap"><table class="table tbl"><thead><tr><th>Request</th><th>Equipment</th><th class="num">Qty</th><th>Schedule</th><th>Availability</th><th>Status</th><th></th></tr></thead><tbody>' + list.map(function (r) {
        var e = E(r.itemId), s = new Date(r.start), en = new Date(r.end);
        var free = e.total - usedIn(e.id, s, en, r.id), okq = free >= r.qty, open = r.status === need;
        var act = '';
        if (open) act = '<button class="btn btn-sm btn-primary" data-action="' + (staff ? 'approve' : 'endorse') + '" data-id="' + r.id + '"' + (staff && !okq ? ' disabled title="Not enough free units for this period"' : '') + '>' + (staff ? 'Approve' : 'Endorse') + '</button> <button class="btn btn-sm btn-outline-danger" data-action="reject" data-id="' + r.id + '">Reject</button> ';
        else if (staff && r.status === 'Pending endorsement') act = '<span class="small text-muted-2">Waiting for adviser</span> ';
        return '<tr><td>' + assetCode(r.code) + '<span class="sub">' + esc(U(r.userId).name) + '</span><span class="sub">' + esc(r.purpose.length > 46 ? r.purpose.slice(0, 46) + '...' : r.purpose) + '</span></td><td>' + eqCell(e, (e.spec ? ' <span class="st st-warn">Specialized</span>' : '') + '<span class="sub">' + esc(L(e.lab).name) + '</span>') + '</td><td class="num">' + r.qty + '</td>' +
          '<td class="nowrap">' + fmtDT(r.start) + '<span class="sub">to ' + fmtDT(r.end) + '</span></td><td class="nowrap">' + (holding(r) || r.status === 'Released' || /^(Rejected|Cancelled|Returned)$/.test(r.status) ? '<span class="text-muted-2">-</span>' : '<span class="st st-' + (okq ? 'ok' : 'bad') + '">' + Math.max(free, 0) + ' of ' + e.total + ' free</span>') + '</td><td>' + badge(dispStatus(r)) + '</td>' +
          '<td class="text-end nowrap">' + act + '<button class="btn btn-sm btn-outline-secondary" data-action="view-res" data-id="' + r.id + '">Details</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    return '<div class="page-head"><div><h1>' + (staff ? 'Reservation requests' : 'Student requests') + '</h1><p>' + (staff ? 'Approve or reject requests. Approved requests get a QR code.' : 'Endorse requests from your advisees before they go to the laboratory.') + '</p></div></div>' +
      '<div class="panel"><div class="filters"><div class="chips"><button class="chip' + (ui.reqTab === 'open' ? ' on' : '') + '" data-action="req-tab" data-k="open">Needs action (' + base.filter(function (r) { return r.status === need; }).length + ')</button><button class="chip' + (ui.reqTab === 'all' ? ' on' : '') + '" data-action="req-tab" data-k="all">All requests (' + base.length + ')</button></div>' +
      (staff ? '<select class="form-select ms-auto" id="req-lab" aria-label="Laboratory" style="max-width:260px"><option value="all">All laboratories</option>' + db.labs.map(function (l) { return '<option value="' + l.id + '"' + (ui.reqLab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select>' : '') + '</div>' + rows + '</div>';
  }
  function endorseRes(id) {
    var r = R(id), u = me(); r.status = 'Pending approval'; r.endorsedBy = u.id; r.endorsedAt = new Date().toISOString();
    var e = E(r.itemId);
    log('Reservation decision', r.code, 'Endorsed by ' + u.name + ' for laboratory approval');
    notify(r.userId, 'success', u.name + ' endorsed your request for ' + e.name + ' x' + r.qty + '. It now goes to the laboratory.', r.id);
    notifyStaff(e.lab, 'Endorsed request awaiting approval: ' + e.name + ' x' + r.qty + ' (' + U(r.userId).name + ').', r.id);
    toast('Request ' + r.code + ' endorsed.'); render();
  }
  function approveRes(id) {
    var r = R(id), u = me(), e = E(r.itemId);
    var free = e.total - usedIn(e.id, new Date(r.start), new Date(r.end), r.id);
    if (free < r.qty) { toast('Only ' + Math.max(free, 0) + ' units are free for that period. The request cannot be approved.', 'bad'); return; }
    r.status = 'Approved'; r.decidedBy = u.id; r.decidedAt = new Date().toISOString();
    log('Reservation decision', r.code, 'Approved: ' + e.name + ' x' + r.qty + ' for ' + U(r.userId).name);
    notify(r.userId, 'success', 'Your request for ' + e.name + ' x' + r.qty + ' was approved. Show the QR code at pickup.', r.id);
    toast('Approved. QR code ' + r.code + ' generated.'); render();
  }
  function rejectModal(id) {
    var r = R(id);
    openModal(modalShell('Reject ' + esc(r.code), '<p class="text-muted-2">The reason is shown to ' + esc(U(r.userId).name) + ' and recorded in the audit trail.</p><label class="form-label" for="rej-note">Reason</label><textarea class="form-control" id="rej-note" name="note" rows="3" required minlength="5" maxlength="200"></textarea><div class="invalid-feedback">Give a reason (at least 5 characters).</div><input type="hidden" name="id" value="' + r.id + '">',
      CLOSE_BTN + '<button class="btn btn-primary" type="submit">Reject request</button>', 'rejectForm'));
  }
  function cancelRes(id) {
    var r = R(id), e = E(r.itemId); r.status = 'Cancelled'; r.cancelledAt = new Date().toISOString();
    log('Reservation decision', r.code, 'Cancelled by ' + me().name);
    if (e) notifyStaff(e.lab, 'Reservation ' + r.code + ' was cancelled by the requester.', r.id);
    toast('Reservation ' + r.code + ' cancelled.'); closeModal(); render();
  }

  /* ------------------------------------------------------------------ QR verification, release & return */
  function viewVerify() {
    var v = ui.verify, r = v.rid ? R(v.rid) : null;
    var body = '';
    if (v.done) {
      var e = E(v.done.itemId);
      body = (v.done.penalty ? '<div class="callout callout-bad mb-3">' + icon('exclamation-octagon-fill') + '<div><strong>Violation recorded.</strong> ' + esc(v.done.penalty) + '</div></div>' : '') + '<div class="callout callout-ok mb-3">' + icon('check-circle-fill') + '<div><strong>' + esc(v.done.text) + '</strong><br>' + esc(e.name) + ' now shows ' + availNow(e) + ' of ' + e.total + ' units free.</div></div><button class="btn btn-primary" data-action="verify-reset">' + icon('qr-code-scan') + ' Verify another code</button>';
    } else if (v.msg) {
      body = '<div class="callout callout-bad">' + icon('x-octagon-fill') + '<div>' + esc(v.msg) + '</div></div>';
    } else if (r) {
      body = verifyResult(r);
    } else {
      body = '<div class="empty">' + icon('qr-code-scan') + 'Scan a reservation QR code, or type the code, to check it and record a release or return.</div>';
    }
    return '<div class="page-head"><div><h1>QR verification</h1><p>Check a reservation at pickup and at return, then record the transaction.</p></div></div>' +
      '<div class="row g-3"><div class="col-lg-4"><div class="panel"><div class="panel-h"><h2>Scan or enter code</h2></div><div class="panel-b">' +
      '<form id="verifyForm" data-form="verify" novalidate><label class="form-label" for="vf-code">Reservation code</label><input class="form-control mono mb-2" id="vf-code" name="code" placeholder="CLR-0101" autocomplete="off" value="' + esc(v.code) + '" required><div class="invalid-feedback">Enter a reservation code.</div>' +
      '<div class="d-grid gap-2 mt-3"><button class="btn btn-primary" type="submit">Verify code</button><button class="btn btn-outline-secondary" type="button" data-action="sim-scan">' + icon('camera') + ' Simulate camera scan</button></div></form>' +
      '<p class="small text-muted-2 mt-3 mb-0">Camera scanning is simulated in this prototype. The button picks the next approved or borrowed reservation.</p></div></div></div>' +
      '<div class="col-lg-8"><div class="panel"><div class="panel-h"><h2>Result</h2></div><div class="panel-b" id="verifyResult" aria-live="polite">' + body + '</div></div></div></div>';
  }
  function verifyResult(r) {
    var e = E(r.itemId), u = me(), s = dispStatus(r), b = U(r.userId);
    var head = '<div class="d-flex flex-wrap align-items-center gap-2 mb-3"><h3 class="h5 mb-0">' + esc(r.code) + '</h3>' + badge(s) + '</div>' +
      '<dl class="kv mb-3"><dt>Borrower</dt><dd>' + esc(b.name) + ', ' + esc(b.unit) + (b.sid ? ' (' + esc(b.sid) + ')' : '') + '</dd><dt>Equipment</dt><dd>' + esc(e.name) + ' x' + r.qty + ' ' + assetCode(e.id) + '</dd><dt>Schedule</dt><dd>' + fmtDT(r.start) + ' to ' + fmtDT(r.end) + '</dd><dt>Purpose</dt><dd>' + esc(r.purpose) + '</dd></dl>';
    if (r.status === 'Approved') {
      var early = new Date(r.start) - Date.now() > DAY;
      return head + '<div class="callout callout-ok mb-3">' + icon('check-circle-fill') + '<div><strong>Valid for release.</strong> This reservation is approved.</div></div>' +
        (early ? '<div class="callout callout-warn mb-3">' + icon('exclamation-triangle') + '<div>Pickup is scheduled for ' + fmtDT(r.start) + ', more than a day from now. Confirm before releasing early.</div></div>' : '') +
        '<form id="releaseForm" data-form="release" novalidate><div class="row g-3"><div class="col-sm-4"><label class="form-label" for="rel-qty">Quantity released</label><input type="number" class="form-control" id="rel-qty" name="qty" min="1" max="' + r.qty + '" value="' + r.qty + '" required><div class="invalid-feedback">Enter 1 to ' + r.qty + '.</div></div>' +
        '<div class="col-sm-4"><label class="form-label" for="rel-cond">Condition at release</label><select class="form-select" id="rel-cond" name="cond">' + CONDS.map(function (c) { return '<option' + (c === e.cond ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
        '<div class="col-sm-4"><label class="form-label" for="rel-when">Release date and time</label><input class="form-control" id="rel-when" value="' + esc(fmtDT(new Date())) + '" readonly></div>' +
        '<div class="col-12"><label class="form-label" for="rel-notes">Notes</label><input class="form-control" id="rel-notes" name="notes" maxlength="120" placeholder="Accessories included, existing marks, and so on"></div>' +
        '<div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" id="rel-check" name="check" required><label class="form-check-label" for="rel-check">I inspected the equipment and checked the borrower against this reservation.</label><div class="invalid-feedback">Confirm the inspection first.</div></div></div>' +
        '<div class="col-12 d-flex justify-content-between align-items-center flex-wrap gap-2"><span class="small text-muted-2">Processed by ' + esc(u.name) + '</span><button class="btn btn-primary" type="submit">Record release</button></div></div><input type="hidden" name="id" value="' + r.id + '"></form>';
    }
    if (r.status === 'Released') {
      return head + '<div class="callout ' + (s === 'Overdue' ? 'callout-warn' : 'callout-ok') + ' mb-3">' + icon(s === 'Overdue' ? 'exclamation-triangle' : 'check-circle-fill') + '<div><strong>Valid for return.</strong> Released ' + fmtDT(r.release.at) + ' by ' + esc(U(r.release.by).name) + '. ' + dueText(r) + '.</div></div>' +
        '<form id="returnForm" data-form="return" novalidate><div class="row g-3"><div class="col-sm-4"><label class="form-label" for="ret-qty">Quantity returned</label><input type="number" class="form-control" id="ret-qty" name="qty" min="0" max="' + r.release.qty + '" value="' + r.release.qty + '" required><div class="invalid-feedback">Enter 0 to ' + r.release.qty + '.</div></div>' +
        '<div class="col-sm-4"><label class="form-label" for="ret-cond">Condition on return</label><select class="form-select" id="ret-cond" name="cond">' + CONDS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
        '<div class="col-sm-4"><label class="form-label" for="ret-when">Return date and time</label><input class="form-control" id="ret-when" value="' + esc(fmtDT(new Date())) + '" readonly></div>' +
        '<div class="col-12"><label class="form-label" for="ret-notes">Damage or missing components</label><textarea class="form-control" id="ret-notes" name="notes" rows="2" maxlength="200" placeholder="Required when the condition is not Good or fewer units come back"></textarea><div class="invalid-feedback">Describe the damage or what is missing.</div></div>' +
        '<div class="col-12" id="retPenalty"></div>' +
        '<div class="col-12 d-flex justify-content-between align-items-center flex-wrap gap-2"><span class="small text-muted-2">Processed by ' + esc(u.name) + '</span><button class="btn btn-primary" type="submit">Record return</button></div></div><input type="hidden" name="id" value="' + r.id + '"></form>';
    }
    var why = { 'Pending endorsement': 'It still needs the adviser\'s endorsement.', 'Pending approval': 'It has not been approved yet.', 'Rejected': 'The request was rejected.', 'Cancelled': 'The request was cancelled.', 'Returned': 'The equipment was already returned on ' + (r.ret ? fmtDT(r.ret.at) : '') + '.' }[r.status] || '';
    return head + '<div class="callout callout-bad">' + icon('x-octagon-fill') + '<div><strong>Not valid for release or return.</strong> ' + esc(why) + '</div></div>';
  }
  function updateRetPenalty() {
    var f = $('#returnForm'), box = $('#retPenalty'); if (!f || !box) return;
    var r = R(f.elements.id.value), b = U(r.userId), qty = parseInt(f.qty.value, 10); if (isNaN(qty)) qty = r.release.qty;
    if (!isStudent(b)) { box.innerHTML = ''; return; }
    var found = assess(r, f.cond.value, qty, new Date());
    if (!found.length) { box.innerHTML = '<div class="small text-muted-2">' + icon('check-circle') + ' No violation: returned on time and in acceptable condition.</div>'; return; }
    var add = found.reduce(function (a, o) { return a + o.pts; }, 0), total = pointsOf(b.id) + add;
    var result = total >= POLICY.deactivateAt ? 'The account will be deactivated.' : total >= POLICY.suspendAt && standing(b).level !== 'susp' ? 'The account will be suspended for ' + plural(POLICY.suspendDays, 'day') + '.' : 'The student will get a warning.';
    box.innerHTML = '<div class="callout callout-warn">' + icon('exclamation-triangle') + '<div><strong>This return adds ' + plural(add, 'violation point') + ' (' + total + ' in total).</strong> ' + result + '<ul class="mb-0 mt-1 ps-3">' +
      found.map(function (o) { return '<li>' + esc(o.type) + ': +' + o.pts + '</li>'; }).join('') + '</ul></div></div>';
  }
  function lookup(code) {
    var v = ui.verify; v.code = code; v.done = null; v.msg = ''; v.rid = '';
    var r = byCode(code);
    if (!r) v.msg = 'No reservation matches "' + code.trim() + '". Check the code and try again.'; else v.rid = r.id;
    render();
  }
  function doRelease(f) {
    var r = R(f.elements.id.value), u = me(), e = E(r.itemId), qty = parseInt(f.qty.value, 10);
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    r.status = 'Released'; r.release = { at: new Date().toISOString(), by: u.id, qty: qty, cond: f.cond.value, notes: f.notes.value.trim() };
    log('Equipment release', r.code, e.name + ' x' + qty + ' released to ' + U(r.userId).name + ', condition ' + f.cond.value);
    notify(r.userId, 'info', e.name + ' x' + qty + ' released to you. Return it by ' + fmtDT(r.end) + '.', r.id);
    ui.verify.done = { itemId: e.id, text: 'Release recorded for ' + r.code + '.' }; toast('Release recorded.'); render();
  }
  function doReturn(f) {
    var r = R(f.elements.id.value), u = me(), e = E(r.itemId), qty = parseInt(f.qty.value, 10), cond = f.cond.value, notes = f.notes.value.trim();
    var short = r.release.qty - qty;
    f.notes.required = cond !== 'Good' || short > 0;
    if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
    r.status = 'Returned'; r.ret = { at: new Date().toISOString(), by: u.id, qty: qty, cond: cond, notes: notes };
    if (short > 0) e.total = Math.max(0, e.total - short);
    if (COND_RANK[cond] > COND_RANK[e.cond]) { var old = e.cond; e.cond = cond; log('Record change', e.id, 'Condition changed from ' + old + ' to ' + cond + ' after return of ' + r.code); }
    log('Equipment return', r.code, e.name + ' x' + qty + ' returned, condition ' + cond + (short > 0 ? ', ' + short + ' not returned' : ''));
    notify(r.userId, 'success', 'Return recorded for ' + e.name + ' x' + qty + '. Thank you.', r.id);
    var found = assess(r, cond, qty, new Date(r.ret.at)), penalty = '';
    if (found.length) {
      var b = U(r.userId); found.forEach(function (o) { recordViolation(b, r, o); });
      penalty = enforce(b, 0, found);
    }
    ui.verify.done = { itemId: e.id, text: 'Return recorded for ' + r.code + '.', penalty: penalty };
    toast(penalty ? 'Return recorded. Violation added.' : 'Return recorded.', penalty ? 'warn' : ''); render();
  }

  /* ------------------------------------------------------------------ transactions */
  function viewTransactions() {
    var u = me(), t = ui.trans, q = t.q.trim().toLowerCase();
    var list = db.reservations.filter(function (r) {
      if (!r.release) return false;
      if (u.role !== 'staff' && r.userId !== u.id) return false;
      var s = r.status === 'Returned' ? 'Returned' : dispStatus(r), e = E(r.itemId);
      if (t.status !== 'all' && s !== t.status) return false;
      if (t.lab !== 'all' && e.lab !== t.lab) return false;
      return !q || [r.code, e.name, U(r.userId).name].join(' ').toLowerCase().indexOf(q) > -1;
    }).sort(function (a, b) { return new Date(b.release.at) - new Date(a.release.at); });
    var rows = !list.length ? emptyState('arrow-left-right', 'No borrowing records match.') :
      '<div class="tbl-wrap"><table class="table tbl table-hover"><thead><tr><th>Code</th>' + (u.role === 'staff' ? '<th>Borrower</th>' : '') + '<th>Equipment</th><th class="num">Qty</th><th>Released</th><th>Due</th><th>Returned</th><th>Condition</th><th>Status</th></tr></thead><tbody>' + list.map(function (r) {
        var e = E(r.itemId), s = r.status === 'Returned' ? 'Returned' : dispStatus(r);
        return '<tr><td>' + assetCode(r.code) + '</td>' + (u.role === 'staff' ? '<td>' + esc(U(r.userId).name) + '</td>' : '') + '<td>' + eqCell(e, '<span class="sub">' + esc(L(e.lab).name) + '</span>') + '</td><td class="num">' + r.release.qty + '</td>' +
          '<td class="nowrap">' + fmtDT(r.release.at) + '<span class="sub">by ' + esc(U(r.release.by).short) + '</span></td><td class="nowrap">' + fmtDT(r.end) + '</td><td class="nowrap">' + (r.ret ? fmtDT(r.ret.at) + '<span class="sub">by ' + esc(U(r.ret.by).short) + '</span>' : '<span class="text-muted-2">Not yet</span>') + '</td>' +
          '<td>' + (r.ret ? condBadge(r.ret.cond) + (r.ret.notes ? '<span class="sub">' + esc(r.ret.notes) + '</span>' : '') : '<span class="text-muted-2">-</span>') + '</td><td>' + badge(s) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return '<div class="page-head"><div><h1>Transactions</h1><p>' + (u.role === 'staff' ? 'Every release and return recorded by laboratory staff.' : 'Your borrowing and return history.') + '</p></div></div>' +
      '<div class="panel"><div class="filters"><div class="grow"><label class="visually-hidden" for="tr-q">Search</label><input type="search" class="form-control" id="tr-q" placeholder="Search by code, equipment, or borrower" value="' + esc(t.q) + '"></div>' +
      '<select class="form-select" id="tr-status" aria-label="Status"><option value="all">Any status</option>' + ['Released', 'Overdue', 'Returned'].map(function (s) { return '<option' + (t.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<select class="form-select" id="tr-lab" aria-label="Laboratory"><option value="all">All laboratories</option>' + db.labs.map(function (l) { return '<option value="' + l.id + '"' + (t.lab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></div><div id="trRows">' + rows + '</div></div>';
  }

  /* ------------------------------------------------------------------ reports */
  var REPORTS = [['reservation', 'Reservations'], ['borrowing', 'Borrowing'], ['return', 'Returns'], ['overdue', 'Overdue'], ['condition', 'Condition'], ['inventory', 'Inventory']];
  function table(cols, rows, empty) {
    if (!rows.length) return emptyState('file-earmark-text', empty || 'No records for this report.');
    return '<div class="tbl-wrap"><table class="table tbl table-hover"><thead><tr>' + cols.map(function (c) { return '<th' + (c[0] === '#' ? ' class="num"' : '') + '>' + esc(c.slice(1)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (cols[i][0] === '#' ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function viewReports() {
    var lab = ui.reportLab, tab = ui.reportTab;
    var inLab = function (itemId) { return lab === 'all' || E(itemId).lab === lab; };
    var res = db.reservations.filter(function (r) { return inLab(r.itemId); }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt) || b.id.localeCompare(a.id); });
    var out, summary;
    if (tab === 'reservation') {
      out = table(['TCode', 'TBorrower', 'TEquipment', '#Qty', 'TSchedule', 'TStatus'], res.map(function (r) { return [assetCode(r.code), esc(U(r.userId).name), esc(E(r.itemId).name), r.qty, fmtDT(r.start) + ' to ' + fmtDT(r.end), badge(dispStatus(r))]; }));
      summary = plural(res.length, 'reservation') + ': ' + res.filter(function (r) { return /^Pending/.test(r.status); }).length + ' pending, ' + res.filter(function (r) { return r.status === 'Approved'; }).length + ' approved, ' + res.filter(function (r) { return r.status === 'Rejected'; }).length + ' rejected.';
    } else if (tab === 'borrowing') {
      var b = res.filter(function (r) { return r.release; });
      out = table(['TCode', 'TBorrower', 'TEquipment', '#Qty', 'TReleased', 'TReleased by', 'TStatus'], b.map(function (r) { return [assetCode(r.code), esc(U(r.userId).name), esc(E(r.itemId).name), r.release.qty, fmtDT(r.release.at), esc(U(r.release.by).name), badge(r.status === 'Returned' ? 'Returned' : dispStatus(r))]; }), 'No equipment has been released yet.');
      summary = plural(b.length, 'borrowing record') + '.';
    } else if (tab === 'return') {
      var rt = res.filter(function (r) { return r.ret; });
      out = table(['TCode', 'TBorrower', 'TEquipment', '#Returned', 'TReturned', 'TCondition', 'TNotes'], rt.map(function (r) { return [assetCode(r.code), esc(U(r.userId).name), esc(E(r.itemId).name), r.ret.qty + ' of ' + r.release.qty, fmtDT(r.ret.at), condBadge(r.ret.cond), esc(r.ret.notes || '-')]; }), 'No returns have been recorded yet.');
      summary = plural(rt.length, 'return') + ' recorded.';
    } else if (tab === 'overdue') {
      var od = res.filter(function (r) { return dispStatus(r) === 'Overdue'; });
      out = table(['TCode', 'TBorrower', 'TEquipment', '#Qty', 'TDue', '#Days late'], od.map(function (r) { return [assetCode(r.code), esc(U(r.userId).name), esc(E(r.itemId).name), r.release.qty, fmtDT(r.end), Math.max(1, Math.ceil((Date.now() - new Date(r.end)) / DAY))]; }), 'Nothing is overdue.');
      summary = plural(od.length, 'overdue loan') + '.';
    } else if (tab === 'condition') {
      var eqs = db.equipment.filter(function (e) { return (lab === 'all' || e.lab === lab) && e.cond !== 'Good'; });
      out = table(['TCode', 'TEquipment', 'TLaboratory', 'TCondition', 'TLatest note'], eqs.map(function (e) {
        var last = db.reservations.filter(function (r) { return r.itemId === e.id && r.ret && r.ret.notes; }).sort(function (a, b) { return new Date(b.ret.at) - new Date(a.ret.at); })[0];
        return [assetCode(e.id), esc(e.name), esc(L(e.lab).name), condBadge(e.cond), esc(last ? last.ret.notes : '-')];
      }), 'All equipment is in good condition.');
      summary = plural(eqs.length, 'item') + ' not in Good condition.';
    } else {
      var inv = db.equipment.filter(function (e) { return lab === 'all' || e.lab === lab; });
      out = table(['TCode', 'TEquipment', 'TLaboratory', '#Total', '#Free now', '#On loan', 'TCondition'], inv.map(function (e) { return [assetCode(e.id), esc(e.name), esc(L(e.lab).name), e.total, availNow(e), loanedQty(e), condBadge(e.cond)]; }));
      summary = plural(inv.length, 'item') + ', ' + inv.reduce(function (a, e) { return a + e.total; }, 0) + ' units in total.';
    }
    return '<div class="page-head"><div><h1>Reports</h1><p>Reservation, borrowing, return, overdue, condition, and inventory reports.</p></div></div>' +
      '<div class="panel"><div class="filters"><div class="chips" role="tablist">' + REPORTS.map(function (r) { return '<button class="chip' + (tab === r[0] ? ' on' : '') + '" data-action="report-tab" data-k="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<select class="form-select ms-auto" id="rep-lab" aria-label="Laboratory" style="max-width:260px"><option value="all">All laboratories</option>' + db.labs.map(function (l) { return '<option value="' + l.id + '"' + (lab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="px-3 py-2 small text-muted-2">' + summary + '</div>' + out + '</div>';
  }

  /* ------------------------------------------------------------------ audit trail */
  function viewAudit() {
    var a = ui.audit, q = a.q.trim().toLowerCase();
    var types = []; db.audit.forEach(function (x) { if (types.indexOf(x.action) < 0) types.push(x.action); });
    var list = db.audit.filter(function (x) { return (a.type === 'all' || x.action === a.type) && (!q || [x.target, x.detail, U(x.userId).name].join(' ').toLowerCase().indexOf(q) > -1); });
    var rows = !list.length ? emptyState('shield', 'No audit entries match.') :
      '<div class="tbl-wrap"><table class="table tbl"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Record</th><th>Details</th></tr></thead><tbody>' + list.map(function (x) {
        return '<tr><td class="nowrap">' + fmtDT(x.at) + '</td><td>' + esc(U(x.userId).name) + '<span class="sub">' + esc(ROLES[U(x.userId).role] || '') + '</span></td><td><span class="st st-mute">' + esc(x.action) + '</span></td><td>' + assetCode(x.target) + '</td><td>' + esc(x.detail) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return '<div class="page-head"><div><h1>Audit trail</h1><p>Reservation decisions, equipment release and return, and record changes, with the user and time.</p></div></div>' +
      '<div class="panel"><div class="filters"><div class="grow"><label class="visually-hidden" for="au-q">Search</label><input type="search" class="form-control" id="au-q" placeholder="Search by record, user, or detail" value="' + esc(a.q) + '"></div>' +
      '<select class="form-select" id="au-type" aria-label="Action type"><option value="all">All actions</option>' + types.map(function (t) { return '<option' + (a.type === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div><div id="auRows">' + rows + '</div></div>';
  }

  /* ------------------------------------------------------------------ accounts */
  function viewAccounts() {
    var me_ = me();
    var rows = '<div class="tbl-wrap"><table class="table tbl table-hover"><thead><tr><th>Name</th><th>Role</th><th>Program or unit</th><th>Status</th><th></th></tr></thead><tbody>' + db.users.map(function (u) {
      return '<tr><td>' + esc(u.name) + '<span class="sub mono">' + esc(u.username) + '</span></td><td>' + esc(ROLES[u.role]) + '</td><td>' + esc(u.unit) + (u.lab ? '<span class="sub">' + esc(L(u.lab).name) + '</span>' : '') + (u.adviserId ? '<span class="sub">Adviser: ' + esc(U(u.adviserId).name) + '</span>' : '') + '</td>' +
        '<td>' + (u.active ? '<span class="st st-ok">Active</span>' : '<span class="st st-mute">Deactivated</span>') + (isStudent(u) && u.active && standing(u).level !== 'good' ? ' ' + standBadge(u) + '<span class="sub">' + plural(pointsOf(u.id), 'point') + '</span>' : '') + '</td><td class="text-end nowrap"><button class="btn btn-sm btn-outline-secondary" data-action="acct-edit" data-id="' + u.id + '">Edit</button> ' +
        '<button class="btn btn-sm btn-outline-secondary" data-action="acct-toggle" data-id="' + u.id + '"' + (u.id === me_.id ? ' disabled title="You cannot deactivate your own account"' : '') + '>' + (u.active ? 'Deactivate' : 'Activate') + '</button></td></tr>';
    }).join('') + '</tbody></table></div>';
    return '<div class="page-head"><div><h1>Accounts</h1><p>Create, update, deactivate, and assign roles to user accounts.</p></div><button class="btn btn-primary" data-action="acct-add">' + icon('person-plus') + ' Add account</button></div><div class="panel">' + rows + '</div>';
  }
  function acctForm(id) {
    var u = id ? U(id) : { id: '', name: '', username: '', role: 'student', unit: '', lab: 'IT', adviserId: '' };
    var faculty = db.users.filter(function (x) { return x.role === 'faculty'; });
    var body = '<div class="row g-3"><div class="col-12"><label class="form-label" for="ac-name">Full name</label><input class="form-control" id="ac-name" name="name" required maxlength="60" value="' + esc(u.name) + '"><div class="invalid-feedback">Enter the full name.</div></div>' +
      '<div class="col-sm-6"><label class="form-label" for="ac-user">Username</label><input class="form-control mono" id="ac-user" name="username" required pattern="[a-z0-9._\\-]+" maxlength="30" value="' + esc(u.username) + '"><div class="invalid-feedback" id="ac-user-err">Use lowercase letters, numbers, dots, or hyphens.</div></div>' +
      '<div class="col-sm-6"><label class="form-label" for="ac-role">Role</label><select class="form-select" id="ac-role" name="role">' + Object.keys(ROLES).map(function (r) { return '<option value="' + r + '"' + (u.role === r ? ' selected' : '') + '>' + ROLES[r] + '</option>'; }).join('') + '</select></div>' +
      '<div class="col-12"><label class="form-label" for="ac-unit">Program, department, or position</label><input class="form-control" id="ac-unit" name="unit" required maxlength="60" value="' + esc(u.unit) + '"><div class="invalid-feedback">Enter a program or position.</div></div>' +
      '<div class="col-sm-6" id="ac-lab-wrap"><label class="form-label" for="ac-lab">Assigned laboratory</label><select class="form-select" id="ac-lab" name="lab">' + db.labs.map(function (l) { return '<option value="' + l.id + '"' + (u.lab === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="col-sm-6" id="ac-adv-wrap"><label class="form-label" for="ac-adv">Adviser</label><select class="form-select" id="ac-adv" name="adviserId">' + faculty.map(function (f) { return '<option value="' + f.id + '"' + (u.adviserId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('') + '</select></div></div><input type="hidden" name="id" value="' + u.id + '">';
    openModal(modalShell(id ? 'Edit account' : 'Add account', body, CLOSE_BTN + '<button class="btn btn-primary" type="submit">' + (id ? 'Save changes' : 'Create account') + '</button>', 'acctForm'));
    acctToggleFields();
  }
  function acctToggleFields() { var r = $('#ac-role').value; $('#ac-lab-wrap').hidden = r !== 'staff'; $('#ac-adv-wrap').hidden = r !== 'student'; }

  /* ------------------------------------------------------------------ lab rules */
  function labForm() {
    var body = '<div class="row g-3"><div class="col-sm-8"><label class="form-label" for="lb-name">Laboratory name</label><input class="form-control" id="lb-name" name="name" required minlength="3" maxlength="60"><div class="invalid-feedback">Enter the laboratory name.</div></div>' +
      '<div class="col-sm-4"><label class="form-label" for="lb-code">Code</label><input class="form-control mono text-uppercase" id="lb-code" name="code" required pattern="[A-Za-z]{2,4}" maxlength="4" placeholder="CHL"><div class="invalid-feedback" id="lb-code-err">Use 2 to 4 letters.</div></div>' +
      '<div class="col-sm-6"><label class="form-label" for="lb-lead">Lead time (days)</label><input type="number" class="form-control" id="lb-lead" name="lead" min="0" max="14" value="1" required></div>' +
      '<div class="col-sm-6"><label class="form-label" for="lb-max">Maximum borrowing (days)</label><input type="number" class="form-control" id="lb-max" name="max" min="1" max="30" value="3" required></div>' +
      '<div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="lb-end" name="endorse"><label class="form-check-label" for="lb-end">Students need adviser endorsement for every request</label></div></div></div>';
    openModal(modalShell('Add laboratory', body, CLOSE_BTN + '<button class="btn btn-primary" type="submit">Add laboratory</button>', 'labForm'));
  }
  function viewRules() {
    return '<div class="page-head"><div><h1>Lab rules</h1><p>Reservation rules follow each laboratory\'s own policies. The reservation form applies them as you type.</p></div><button class="btn btn-primary" data-action="lab-add">' + icon('plus-lg') + ' Add laboratory</button></div><div class="row g-3">' + db.labs.map(function (l) {
      var spec = db.equipment.filter(function (e) { return e.lab === l.id && e.spec; }).length;
      return '<div class="col-lg-6"><form class="panel h-100" data-form="rules" novalidate><div class="panel-h"><h2>' + esc(l.name) + '</h2>' + assetCode(l.code) + '</div><div class="panel-b"><div class="row g-3">' +
        '<div class="col-sm-6"><label class="form-label" for="rl-lead-' + l.id + '">Reservation lead time (days)</label><input type="number" class="form-control" id="rl-lead-' + l.id + '" name="lead" min="0" max="14" required value="' + l.rules.lead + '"><div class="invalid-feedback">Enter 0 to 14.</div></div>' +
        '<div class="col-sm-6"><label class="form-label" for="rl-max-' + l.id + '">Maximum borrowing (days)</label><input type="number" class="form-control" id="rl-max-' + l.id + '" name="max" min="1" max="30" required value="' + l.rules.max + '"><div class="invalid-feedback">Enter 1 to 30.</div></div>' +
        '<div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="rl-end-' + l.id + '" name="endorse"' + (l.rules.endorse ? ' checked' : '') + '><label class="form-check-label" for="rl-end-' + l.id + '">Students need adviser endorsement for every request</label></div>' +
        '<div class="form-text">' + spec + ' specialized ' + (spec === 1 ? 'item' : 'items') + ' in this laboratory always need endorsement for students.</div></div></div><input type="hidden" name="lab" value="' + l.id + '"></div>' +
        '<div class="panel-b text-end" style="border-top:1px solid var(--line)"><button class="btn btn-primary" type="submit">Save rules</button></div></form></div>';
    }).join('') + '</div>';
  }

  /* ------------------------------------------------------------------ notifications */
  /* ------------------------------------------------------------------ violations */
  function policyPanel() {
    var P = POLICY.pts;
    return '<div class="row g-3"><div class="col-lg-6"><div class="panel h-100"><div class="panel-h"><h2>What earns points</h2></div><div class="tbl-wrap"><table class="table tbl"><tbody>' +
      [['Late return, up to ' + plural(POLICY.longLateDays, 'day') + ' late', P.late], ['Late return, more than ' + plural(POLICY.longLateDays, 'day') + ' late', P.lateLong], ['Returned needing repair', P.repair], ['Returned damaged', P.damaged], ['Units not returned', P.missing]]
        .map(function (x) { return '<tr><td>' + x[0] + '</td><td class="num"><strong>+' + x[1] + '</strong></td></tr>'; }).join('') +
      '</tbody></table></div><p class="small text-muted-2 px-3 pt-2">A ' + POLICY.graceMin + '-minute grace period applies. Ordinary wear (Good to Fair) is not a violation. Faculty accounts are not scored.</p></div></div>' +
      '<div class="col-lg-6"><div class="panel h-100"><div class="panel-h"><h2>What the points lead to</h2></div><div class="tbl-wrap"><table class="table tbl"><tbody>' +
      '<tr><td><span class="st st-warn">Warning</span></td><td>' + POLICY.warnAt + ' point or more</td><td class="small text-muted-2">Notified; reservations stay open.</td></tr>' +
      '<tr><td><span class="st st-bad">Suspended</span></td><td>' + POLICY.suspendAt + ' points or more</td><td class="small text-muted-2">No new reservations for ' + plural(POLICY.suspendDays, 'day') + '. The adviser is notified.</td></tr>' +
      '<tr><td><span class="st st-bad">Deactivated</span></td><td>' + POLICY.deactivateAt + ' points or more</td><td class="small text-muted-2">Cannot sign in until a laboratory administrator reviews the account.</td></tr>' +
      '</tbody></table></div><p class="small text-muted-2 px-3 pt-2">Anyone holding overdue equipment also cannot make a new reservation until it is returned.</p></div></div></div>';
  }
  function violRows(list, staff) {
    if (!list.length) return emptyState('shield-check', 'No violations recorded.');
    return '<div class="tbl-wrap"><table class="table tbl"><thead><tr><th>Date</th>' + (staff ? '<th>Student</th>' : '') + '<th>Violation</th><th>Details</th><th class="num">Points</th><th>Status</th>' + (staff ? '<th></th>' : '') + '</tr></thead><tbody>' +
      list.map(function (v) {
        return '<tr' + (v.waived ? ' class="text-muted-2"' : '') + '><td class="nowrap">' + fmtD(v.at) + '</td>' + (staff ? '<td>' + esc(U(v.userId).name) + '</td>' : '') + '<td>' + esc(v.type) + '</td><td>' + esc(v.detail) + (v.waived ? '<span class="sub">Waived by ' + esc(U(v.waivedBy).name) + ': ' + esc(v.waiveNote) + '</span>' : '') + '</td>' +
          '<td class="num">' + v.points + '</td><td>' + (v.waived ? '<span class="st st-mute">Waived</span>' : '<span class="st st-warn">Counted</span>') + '</td>' +
          (staff ? '<td class="text-end">' + (v.waived ? '' : '<button class="btn btn-sm btn-outline-secondary" data-action="waive" data-id="' + v.id + '">Waive</button>') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function viewViolations() {
    var u = me();
    if (u.role !== 'staff') {
      var mine = db.violations.filter(function (v) { return v.userId === u.id; });
      return '<div class="page-head"><div><h1>Violations</h1><p>Your record, and the rules about late returns and damaged equipment.</p></div></div>' + standingCard(u) +
        '<div class="panel mb-3"><div class="panel-h"><h2>Your violation record</h2></div>' + violRows(mine, false) + '</div>' + policyPanel();
    }
    var studs = db.users.filter(isStudent);
    var cnt = function (lv) { return studs.filter(function (x) { return standing(x).level === lv; }).length; };
    var rows = '<div class="tbl-wrap"><table class="table tbl"><thead><tr><th>Student</th><th class="num">Points</th><th>Standing</th><th></th></tr></thead><tbody>' + studs.map(function (x) {
      var s = standing(x);
      return '<tr><td>' + esc(x.name) + '<span class="sub">' + esc(x.unit) + '</span></td><td class="num">' + s.pts + ' / ' + POLICY.deactivateAt + '</td><td>' + standBadge(x) + (s.level === 'susp' ? '<span class="sub">until ' + fmtDT(s.until) + '</span>' : '') + '</td><td class="text-end nowrap">' +
        (s.level === 'susp' ? '<button class="btn btn-sm btn-outline-secondary" data-action="lift" data-id="' + x.id + '">Lift suspension</button>' : '') +
        (s.level === 'deact' ? '<button class="btn btn-sm btn-primary" data-action="acct-toggle" data-id="' + x.id + '">Reactivate</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    return '<div class="page-head"><div><h1>Violations</h1><p>Late returns and damaged equipment, the points they earn, and what each student can do now.</p></div></div>' +
      '<div class="strip"><div class="t-warn">' + icon('exclamation-triangle') + '<b>' + cnt('warn') + '</b><span>Students with a warning</span></div><div class="t-bad ' + (cnt('susp') ? 'alert-n' : '') + '">' + icon('slash-circle') + '<b>' + cnt('susp') + '</b><span>Suspended</span></div><div class="t-bad ' + (cnt('deact') ? 'alert-n' : '') + '">' + icon('x-octagon') + '<b>' + cnt('deact') + '</b><span>Deactivated</span></div><div class="t-ok">' + icon('shield-check') + '<b>' + cnt('good') + '</b><span>In good standing</span></div></div>' +
      '<div class="panel mb-3"><div class="panel-h"><h2>Student standing</h2></div>' + rows + '</div>' +
      '<div class="panel mb-3"><div class="panel-h"><h2>Violation log</h2></div>' + violRows(db.violations.slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); }), true) + '</div>' + policyPanel();
  }
  function waiveModal(id) {
    var v = db.violations.find(function (x) { return x.id === id; });
    openModal(modalShell('Waive violation', '<p class="text-muted-2">' + esc(U(v.userId).name) + ': ' + esc(v.type) + ' (+' + v.points + '). Waiving removes the points. The reason is recorded in the audit trail.</p><label class="form-label" for="wv-note">Reason</label><textarea class="form-control" id="wv-note" name="note" rows="3" required minlength="5" maxlength="200"></textarea><div class="invalid-feedback">Give a reason (at least 5 characters).</div><input type="hidden" name="id" value="' + v.id + '">',
      CLOSE_BTN + '<button class="btn btn-primary" type="submit">Waive violation</button>', 'waiveForm'));
  }
  function viewNotifications() {
    var u = me(), list = db.notes.filter(function (n) { return n.userId === u.id; }).sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    var ic = { info: 'info-circle', success: 'check-lg', warn: 'clock-history', danger: 'exclamation-triangle' };
    return '<div class="page-head"><div><h1>Notifications</h1><p>Reservation decisions, release and return updates, and due dates.</p></div>' + (list.some(function (n) { return !n.read; }) ? '<button class="btn btn-outline-secondary" data-action="read-all">Mark all as read</button>' : '') + '</div>' +
      '<div class="panel">' + (list.length ? list.map(function (n) {
        return '<button class="note-item' + (n.read ? '' : ' unread') + '" data-action="note" data-id="' + n.id + '"><span class="ico ico-' + n.type + '">' + icon(ic[n.type] || 'info-circle') + '</span><span class="grow"><span class="d-block">' + esc(n.text) + '</span><span class="small text-muted-2">' + fmtDT(n.at) + (n.read ? '' : ' &middot; New') + '</span></span></button>';
      }).join('') : emptyState('bell-slash', 'You have no notifications.')) + '</div>';
  }

  /* ------------------------------------------------------------------ events */
  var actions = {
    'menu': function () { document.body.classList.toggle('nav-open'); },
    'menu-close': function () { document.body.classList.remove('nav-open'); },
    'toggle-pass': function () { var i = $('#login-pass'); i.type = i.type === 'password' ? 'text' : 'password'; },
    'logout': function () { session = ''; document.body.classList.remove('nav-open'); $('#app').innerHTML = ''; ui.loginRole = 'student'; render(); },
    'switch': function (el) { session = el.dataset.id; ui.verify = { code: '', rid: '', msg: '', done: null }; ui.route = 'dashboard'; $('#app').innerHTML = ''; location.hash = 'dashboard'; render(); },
    'reset': function () { db = window.SAMPLE.build(new Date()); ui.verify = { code: '', rid: '', msg: '', done: null }; toast('Sample data restored.'); $('#app').innerHTML = ''; render(); },
    'view-res': function (el) { resDetail(el.dataset.id); },
    'reserve-item': function (el) { ui.reserveItem = el.dataset.id; go('reserve'); },
    'res-filter': function (el) { ui.resFilter = el.dataset.k; render(); },
    'cal-prev': function () { ui.cal.start.setDate(ui.cal.start.getDate() - 7); ui.cal.day = 0; render(); },
    'cal-next': function () { ui.cal.start.setDate(ui.cal.start.getDate() + 7); ui.cal.day = 0; render(); },
    'cal-today': function () { ui.cal.start = mondayOf(new Date()); ui.cal.day = 0; render(); },
    'cal-day': function (el) { ui.cal.day = +el.dataset.d; render(); },
    'reserve-day': function (el) { ui.reserveItem = el.dataset.id; ui.reserveDay = +el.dataset.d; go('reserve'); },
    'lab-add': function () { labForm(); },
    'req-tab': function (el) { ui.reqTab = el.dataset.k; render(); },
    'report-tab': function (el) { ui.reportTab = el.dataset.k; render(); },
    'endorse': function (el) { endorseRes(el.dataset.id); },
    'approve': function (el) { approveRes(el.dataset.id); },
    'reject': function (el) { rejectModal(el.dataset.id); },
    'cancel-res': function (el) { cancelRes(el.dataset.id); },
    'verify-res': function (el) { closeModal(); var r = R(el.dataset.id); ui.verify = { code: r.code, rid: r.id, msg: '', done: null }; go('verify'); },
    'verify-reset': function () { ui.verify = { code: '', rid: '', msg: '', done: null }; render(); },
    'sim-scan': function () {
      var pool = db.reservations.filter(function (r) { return r.status === 'Approved' || r.status === 'Released'; });
      if (!pool.length) { toast('No approved or borrowed reservations to scan.', 'warn'); return; }
      var r = pool[ui.scanIdx++ % pool.length]; lookup(r.code);
    },
    'eq-add': function () { eqForm(null); },
    'eq-edit': function (el) { eqForm(E(el.dataset.id)); },
    'cats': catsModal,
    'acct-add': function () { acctForm(''); },
    'acct-edit': function (el) { acctForm(el.dataset.id); },
    'acct-toggle': function (el) {
      var u = U(el.dataset.id); u.active = !u.active;
      log('Account change', u.username, (u.active ? 'Activated' : 'Deactivated') + ' account of ' + u.name); toast(u.name + (u.active ? ' is active again.' : ' was deactivated.')); render();
    },
    'waive': function (el) { waiveModal(el.dataset.id); },
    'lift': function (el) {
      var x = U(el.dataset.id); x.suspendedUntil = '';
      log('Account change', x.username, 'Suspension lifted for ' + x.name); notify(x.id, 'success', 'Your suspension was lifted. You can reserve equipment again.');
      toast('Suspension lifted for ' + x.name + '.'); render();
    },
    'read-all': function () { db.notes.forEach(function (n) { if (n.userId === session) n.read = true; }); render(); },
    'note': function (el) { var n = db.notes.find(function (x) { return x.id === el.dataset.id; }); n.read = true; render(); if (n.resId && R(n.resId)) resDetail(n.resId); }
  };

  var forms = {
    'login': function (f) {
      var msg = $('#loginMsg'); f.classList.add('was-validated');
      if (!f.checkValidity()) return;
      var u = U(f.user.value);
      if (!u.active) { msg.innerHTML = '<div class="callout callout-bad">' + icon('x-octagon-fill') + '<div>This account is deactivated. This can happen after repeated violations such as late returns or damaged equipment. Ask a laboratory administrator to review it.</div></div>'; return; }
      session = u.id; ui.route = (location.hash || '').slice(1); if (!NAV.some(function (n) { return n.id === ui.route; })) ui.route = 'dashboard'; render();
    },
    'reserve': submitReservation,
    'eqForm': function (f) {
      f.classList.add('was-validated'); if (!f.checkValidity()) return;
      var isNew = !f.elements.id.value, e = isNew ? null : E(f.elements.id.value), u = me();
      if (isNew) {
        var lab = L(f.lab.value), n = db.equipment.filter(function (x) { return x.lab === lab.id; }).length + 1, id;
        do { id = lab.code + '-' + String(n++).padStart(3, '0'); } while (E(id));
        e = { id: id }; db.equipment.push(e);
      }
      var before = e.cond;
      e.lab = f.lab.value; e.cat = f.cat.value; e.name = f.elements.name.value.trim(); e.desc = f.desc.value.trim(); e.total = parseInt(f.total.value, 10); e.loc = f.loc.value.trim(); e.cond = f.cond.value; e.spec = f.spec.checked;
      log('Record change', e.id, (isNew ? 'Added ' : 'Updated ') + e.name + (!isNew && before !== e.cond ? ', condition ' + before + ' to ' + e.cond : '') + ' by ' + u.name);
      toast(isNew ? e.name + ' added as ' + e.id + '.' : e.id + ' updated.'); closeModal(); render();
    },
    'catForm': function () {
      var l = L($('#cat-lab').value), name = $('#cat-name').value.trim(), err = $('#catErr');
      if (!name) { err.textContent = 'Enter a category name.'; return; }
      if (l.cats.some(function (c) { return c.toLowerCase() === name.toLowerCase(); })) { err.textContent = 'That category already exists in this laboratory.'; return; }
      l.cats.push(name); err.textContent = ''; $('#cat-name').value = ''; log('Record change', l.code, 'Created category "' + name + '"'); drawCats(); toast('Category added.');
    },
    'rejectForm': function (f) {
      f.classList.add('was-validated'); if (!f.checkValidity()) return;
      var r = R(f.elements.id.value), u = me(), e = E(r.itemId);
      r.status = 'Rejected'; r.decidedBy = u.id; r.decidedAt = new Date().toISOString(); r.note = f.note.value.trim();
      log('Reservation decision', r.code, 'Rejected: ' + r.note);
      notify(r.userId, 'danger', 'Your request for ' + e.name + ' x' + r.qty + ' was rejected. See the decision note.', r.id);
      toast('Request ' + r.code + ' rejected.'); closeModal(); render();
    },
    'waiveForm': function (f) {
      f.classList.add('was-validated'); if (!f.checkValidity()) return;
      var v = db.violations.find(function (x) { return x.id === f.elements.id.value; }), x = U(v.userId);
      v.waived = true; v.waivedBy = session; v.waivedAt = new Date().toISOString(); v.waiveNote = f.note.value.trim();
      var pts = pointsOf(x.id), lifted = false;
      if (pts < POLICY.suspendAt && x.suspendedUntil) { x.suspendedUntil = ''; lifted = true; }
      log('Violation', x.username, 'Waived ' + v.type + ' (-' + v.points + ') for ' + x.name + ': ' + v.waiveNote);
      notify(x.id, 'success', 'A ' + v.type.toLowerCase() + ' violation was waived. You now have ' + plural(pts, 'point') + '.' + (lifted ? ' Your suspension was lifted.' : ''));
      toast('Violation waived.'); closeModal(); render();
    },
    'verify': function (f) { f.classList.add('was-validated'); if (!f.checkValidity()) return; lookup(f.code.value); },
    'release': doRelease, 'return': doReturn,
    'acctForm': function (f) {
      var name = f.username.value.trim(), dup = db.users.some(function (u) { return u.username === name && u.id !== f.elements.id.value; });
      f.username.setCustomValidity(dup ? 'taken' : ''); $('#ac-user-err').textContent = dup ? 'That username is already used.' : 'Use lowercase letters, numbers, dots, or hyphens.';
      f.classList.add('was-validated'); if (!f.checkValidity()) return;
      var isNew = !f.elements.id.value, u = isNew ? { id: 'u' + (db.users.length + 1) + uid().slice(0, 2), active: true } : U(f.elements.id.value);
      if (!isNew && u.id === session && f.role.value !== 'staff') { toast('You cannot remove your own administrator access.', 'bad'); return; }
      var oldRole = u.role; u.name = f.elements.name.value.trim(); u.short = u.name.split(' ')[0]; u.username = name; u.role = f.role.value; u.unit = f.unit.value.trim();
      u.lab = u.role === 'staff' ? f.lab.value : ''; u.adviserId = u.role === 'student' ? f.adviserId.value : '';
      if (isNew) db.users.push(u);
      log('Account change', u.username, isNew ? 'Created ' + ROLES[u.role] + ' account for ' + u.name : 'Updated account of ' + u.name + (oldRole !== u.role ? ', role ' + ROLES[oldRole] + ' to ' + ROLES[u.role] : ''));
      toast(isNew ? 'Account created for ' + u.name + '.' : 'Account updated.'); closeModal(); render();
    },
    'labForm': function (f) {
      var code = f.elements.code.value.trim().toUpperCase(), dup = db.labs.some(function (l) { return l.code === code || l.id === code; });
      f.elements.code.setCustomValidity(dup ? 'taken' : ''); $('#lb-code-err').textContent = dup ? 'That code is already used.' : 'Use 2 to 4 letters.';
      f.classList.add('was-validated'); if (!f.checkValidity()) return;
      var l = { id: code, code: code, name: f.elements.name.value.trim(), cats: [], rules: { lead: parseInt(f.lead.value, 10), max: parseInt(f.max.value, 10), endorse: f.endorse.checked } };
      db.labs.push(l); log('Rule change', l.code, 'Added laboratory ' + l.name); closeModal(); render();
      toast(l.name + ' added. Create its categories under Equipment, then add equipment.');
    },
    'rules': function (f) {
      f.classList.add('was-validated'); if (!f.checkValidity()) return;
      var l = L(f.lab.value); l.rules = { lead: parseInt(f.lead.value, 10), max: parseInt(f.max.value, 10), endorse: f.endorse.checked };
      log('Rule change', l.code, 'Lead time ' + l.rules.lead + ' day(s), maximum ' + l.rules.max + ' day(s), endorsement ' + (l.rules.endorse ? 'required' : 'not required') + ' for ' + l.name);
      toast(l.name + ' rules saved.');
    }
  };

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-action]');
    if (a && actions[a.dataset.action]) { ev.preventDefault(); actions[a.dataset.action](a, ev); return; }
    if (ev.target.closest('.navl')) document.body.classList.remove('nav-open');
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target.closest('[data-form]');
    if (f && forms[f.dataset.form]) { ev.preventDefault(); forms[f.dataset.form](f); }
  });
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.closest('#reserveForm')) { updateReserveCheck(); return; }
    if (t.id === 'ret-qty') { updateRetPenalty(); return; }
    if (t.id === 'eq-q') { ui.eq.q = t.value; renderEquipmentRows(); }
    else if (t.id === 'tr-q') { ui.trans.q = t.value; keepFocus(t, viewTransactions); }
    else if (t.id === 'au-q') { ui.audit.q = t.value; keepFocus(t, viewAudit); }
  });
  function keepFocus(el, fn) {
    var pos = el.selectionStart, id = el.id; $('#main').innerHTML = fn(); updateBadges();
    var n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* search inputs */ } }
  }
  document.addEventListener('change', function (ev) {
    var t = ev.target, id = t.id;
    if (t.name === 'role' && t.closest('#loginForm')) { ui.loginRole = t.value; renderLogin(); return; }
    if (id === 'rv-item') { ui.reserveItem = t.value; var l = L(E(t.value).lab); $('#rv-start').value = toInput(defaultStart(l.rules.lead)); var e = new Date($('#rv-start').value); e.setHours(17, 0, 0, 0); $('#rv-end').value = toInput(e); updateReserveCheck(); }
    else if (t.closest('#reserveForm')) updateReserveCheck();
    else if (id === 'eq-lab') { ui.eq.lab = t.value; ui.eq.cat = 'all'; $('#eq-cat').innerHTML = catOptions(); renderEquipmentRows(); }
    else if (id === 'eq-cat') { ui.eq.cat = t.value; renderEquipmentRows(); }
    else if (id === 'eq-avail') { ui.eq.avail = t.value; renderEquipmentRows(); }
    else if (id === 'eq-cond') { ui.eq.cond = t.value; renderEquipmentRows(); }
    else if (id === 'ret-cond' || id === 'ret-qty') updateRetPenalty();
    else if (id === 'eq-f-lab') fillCats('');
    else if (id === 'cat-lab') drawCats();
    else if (id === 'ac-role') acctToggleFields();
    else if (id === 'cal-lab') { ui.cal.lab = t.value; ui.cal.item = 'all'; render(); }
    else if (id === 'cal-item') { ui.cal.item = t.value; render(); }
    else if (id === 'cal-mine') { ui.cal.mine = t.checked; render(); }
    else if (id === 'req-lab') { ui.reqLab = t.value; render(); }
    else if (id === 'tr-status') { ui.trans.status = t.value; render(); }
    else if (id === 'tr-lab') { ui.trans.lab = t.value; render(); }
    else if (id === 'rep-lab') { ui.reportLab = t.value; render(); }
    else if (id === 'au-type') { ui.audit.type = t.value; render(); }
  });
  window.addEventListener('hashchange', function () {
    var r = (location.hash || '').slice(1);
    if (session && NAV.some(function (n) { return n.id === r; })) { ui.route = r; render(); window.scrollTo(0, 0); }
  });

  /* Keep Bootstrap's own light/dark attribute in step with the page theme. */
  function syncTheme() {
    var root = document.documentElement, t = root.getAttribute('data-theme');
    var dark = t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
  }
  syncTheme();
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);

  /* Stable test hooks for the demo walkthrough (no effect on normal use). */
  window.__clr = { state: function () { return db; } };

  render();
})();
