/*
 * FCG OS core (v2, 17 Dec 2026): turns the raw sheet tabs the API returns into ONE person's screen.
 * Runs in the browser only. The API (Apps Script, or dev/local_api.py for local tests) has already
 * removed PINs and other people's money, so everything here is safe to show the logged-in person.
 *
 * tabs = {
 *   roster:   rows of tab 'FCG OS 名单'  (header + 13 people; money columns blank for others unless admin)
 *   projects: rows of tab 'ERP 项目'     (header + rows; only my ERP name unless admin)
 *   reports:  rows of tab 'Form responses 1' A:O, dates already 'YYYY-MM-DD'
 *   settings: rows of tab '设置' A:C (thresholds; optional)
 * }
 * Formulas follow the Claude "FCG scoreboard" artifact (17 Dec 2026) so both pages agree.
 */
var FCGCore = (function () {
  /* Fixed references chosen by Felix (same as the scoreboard) */
  var FCG = {
    agentTarget: 100000, senior: 60000, preLeader: 60000, leader: 120000, headTarget: 100, groupTarget: 10000000,
    liveGreen: 20, liveAmber: 12, turnUpGreen: 2, turnUpAmber: 1,
    nonProject: ['OTHER'],
    gdv: [[2500000, 'asia'], [5000000, 'gadget'], [7500000, 'car6'], [10000000, 'car12'],
      [12500000, 'eu_half'], [15000000, 'eu_full'], [17500000, 'pa3']],
    ladderStart: '2027-01-01',
    /* New-hire ramp (19 Dec 2026, DEFAULTS Felix has not confirmed): commission arrives months after the work, so cash is not
       expected for the first rampLag days after 入职日; after that the line runs at RM100K a year. Milestones = the first day
       (counted from 入职日) by which a new sales agent should have reported a first appointment / turn up / Booking / SPA. */
    rampLag: 90, rampWatch: 180, milestones: [['appt', 14], ['turnup', 30], ['booking', 60], ['spa', 90]]
  };
  var RANK_ORDER = { 'Agent': 0, 'Senior agent': 1, 'Pre leader': 2, 'Leader': 3, 'Prime leader': 4, 'Project manager': 5, 'Project director': 6, 'Telemarketer': -1 };
  var ALIAS = { 'Kelvin Wong': 'Kelvin', 'Andrei Foo': 'Andrei', 'Austin Foo': 'Andrei', 'Janise Koo': 'Janise', 'Rachel Law': 'Rachel' };

  function num(v) {
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'number') return v;
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(iso, n) { var d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); }
  function mondayOf(iso) { var d = parseISO(iso); var w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return isoOf(d); }
  function r1(n) { return Math.round(n * 10) / 10; }

  /* day of year / 365, like the scoreboard's ytd() */
  function ytd(todayISO) {
    var d = parseISO(todayISO), start = new Date(d.getFullYear(), 0, 1);
    return Math.min(1, Math.max(0.01, Math.round((d - start) / 864e5) / 365));
  }
  function ruleRank(life, year) {
    return year >= FCG.leader ? 'Leader' : year >= FCG.preLeader ? 'Pre leader' : life >= FCG.senior ? 'Senior agent' : 'Agent';
  }

  function table(rows) {
    if (!rows || !rows.length) return [];
    var head = rows[0].map(str), out = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i]; if (!r || !str(r[0])) continue;
      var o = {}; for (var j = 0; j < head.length; j++) o[head[j]] = r[j] === undefined ? '' : r[j];
      out.push(o);
    }
    return out;
  }

  /* 'Form responses 1' column order: A ts, B name, C date, D-J the 7 numbers, K 招募, L 广告花费, M 广告线索, N 卡点, O WaFCG */
  function reportsOf(rows) {
    return (rows || []).filter(function (r) { return r && str(r[1]) && str(r[2]); }).map(function (r) {
      var n = str(r[1]);
      return {
        ts: str(r[0]), name: ALIAS[n] || n, date: str(r[2]).slice(0, 10),
        contacts: num(r[3]), appts: num(r[4]), turnups: num(r[5]), bookIn: num(r[6]), bookClose: num(r[7]), spa: num(r[8]),
        live: num(r[9]), recruit: num(r[10]), adSpend: num(r[11]), adLeads: num(r[12]), block: str(r[13]) === '[OFF]' ? '' : str(r[13]), wafcg: str(r[14]) === '是',
        liveLeads: num(r[15]), off: str(r[13]) === '[OFF]'
      };
    });
  }
  /* the latest row per name+date wins (an edit replaces the old one) */
  function dedupe(reps) {
    var m = {}; reps.forEach(function (r) { m[r.name + '|' + r.date] = r; });
    return Object.keys(m).map(function (k) { return m[k]; });
  }
  function sum(arr, k) { var s = 0; arr.forEach(function (r) { s += num(r[k]); }); return s; }

  function thresholds(rows) {
    var t = { live: [FCG.liveGreen, FCG.liveAmber], turnup: [FCG.turnUpGreen, FCG.turnUpAmber] };
    (rows || []).forEach(function (r) {
      var k = str(r[0]);
      if (k.indexOf('到场数') === 0 && num(r[1])) t.turnup = [num(r[1]), num(r[2])];
      if (k.indexOf('LIVE') === 0 && num(r[1])) t.live = [num(r[1]), num(r[2])];
    });
    return t;
  }
  function light(v, gy) { return v >= gy[0] ? 'ok' : v >= gy[1] ? 'warn' : 'bad'; }

  /* ---- activity for one name: today, this week (Mon..today), 4 full weeks before, Mon..Sun strip ---- */
  function activity(reps, name, todayISO, th) {
    var mon = mondayOf(todayISO), sun = addDays(mon, 6), prev = addDays(mon, -28);
    var mine = reps.filter(function (r) { return r.name === name; });
    var wk = mine.filter(function (r) { return r.date >= mon && r.date <= todayISO; });
    var p4 = mine.filter(function (r) { return r.date >= prev && r.date < mon; });
    var td = mine.filter(function (r) { return r.date === todayISO; });
    var days = [];
    for (var i = 0; i < 7; i++) {
      var k = addDays(mon, i), dr = mine.filter(function (r) { return r.date === k; });
      days.push({ date: k, future: k > todayISO, isToday: k === todayISO, filled: dr.length > 0, off: dr.length > 0 && dr.every(function (r) { return r.off; }),
        booking: sum(dr, 'bookIn'), appt: sum(dr, 'appts'), turnup: sum(dr, 'turnups'), live: r1(sum(dr, 'live')), liveLeads: sum(dr, 'liveLeads') });
    }
    var live = r1(sum(wk, 'live'));
    var dow = Math.round((parseISO(todayISO) - parseISO(mon)) / 864e5) + 1;
    var filledDays = {}; wk.forEach(function (r) { filledDays[r.date] = 1; });
    var p4days = {}; p4.forEach(function (r) { p4days[r.date] = 1; });
    return {
      mon: mon, sun: sun, dow: dow,
      today: { filled: td.length > 0, off: td.length > 0 && td.every(function (r) { return r.off; }), booking: sum(td, 'bookIn'), appt: sum(td, 'appts'), turnup: sum(td, 'turnups'), live: r1(sum(td, 'live')),
        close: sum(td, 'bookClose'), spa: sum(td, 'spa'), contacts: sum(td, 'contacts'), leads: sum(td, 'adLeads'), liveLeads: sum(td, 'liveLeads') },
      week: { days: Object.keys(filledDays).length, offDays: days.filter(function (x) { return x.off; }).length, booking: sum(wk, 'bookIn'), appt: sum(wk, 'appts'), turnup: sum(wk, 'turnups'), live: live,
        close: sum(wk, 'bookClose'), spa: sum(wk, 'spa'), leads: sum(wk, 'adLeads'), liveLeads: sum(wk, 'liveLeads'), contacts: sum(wk, 'contacts'),
        liveLight: light(live, th.live), turnupLight: light(sum(wk, 'turnups'), th.turnup) },
      avg4: { days: r1(Object.keys(p4days).length / 4), booking: r1(sum(p4, 'bookIn') / 4), appt: r1(sum(p4, 'appts') / 4),
        turnup: r1(sum(p4, 'turnups') / 4), live: r1(sum(p4, 'live') / 4), leads: r1(sum(p4, 'adLeads') / 4), liveLeads: r1(sum(p4, 'liveLeads') / 4) },
      days: days, submitted: mine.length
    };
  }


  /* ---- new-hire ramp: pace line that starts rampLag days after 入职日, plus first-appt / turn up / Booking / SPA milestones ---- */
  function paceFor(join, todayISO) {
    if (!join) return FCG.agentTarget * ytd(todayISO);
    var jan1 = todayISO.slice(0, 4) + '-01-01', start = addDays(join, FCG.rampLag);
    if (start < jan1) start = jan1;
    return FCG.agentTarget * Math.min(1, Math.max(0, daysBetween(start, todayISO)) / 365);
  }
  var MS_FIELD = { appt: 'appts', turnup: 'turnups', booking: 'bookIn', spa: 'spa' };
  function rampOf(name, join, reps, todayISO, role) {
    if (!join) return null;
    var tenure = daysBetween(join, todayISO); if (tenure < 0) return null;
    var mine = reps.filter(function (r) { return r.name === name && r.date >= join && r.date <= todayISO; });
    var ms = role === 'tm' ? [] : FCG.milestones.map(function (m) {
      var first = mine.filter(function (r) { return r[MS_FIELD[m[0]]] > 0; }).reduce(function (a, r) { return !a || r.date < a ? r.date : a; }, '');
      var doneDay = first ? daysBetween(join, first) : null;
      return { key: m[0], day: m[1], done: !!first, doneDay: doneDay, late: !!first && doneDay > m[1], overdue: !first && tenure > m[1], left: first ? 0 : Math.max(0, m[1] - tenure) };
    });
    var over = ms.filter(function (m) { return m.overdue; })[0] || null;
    return { join: join, tenure: tenure, isNew: tenure < 365, lagDays: FCG.rampLag, lagLeft: Math.max(0, daysBetween(todayISO, addDays(join, FCG.rampLag))),
      pace: paceFor(join, todayISO), milestones: ms, miss: over ? over.key : null, missDay: over ? over.day : null,
      watch: tenure <= FCG.rampWatch, showMs: tenure <= FCG.rampWatch - 60 };
  }

  /* ---- Leader page (18 Dec 2026): everyone under this person in the 名单 「上线」 column, activity only, never money ---- */
  var NO_BLOCK = ['无', '没有', '-', '–', 'nil', 'none', 'no', 'nothing', 'n/a', 'na', 'ok', 'tiada'];
  function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 864e5); }
  function podOf(roster, name, reps, todayISO, th) {
    var kids = {}, byName = {};
    roster.forEach(function (r) {
      var n = str(r['名字']), up = str(r['上线']); byName[n] = r;
      if (up && up !== n) (kids[up] = kids[up] || []).push(n);
    });
    var order = [], seen = {};
    (function walk(n, tagOfN) {
      (kids[n] || []).forEach(function (k) {
        if (seen[k] || k === name) return; seen[k] = 1;
        var tag = n === name ? '' : (tagOfN || n);
        order.push({ name: k, via: tag }); walk(k, tag);
      });
    })(name, '');
    var members = order.map(function (o) {
      var r = byName[o.name], a = activity(reps, o.name, todayISO, th), role = str(r['角色']) === 'tm' ? 'tm' : 'sales';
      var mine = reps.filter(function (x) { return x.name === o.name && x.date <= todayISO; });
      var last = mine.reduce(function (m, x) { return x.date > m ? x.date : m; }, '');
      var silent = last ? daysBetween(last, todayISO) : null;
      var weekAgo = addDays(todayISO, -7), blk = null;
      mine.forEach(function (x) {
        var b = str(x.block);
        if (x.date >= weekAgo && b && NO_BLOCK.indexOf(b.toLowerCase()) < 0 && (!blk || x.date > blk.date)) blk = { text: b, date: x.date };
      });
      var rp = rampOf(o.name, joinISO(r['入职日']), reps, todayISO, role);
      var flags = {
        newMiss: !!(rp && rp.watch && rp.miss),
        quiet: silent === null || silent >= 2,
        /* off days (report marked [OFF]) do not count as working days, so a person off most of the week is not flagged */
        noAppt: a.dow - a.week.offDays >= 3 && a.week.appt === 0,
        lowTurnup: a.dow - a.week.offDays >= 4 && a.week.appt > 0 && a.week.turnupLight === 'bad',
        block: !!blk
      };
      var score = (flags.quiet ? 8 : 0) + (flags.noAppt ? 4 : 0) + (flags.newMiss ? 3 : 0) + (flags.lowTurnup ? 2 : 0) + (flags.block ? 1 : 0);
      return { name: o.name, via: o.via, role: role, rank: str(r['现职级']), today: a.today, week: a.week, avg4: a.avg4, days: a.days, dow: a.dow,
        last: last, silent: silent, flags: flags, block: blk, ramp: rp, score: score, red: flags.quiet || flags.noAppt || flags.lowTurnup || flags.block || flags.newMiss };
    }).sort(function (p, q) { return (q.score - p.score) || p.name.localeCompare(q.name, 'en', { sensitivity: 'base', numeric: true }); });
    var s = { n: members.length, filledToday: 0, red: 0, appt: 0, turnup: 0, booking: 0, liveLeads: 0 };
    members.forEach(function (m) {
      if (m.today.filled) s.filledToday++; if (m.red) s.red++;
      s.appt += m.week.appt; s.turnup += m.week.turnup; s.liveLeads += m.week.liveLeads; if (m.role !== 'tm') s.booking += m.week.booking;
    });
    return { members: members, sum: s };
  }

  /* ---- Company page (19 Dec 2026, Felix only): exceptions first, then pipeline, then people. Money is fine here because
     the API only gives money to admin. Join date (名单 col L 入职日) is optional; tenure items appear once it is filled. ---- */
  function joinISO(v) {
    var x = str(v); if (!x) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(x)) return x.slice(0, 10);
    var m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    var n = parseFloat(x); if (n > 20000) { var d = new Date(1899, 11, 30 + Math.floor(n)); return isoOf(d); }
    return '';
  }
  function companyOf(tabs, todayISO) {
    var roster = table(tabs.roster), th = thresholds(tabs.settings), reps = dedupe(reportsOf(tabs.reports));
    var pace = FCG.agentTarget * ytd(todayISO), mon = mondayOf(todayISO), monthKey = todayISO.slice(0, 7);
    var byName = {}, people = roster.map(function (r) {
      var join = joinISO(r['入职日']), o = {
        name: str(r['名字']), role: str(r['角色']) === 'tm' ? 'tm' : 'sales', rank: str(r['现职级']), upline: str(r['上线']), line: str(r['Line']) || '-',
        year: num(r['2026 佣金 RM']), life: num(r['累计佣金 RM']), join: join, tenure: join ? daysBetween(join, todayISO) : null
      };
      byName[o.name] = o; return o;
    });
    var sales = people.filter(function (p) { return p.role === 'sales'; });

    /* who needs a conversation, grouped by the person who should have it (their direct upline) */
    var tops = people.filter(function (p) { return !p.upline; }), redBy = {}, seen = {};
    tops.forEach(function (tp) {
      podOf(roster, tp.name, reps, todayISO, th).members.forEach(function (m) {
        if (seen[m.name] || !m.red) return; seen[m.name] = 1;
        var up = byName[m.name] ? byName[m.name].upline : tp.name;
        (redBy[up] = redBy[up] || []).push({ name: m.name, flags: m.flags, block: m.block });
      });
    });
    var redGroups = Object.keys(redBy).map(function (u) { return { upline: u, top: !byName[u] || !byName[u].upline, people: redBy[u] }; })
      .sort(function (a, b) { return b.people.length - a.people.length || a.upline.localeCompare(b.upline); });

    /* leaders: rank Pre leader or above, or anybody who already has people under them */
    var leaders = [], noPod = [];
    people.forEach(function (p) {
      if (p.role === 'tm') return;
      var members = podOf(roster, p.name, reps, todayISO, th).members, isLead = (RANK_ORDER[p.rank] || 0) >= RANK_ORDER['Pre leader'] || members.length > 0;
      if (!isLead) return;
      if (!members.length) { noPod.push(p.name); return; }
      var ms = members.filter(function (m) { return m.role !== 'tm'; });
      var comm = 0, at100 = 0; ms.forEach(function (m) { var y = byName[m.name].year; comm += y; if (y >= FCG.agentTarget) at100++; });
      leaders.push({ name: p.name, rank: p.rank, top: !p.upline, year: p.year, members: members.length, sales: ms.length,
        memberYear: comm, memberAt100k: at100, red: members.filter(function (m) { return m.red; }).length });
    });
    leaders.sort(function (a, b) { return (a.top ? 1 : 0) - (b.top ? 1 : 0) || b.members - a.members; });

    var drops = [], behind = [];
    sales.forEach(function (p) {
      /* Felix 19 Dec 2026: once at Pre leader or above (Pre leader, Leader, Prime leader, Project manager, Project director) nobody is demoted */
      var locked = (RANK_ORDER[p.rank] || 0) >= RANK_ORDER['Pre leader'], rule = ruleRank(p.life, p.year);
      if (!locked && (RANK_ORDER[rule] || 0) < (RANK_ORDER[p.rank] || 0)) drops.push({ name: p.name, from: p.rank, to: rule });
      var exp = paceFor(p.join, todayISO);
      if (exp > 0 && p.year < exp * 0.5) behind.push({ name: p.name, year: p.year, gap: exp - p.year, exp: exp, isNew: !!(p.tenure !== null && p.tenure < 365) });
    });
    behind.sort(function (a, b) { return a.year - b.year; });

    /* new hires (only when 入职日 is filled): overdue first-appt / turn up / Booking / SPA milestones */
    var hasJoin = people.some(function (p) { return p.join; }), newMiss = [], buckets = [0, 0, 0, 0];
    people.forEach(function (p) {
      if (p.tenure === null) return;
      buckets[p.tenure < 90 ? 0 : p.tenure < 180 ? 1 : p.tenure < 365 ? 2 : 3]++;
      var rp = rampOf(p.name, p.join, reps, todayISO, p.role);
      if (rp && rp.watch && rp.miss) newMiss.push({ name: p.name, days: p.tenure, miss: rp.miss, missDay: rp.missDay });
    });

    /* pipeline from ERP Project Personal Sales (project sales only, OTHER = rent / subsale is left out like the GDV) */
    var byProj = {}, ptot = { totalN: 0, convertN: 0, pendingN: 0, cancelN: 0, convertRM: 0, pendingRM: 0, cancelRM: 0, totalRM: 0 }, otherN = 0;
    table(tabs.projects).forEach(function (r) {
      var pr = str(r['项目']), o = { totalN: num(r['Total #']), convertN: num(r['Convert #']), pendingN: num(r['Pending #']), cancelN: num(r['Cancel #']),
        convertRM: num(r['Convert RM']), pendingRM: num(r['Pending RM']), cancelRM: num(r['Cancel RM']), totalRM: num(r['Total RM']) };
      if (FCG.nonProject.indexOf(pr.toUpperCase()) >= 0) { otherN += o.totalN; return; }
      var a = byProj[pr] = byProj[pr] || { project: pr, totalN: 0, convertN: 0, pendingN: 0, cancelN: 0, convertRM: 0, pendingRM: 0, cancelRM: 0, totalRM: 0 };
      for (var k in o) { a[k] += o[k]; ptot[k] += o[k]; }
    });
    var projects = Object.keys(byProj).map(function (k) {
      var a = byProj[k]; a.cancelRate = a.totalN ? a.cancelN / a.totalN : 0; return a;
    }).sort(function (a, b) { return b.pendingRM - a.pendingRM; });
    ptot.cancelRate = ptot.totalN ? ptot.cancelN / ptot.totalN : 0;

    /* people + activity health */
    var wk = reps.filter(function (r) { return r.date >= mon && r.date <= todayISO; }), mo = reps.filter(function (r) { return r.date.slice(0, 7) === monthKey && r.date <= todayISO; });
    var activeWeek = {}; wk.forEach(function (r) { activeWeek[r.name] = 1; });
    var spendMonth = sum(mo, 'adSpend'), leadsMonth = sum(mo, 'adLeads');
    var lines = {}; people.forEach(function (p) {
      var l = lines[p.line] = lines[p.line] || { line: p.line, heads: 0, year: 0, at100k: 0, active: 0 };
      l.heads++; if (p.role === 'sales') { l.year += p.year; if (p.year >= FCG.agentTarget) l.at100k++; } if (activeWeek[p.name]) l.active++;
    });
    return {
      today: todayISO, pace: pace, redGroups: redGroups, redTotal: Object.keys(seen).length, noPod: noPod, drops: drops, behind: behind.slice(0, 6), behindN: behind.length,
      newMiss: newMiss, hasJoin: hasJoin, buckets: buckets, leaders: leaders,
      pipeline: { total: ptot, projects: projects.slice(0, 6), otherN: otherN, has: projects.length > 0 },
      people: { heads: people.length, target: FCG.headTarget, sales: sales.length, tm: people.length - sales.length, activeWeek: Object.keys(activeWeek).length,
        filledToday: reps.filter(function (r) { return r.date === todayISO; }).length, recruitWeek: sum(wk, 'recruit'), recruitMonth: sum(mo, 'recruit'),
        spendMonth: spendMonth, leadsMonth: leadsMonth, cpl: leadsMonth ? spendMonth / leadsMonth : 0,
        lines: Object.keys(lines).map(function (k) { return lines[k]; }).sort(function (a, b) { return b.heads - a.heads; }) }
    };
  }

  /* birthdays falling in this Mon-Sun week. The API only fills col 生日 (MM-DD) for admin, so everyone else gets []. */
  function birthdaysWeek(roster, todayISO) {
    var dow = parseISO(todayISO).getDay(), mon = addDays(todayISO, -((dow + 6) % 7)), out = [];
    roster.forEach(function (r) {
      var b = str(r['生日']); if (!/^\d{2}-\d{2}$/.test(b)) return;
      for (var i = 0; i < 7; i++) { var day = addDays(mon, i); if (day.slice(5) === b) { out.push({ name: str(r['名字']), date: day, today: day === todayISO }); break; } }
    });
    return out.sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; });
  }

  /* notices Felix wrote in tab 公告 that are live today: [start, end, text, to]; newest start first */
  function noticesOf(rows, todayISO) {
    return (rows || []).filter(function (r) { var a = str(r[0]), b = str(r[1]) || a; return a && a <= todayISO && todayISO <= b; })
      .map(function (r) { return { from: str(r[0]), to: str(r[1]) || str(r[0]), text: str(r[2]), who: str(r[3]) }; })
      .sort(function (p, q) { return p.from < q.from ? 1 : p.from > q.from ? -1 : 0; });
  }

  function build(tabs, name, todayISO) {
    var roster = table(tabs.roster);
    var meRow = roster.filter(function (r) { return str(r['名字']) === name; })[0];
    if (!meRow) return { error: 'not_in_roster', name: name };
    var role = str(meRow['角色']) === 'tm' ? 'tm' : 'sales';
    var me = {
      name: name, role: role, rankNow: str(meRow['现职级']), upline: str(meRow['上线']), line: str(meRow['Line']),
      erp: str(meRow['ERP 名字']), isAdmin: str(meRow['管理员']) === '是', erpDate: str(meRow['ERP 读取日期']), join: joinISO(meRow['入职日'])
    };
    var th = thresholds(tabs.settings);
    var reps = dedupe(reportsOf(tabs.reports));
    var ramp = rampOf(name, me.join, reps, todayISO, role);
    var act = activity(reps, name, todayISO, th);
    var todayRep = reps.filter(function (r) { return r.name === name && r.date === todayISO; })[0] || null;
    var ystISO = addDays(todayISO, -1);
    var ystRep = reps.filter(function (r) { return r.name === name && r.date === ystISO; })[0] || null;
    var streak = 0, d = todayRep ? todayISO : ystISO;
    while (reps.some(function (r) { return r.name === name && r.date === d; })) { streak++; d = addDays(d, -1); }

    /* ---- money + rank (sales only) ---- */
    var money = null, rank = null, gdv = null, projects = [], doFirst = null, otherSales = null;
    if (role === 'sales') {
      var year = num(meRow['2026 佣金 RM']), life = num(meRow['累计佣金 RM']);
      var pace = paceFor(me.join, todayISO);
      money = { year: year, life: life, target: FCG.agentTarget, pace: pace, ahead: year >= pace, diff: Math.abs(year - pace),
        pct: Math.min(1, year / FCG.agentTarget), pacePct: Math.min(1, pace / FCG.agentTarget) };
      var rule = ruleRank(life, year);
      /* Prime leader comes from the team rule (5000%), not from personal commission, so the personal ladder cannot say it drops */
      var isPrime = (RANK_ORDER[me.rankNow] || 0) >= RANK_ORDER['Prime leader'];
      /* Felix 19 Dec 2026: Pre leader and above are never demoted (Pre leader, Leader, Prime leader, Project manager, Project director) */
      var locked = (RANK_ORDER[me.rankNow] || 0) >= RANK_ORDER['Pre leader'];
      var drops = !locked && (RANK_ORDER[rule] || 0) < (RANK_ORDER[me.rankNow] || 0);
      rank = {
        rule: rule, drops: drops, prime: isPrime, locked: locked, up: (RANK_ORDER[rule] || 0) > (RANK_ORDER[me.rankNow] || 0),
        bars: [
          { key: 'senior', value: life, max: FCG.senior, done: life >= FCG.senior },
          { key: 'pre', value: year, max: FCG.preLeader, done: year >= FCG.preLeader },
          { key: 'leader', value: year, max: FCG.leader, done: year >= FCG.leader }
        ],
        gap: year >= FCG.leader ? 0 : year >= FCG.preLeader ? FCG.leader - year : FCG.preLeader - year,
        gapTo: year >= FCG.leader ? '' : year >= FCG.preLeader ? 'Leader' : 'Pre leader'
      };
      /* 2026 Project Personal Sales rows for me */
      projects = table(tabs.projects).filter(function (p) { return str(p['ERP 名字']) === me.erp; }).map(function (p) {
        return { project: str(p['项目']), convertN: num(p['Convert #']), convertRM: num(p['Convert RM']),
          pendingN: num(p['Pending #']), pendingRM: num(p['Pending RM']), cancelN: num(p['Cancel #']), cancelRM: num(p['Cancel RM']),
          totalN: num(p['Total #']), totalRM: num(p['Total RM']) };
      }).sort(function (a, b) { return (b.totalN - a.totalN) || (b.convertN - a.convertN); });
      /* Felix 17 Dec 2026: the project incentive (GDV ladder) counts PROJECT sales only. ERP files rent, subsale and
         everything else under the project name OTHER, so it is taken out of the table, the totals and the GDV. */
      var others = projects.filter(function (p) { return FCG.nonProject.indexOf(p.project.toUpperCase()) >= 0; });
      projects = projects.filter(function (p) { return FCG.nonProject.indexOf(p.project.toUpperCase()) < 0; });
      if (others.length) otherSales = { convertN: sum(others, 'convertN'), convertRM: sum(others, 'convertRM'), pendingN: sum(others, 'pendingN'), pendingRM: sum(others, 'pendingRM'), totalN: sum(others, 'totalN') };
      var ptotal = { project: '', total: true, convertN: 0, convertRM: 0, pendingN: 0, pendingRM: 0, cancelN: 0, cancelRM: 0, totalN: 0, totalRM: 0 };
      projects.forEach(function (p) { for (var k in ptotal) if (k !== 'project' && k !== 'total') ptotal[k] += p[k]; });
      var signed = sum(projects, 'convertRM'), signedN = sum(projects, 'convertN'), pendN = sum(projects, 'pendingN');
      var next = null;
      gdv = { value: signed, cases: signedN, pendingCases: pendN, ladder: FCG.gdv.map(function (t) {
        var done = signed >= t[0]; var o = { rm: t[0], label: t[1], done: done, pct: Math.min(1, signed / t[0]), gap: Math.max(0, t[0] - signed) };
        if (!done && !next) { next = o; o.next = true; } return o; }) };
      gdv.next = next;
      var top = projects.slice().sort(function (a, b) { return b.pendingN - a.pendingN; })[0];
      doFirst = top && top.pendingN > 0 ? { kind: 'convert', project: top.project, pending: top.pendingN } : { kind: 'book' };
    }

    /* ---- team board: activity only, never money ---- */
    var board = roster.map(function (r) {
      var n = str(r['名字']), a = activity(reps, n, todayISO, th);
      return { name: n, role: str(r['角色']) === 'tm' ? 'tm' : 'sales', days: a.week.days, dow: a.dow, booking: a.week.booking,
        appt: a.week.appt, turnup: a.week.turnup, live: a.week.live, liveLeads: a.week.liveLeads, todayFilled: a.today.filled, liveLight: a.week.liveLight, turnupLight: a.week.turnupLight };
    }).sort(function (a, b) { return a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true }); });

    /* ---- FCG 2027 context: the target everyone works toward, group figures only ---- */
    var gr = tabs.group || {};
    var jan1 = parseISO(FCG.ladderStart), daysToStart = Math.round((jan1 - parseISO(todayISO)) / 864e5);
    /* ---- appointments on the team list (WhatsApp) + turn ups reported in Wrap Up ---- */
    var aList = (tabs.appts || []).filter(function (r) { return String(r[2]).split('|').indexOf(name) >= 0; });
    var yr = todayISO.slice(0, 4), allReps = reps.filter(function (r) { return r.name === name && r.date.slice(0, 4) === yr && r.date <= todayISO; });
    var firstRep = allReps.reduce(function (m, r) { return !m || r.date < m ? r.date : m; }, '');
    var totals = {
      apptWeek: aList.filter(function (r) { return r[0] >= act.mon && r[0] <= act.sun; }).length,
      apptYear: aList.filter(function (r) { return r[0].slice(0, 4) === yr; }).length,
      apptUpcoming: aList.filter(function (r) { return r[0] >= todayISO; }).length,
      apptLatest: aList.reduce(function (m, r) { return r[0] > m ? r[0] : m; }, ''),
      hasList: !!(tabs.appts && tabs.appts.length),
      turnupYear: allReps.reduce(function (s, r) { return s + r.turnups; }, 0),
      turnupSince: firstRep, reportDays: allReps.length
    };

    /* bookings by month from the ERP sales list (share-weighted).
       Felix 19 Dec 2026: Booking = every case booked in the month, Void included, so n / rm count in the BOOKING month.
       Signed counts in the month the case was CONVERTED (col H, from the case's own ERP log), whatever month it was booked.
       Pending = every case that is Pending now, any booking month (the stock, see months.pend). */
    var curKey = todayISO.slice(0, 7), py = +curKey.slice(0, 4), pm = +curKey.slice(5, 7) - 1;
    if (pm < 1) { pm = 12; py -= 1; }
    var prevKey = py + '-' + (pm < 10 ? '0' : '') + pm;
    function mAgg(key) {
      var o = { n: 0, rm: 0, signedN: 0, signedRM: 0, pendN: 0, pendRM: 0, cancN: 0, cancRM: 0 };
      (tabs.months || []).forEach(function (r) {
        if (str(r[0]) !== me.erp) return;
        var sh = num(r[3]), v = num(r[4]) * sh, st = str(r[5]);
        if (String(r[1]).slice(0, 7) === key) {
          o.n += sh; o.rm += v;
          if (st === 'cancel') { o.cancN += sh; o.cancRM += v; } else if (st !== 'signed') { o.pendN += sh; o.pendRM += v; }
        }
        if (st === 'signed' && String(r[7] || '').slice(0, 7) === key) { o.signedN += sh; o.signedRM += v; }
      });
      for (var k in o) o[k] = Math.round(o[k] * 100) / 100;
      return o;
    }
    function pendAll() {
      var o = { n: 0, rm: 0, cases: 0 };
      (tabs.months || []).forEach(function (r) {
        if (str(r[0]) !== me.erp || str(r[5]) !== 'pending') return;
        var sh = num(r[3]); o.n += sh; o.rm += num(r[4]) * sh; o.cases += 1;
      });
      o.n = Math.round(o.n * 100) / 100; o.rm = Math.round(o.rm * 100) / 100;
      return o;
    }
    var mRows = tabs.months || [];
    var months = me.erp ? {
      curKey: curKey, prevKey: prevKey, cur: mAgg(curKey), prev: mAgg(prevKey), pend: pendAll(), has: mRows.length > 0,
      lastCase: mRows.reduce(function (m, r) { return String(r[1]) > m ? String(r[1]) : m; }, ''), erpDate: mRows.length ? str(mRows[0][6]) : ''
    } : null;

    /* Felix 19 Dec 2026: direction for every agent = 2 cases a week, 1 on weekdays (Mon-Fri) + 1 on the weekend (Sat-Sun).
       Counted as Booking = cases booked on those days per ERP (Void included, a joint case counts as 1 case for each agent).
       Default Felix has not confirmed: Booking, not Converted. The numbers are only as fresh as the last ERP read (months.erpDate). */
    var wkMon = mondayOf(todayISO), wkDays = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return addDays(wkMon, i); });
    var weekCases = me.erp && role !== 'tm' ? (function () {
      var o = { monday: wkMon, wd: 0, we: 0, target: 1, wdOver: todayISO >= wkDays[5], weStarted: todayISO >= wkDays[5], weOver: todayISO > wkDays[6], erpDate: mRows.length ? str(mRows[0][6]) : '', has: mRows.length > 0 };
      mRows.forEach(function (r) {
        if (str(r[0]) !== me.erp || num(r[3]) <= 0) return;
        var i = wkDays.indexOf(String(r[1]).slice(0, 10));
        if (i < 0) return;
        if (i < 5) o.wd += 1; else o.we += 1;
      });
      return o;
    })() : null;

    var fcg = {
      headTarget: FCG.headTarget, groupTarget: FCG.groupTarget, agentTarget: FCG.agentTarget,
      heads: num(gr.heads), salesHeads: num(gr.salesHeads), comm2026: num(gr.comm2026), at100k: num(gr.at100k),
      groupPct: Math.min(1, num(gr.comm2026) / FCG.groupTarget), headsPct: Math.min(1, num(gr.heads) / FCG.headTarget),
      myShare: Math.round(FCG.agentTarget / FCG.groupTarget * 1000) / 10, daysToStart: daysToStart,
      year2027: todayISO >= FCG.ladderStart
    };

    /* Pre leader and above lead a pod; anyone who already has people under them in 名单 does too */
    var pod = podOf(roster, name, reps, todayISO, th);
    var isLeader = (RANK_ORDER[me.rankNow] || 0) >= RANK_ORDER['Pre leader'] || pod.members.length > 0;

    return {
      pod: pod, isLeader: isLeader, ramp: ramp, weekCases: weekCases, birthdays: birthdaysWeek(roster, todayISO), notices: noticesOf(tabs.notices, todayISO),
      me: me, fcg: fcg, totals: totals, months: months, today: todayISO, todayReport: todayRep, yesterdayReport: ystRep, streak: streak, act: act, thresholds: th,
      money: money, rank: rank, gdv: gdv, projects: projects, otherSales: otherSales, projectTotal: projects.length ? ptotal : null, doFirst: doFirst, board: board,
      rosterNames: roster.map(function (r) { return str(r['名字']); }).sort(function (p, q) { return p.localeCompare(q, 'en', { sensitivity: 'base', numeric: true }); }), ladderStart: FCG.ladderStart
    };
  }

  return { build: build, company: companyOf, isoOf: isoOf, addDays: addDays, FCG: FCG };
})();
if (typeof module !== 'undefined') module.exports = FCGCore;
