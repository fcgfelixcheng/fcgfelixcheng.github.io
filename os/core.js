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
    rampLag: 90, rampWatch: 180, milestones: [['appt', 14], ['turnup', 30], ['booking', 60], ['spa', 90]],
    /* Felix 19 Dec 2026 (Context Not Control): a red flag goes to the PERSON first. The Leader, 总览 and the company page only see it
       after it has stayed on for flagDelay days with nothing done. 「有卡点」 is the person asking for help, so it never waits. */
    flagDelay: 2,
    /* 2.20: turns "what I want to earn" into a weekly number. ESTIMATES: commission per Booking, and the funnel used
       until there are enough Wrap Up records (own first, then the team's). */
    perBooking: 2800, turnUpsPerBooking: 5, apptsPerTurnUp: 2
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

  /* 2.19: one line per turn up not in the viewing list, '买了｜reason' or '没买｜reason' (col S) */
  function parseWhy(v) {
    return str(v).split('\n').map(function (l) { var i = l.indexOf('｜'); return i < 0 ? null : { b: l.slice(0, i) === '买了', t: l.slice(i + 1) }; }).filter(Boolean);
  }
  /* every bought / not-bought reason of the last `days` days, newest first (总览) */
  function whyList(tabs, todayISO, days) {
    var from = addDays(todayISO, -(days || 14)), out = [];
    viewingsOf(tabs.viewings).forEach(function (v) {
      if (v.reason && (v.result === 'came' || v.result === 'booked') && v.date >= from) out.push({ date: v.date, name: v.by, proj: v.proj, bought: v.result === 'booked', text: v.reason });
    });
    dedupe(reportsOf(tabs.reports)).forEach(function (r) {
      if (r.date >= from) r.why.forEach(function (w) { out.push({ date: r.date, name: r.name, proj: '', bought: w.b, text: w.t }); });
    });
    return out.sort(function (a, b) { return b.date.localeCompare(a.date) || a.name.localeCompare(b.name); });
  }
  /* LAPS per person from the 日报: L New Lead, A appointments, P presentations (turn ups), S sales (Booking 成交). period = today | week | month | year */
  function laps(tabs, todayISO, period) {
    var from = period === 'today' ? todayISO : period === 'week' ? mondayOf(todayISO) : period === 'month' ? todayISO.slice(0, 8) + '01' : todayISO.slice(0, 4) + '-01-01';
    var by = {}, total = { l: 0, a: 0, p: 0, s: 0 }, rows = table(tabs.roster).map(function (r) { return (by[str(r['名字'])] = { name: str(r['名字']), l: 0, a: 0, p: 0, s: 0 }); }).filter(function (x) { return x.name; });
    dedupe(reportsOf(tabs.reports)).forEach(function (r) {
      var x = by[r.name]; if (!x || r.date < from || r.date > todayISO) return;
      x.l += r.contacts; x.a += r.appts; x.p += r.turnups; x.s += r.bookClose;
      total.l += r.contacts; total.a += r.appts; total.p += r.turnups; total.s += r.bookClose;
    });
    rows.sort(function (a, b) { return b.s - a.s || b.p - a.p || b.a - a.a || b.l - a.l || a.name.localeCompare(b.name); });
    return { from: from, rows: rows, total: total };
  }
  /* 'Form responses 1' column order: A ts, B name, C date, D-J the 7 numbers, K 招募, L 广告花费, M 广告线索, N 卡点, O WaFCG */
  function reportsOf(rows) {
    return (rows || []).filter(function (r) { return r && str(r[1]) && str(r[2]); }).map(function (r) {
      var n = str(r[1]);
      return {
        ts: str(r[0]), name: ALIAS[n] || n, date: str(r[2]).slice(0, 10),
        contacts: num(r[3]), appts: num(r[4]), turnups: num(r[5]), bookIn: num(r[6]), bookClose: num(r[7]), spa: num(r[8]),
        live: num(r[9]), recruit: num(r[10]), adSpend: num(r[11]), adLeads: num(r[12]), block: str(r[13]) === '[OFF]' ? '' : str(r[13]), wafcg: str(r[14]) === '是',
        liveLeads: num(r[15]), off: str(r[13]) === '[OFF]', why: parseWhy(r[18])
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

  /* ---- self-set goals, tab 'FCG OS 目标' (19 Dec 2026, Felix: the agent decides the target and the off days, the app records
     「自己定的 vs 做到的」): A 名字, B 周一 (ISO), C 约见/周, D 到场/周, E LIVE h/周, F 休息日 (ISO dates, comma), G 年目标 RM (self + admin only), H 更新时间 ---- */
  /* 'FCG OS 约见记录' (2.18, 22 Dec 2026): viewings the person records in the app. No customer names.
     A id, B 看房日期, C 时间, D 项目, E 约的人, F 联名 (comma list), G 结果 ('' | came | noshow | resched | booked), H 建立日期, I 更新时间, J 原因 (why bought / not, 2.19) */
  var RESULTS = ['came', 'noshow', 'resched', 'booked'];
  function viewingsOf(rows) {
    return (rows || []).filter(function (r) { return r && str(r[0]) && str(r[1]); }).map(function (r) {
      var by = str(r[4]), w = str(r[5]).split(/[,，|]/).map(function (x) { return x.trim(); }).filter(String).map(function (n) { return ALIAS[n] || n; });
      return { id: str(r[0]), date: str(r[1]).slice(0, 10), time: str(r[2]), proj: str(r[3]).toUpperCase(), by: ALIAS[by] || by, with: w,
        result: RESULTS.indexOf(str(r[6])) >= 0 ? str(r[6]) : '', made: str(r[7]).slice(0, 10) || str(r[1]).slice(0, 10), ts: str(r[8]), reason: str(r[9]) };
    });
  }
  /* one person's view of the viewings: what today's wrap-up can be prefilled with, what still needs an answer, what is coming */
  function viewingsFor(all, name, dateISO, todayISO, appts, roster, projects) {
    var mine = all.filter(function (v) { return v.by === name || v.with.indexOf(name) >= 0; });
    var onDay = mine.filter(function (v) { return v.date === dateISO; }).sort(function (a, b) { return a.time.localeCompare(b.time); });
    var madeOnDay = mine.filter(function (v) { return v.made === dateISO; });
    var came = onDay.filter(function (v) { return v.result === 'came' || v.result === 'booked'; }).length;
    var booked = onDay.filter(function (v) { return v.result === 'booked'; }).length;
    /* unanswered viewings of the last 3 days before the day shown (yesterday's that nobody answered yet) */
    var open = mine.filter(function (v) { return v.date < dateISO && v.date >= addDays(dateISO, -3) && !v.result; }).sort(function (a, b) { return a.date.localeCompare(b.date) || a.time.localeCompare(b.time); });
    var upcoming = mine.filter(function (v) { return v.date > todayISO; }).sort(function (a, b) { return a.date.localeCompare(b.date) || a.time.localeCompare(b.time); });
    /* chips: the projects I record viewings for most (last 60 days) first, then my ERP projects (most booked first), then every name anyone typed, no doubles */
    var seen = {}, proj = [], myN = {};
    mine.forEach(function (v) { if (v.proj && v.date >= addDays(todayISO, -60)) myN[v.proj] = (myN[v.proj] || 0) + 1; });
    Object.keys(myN).sort(function (a, b) { return myN[b] - myN[a] || a.localeCompare(b); }).forEach(function (k) { seen[k] = 1; proj.push(k); });
    (projects || []).slice().sort(function (a, b) { return b.totalN - a.totalN; }).forEach(function (pr) { var k = str(pr.project).toUpperCase(); if (k && !seen[k]) { seen[k] = 1; proj.push(k); } });
    var typed = {}; all.forEach(function (v) { if (v.proj && !seen[v.proj]) typed[v.proj] = (typed[v.proj] || 0) + 1; });
    Object.keys(typed).sort(function (a, b) { return typed[b] - typed[a] || a.localeCompare(b); }).forEach(function (k) { proj.push(k); });
    var withN = {}; mine.forEach(function (v) { [v.by].concat(v.with).forEach(function (n) { if (n !== name) withN[n] = (withN[n] || 0) + 1; }); });
    var people = (roster || []).map(function (r) { return str(r['名字']); }).filter(function (n) { return n && n !== name; })
      .sort(function (a, b) { return (withN[b] || 0) - (withN[a] || 0) || a.localeCompare(b, 'en', { sensitivity: 'base' }); });
    /* the WhatsApp group list is an overlay only: rows for the day with my name that I did not record here. Hidden when the list looks stale. */
    var fresh = (appts || []).some(function (r) { return String(r[0]) >= addDays(todayISO, -1); });
    var extra = 0;
    if (fresh) (appts || []).forEach(function (r) {
      if (String(r[0]) !== dateISO || String(r[2]).split('|').indexOf(name) < 0) return;
      var pr = str(r[1]).toUpperCase();
      if (!onDay.some(function (v) { return v.proj === pr || v.proj.indexOf(pr) >= 0 || pr.indexOf(v.proj) >= 0; })) extra++;
    });
    return { onDay: onDay, madeOnDay: madeOnDay, pre: { appts: madeOnDay.length, turnups: came, bookClose: booked }, open: open, upcoming: upcoming,
      projChips: proj, peopleChips: people, listExtra: extra, listFresh: fresh, mineYear: mine.filter(function (v) { return v.date.slice(0, 4) === todayISO.slice(0, 4) && v.date <= todayISO; }).length,
      enabled: true };
  }

  function goalsOf(rows) {
    return (rows || []).filter(function (r) { return r && str(r[0]) && /^\d{4}-\d{2}-\d{2}/.test(str(r[1])); }).map(function (r) {
      var n = str(r[0]);
      return { name: ALIAS[n] || n, monday: str(r[1]).slice(0, 10), appts: num(r[2]), turnups: num(r[3]), live: num(r[4]),
        off: str(r[5]).split(/[,\s，、;；]+/).filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x); }), yearRM: num(r[6]), ts: str(r[7]) };
    });
  }
  /* the off days one person planned, any week: a planned off day without a report counts as an off day (no need to open the app) */
  function planOf(goals, name) {
    var off = {};
    goals.forEach(function (g) { if (g.name === name) g.off.forEach(function (d) { off[d] = 1; }); });
    return { off: off };
  }
  /* turn ups per Booking and appts per turn up: own records when there are enough, else the team's, else the default */
  function ratesOf(reps, mine) {
    function pick(top, bot, minOwn, minTeam, dflt) {
      var src = [['own', mine, minOwn], ['team', reps, minTeam]];
      for (var i = 0; i < src.length; i++) {
        var b = sum(src[i][1], bot), a = sum(src[i][1], top);
        if (b >= src[i][2] && a >= b) return { v: r1(a / b), src: src[i][0] };
      }
      return { v: dflt, src: 'guess' };
    }
    return { perBooking: FCG.perBooking, tpb: pick('turnups', 'bookClose', 3, 5, FCG.turnUpsPerBooking), apt: pick('appts', 'turnups', 10, 20, FCG.apptsPerTurnUp) };
  }
  function weeklyNeed(yearRM, rates) {
    if (!(yearRM > 0)) return null;
    var books = yearRM / rates.perBooking, tu = books / 52 * rates.tpb.v;
    return { bookings: Math.ceil(books), perMonth: r1(books / 12), turnups: Math.ceil(tu - 1e-9), appts: Math.ceil(tu * rates.apt.v - 1e-9) };
  }
  /* weekly average over the 4 weeks before this one, counting only weeks that have a report; null = no record yet */
  function pastAvg(mine, todayISO) {
    var mon = mondayOf(todayISO), weeks = {};
    var p4 = mine.filter(function (r) { return r.date >= addDays(mon, -28) && r.date < mon; });
    p4.forEach(function (r) { weeks[mondayOf(r.date)] = 1; });
    var n = Object.keys(weeks).length;
    return n ? { weeks: n, appts: r1(sum(p4, 'appts') / n), turnups: r1(sum(p4, 'turnups') / n), live: r1(sum(p4, 'live') / n) } : null;
  }
  /* what is still short this week, and the days left (today included, planned off days taken out) */
  function weekGap(cur, now, todayISO) {
    var sun = addDays(mondayOf(todayISO), 6), left = 0, d;
    for (d = todayISO; d <= sun; d = addDays(d, 1)) if (cur.off.indexOf(d) < 0) left++;
    return { daysLeft: left, appts: Math.max(0, r1(cur.appts - now.appts)), turnups: Math.max(0, r1(cur.turnups - now.turnups)), live: Math.max(0, r1(cur.live - now.live)),
      any: cur.appts + cur.turnups + cur.live > 0 };
  }
  function goalsFor(goals, mine, name, todayISO, act) {
    var mon = mondayOf(todayISO), own = goals.filter(function (g) { return g.name === name; }).sort(function (a, b) { return a.monday < b.monday ? -1 : 1; });
    var cur = own.filter(function (g) { return g.monday === mon; })[0] || null;
    var prev = own.filter(function (g) { return g.monday < mon; }).slice(-1)[0] || null;
    function doneIn(m) {
      var s = addDays(m, 6), wk = mine.filter(function (r) { return r.date >= m && r.date <= s; });
      return { appts: sum(wk, 'appts'), turnups: sum(wk, 'turnups'), live: r1(sum(wk, 'live')) };
    }
    var weeks = [];
    for (var i = 1; i <= 4; i++) {
      var m = addDays(mon, -7 * i), g = own.filter(function (x) { return x.monday === m; })[0];
      if (!g) continue;
      var d = doneIn(m), met = { appts: d.appts >= g.appts, turnups: d.turnups >= g.turnups, live: d.live >= g.live };
      weeks.push({ monday: m, goal: g, done: d, met: met, all: met.appts && met.turnups && met.live, any: g.appts + g.turnups + g.live > 0 });
    }
    var now = cur ? { appts: act.week.appt, turnups: act.week.turnup, live: act.week.live } : null;
    return { cur: cur, prefill: cur || prev, now: now, gap: cur ? weekGap(cur, now, todayISO) : null, past: pastAvg(mine, todayISO), weeks: weeks, hitWeeks: weeks.filter(function (w) { return w.all && w.any; }).length, monday: mon,
      offThisWeek: cur ? cur.off.filter(function (d) { return d >= mon && d <= addDays(mon, 6); }) : [] };
  }

  /* ---- activity for one name: today, this week (Mon..today), 4 full weeks before, Mon..Sun strip. plan = planOf(): the off days this person chose ---- */
  function activity(reps, name, todayISO, th, plan) {
    var mon = mondayOf(todayISO), sun = addDays(mon, 6), prev = addDays(mon, -28), pOff = (plan && plan.off) || {};
    var mine = reps.filter(function (r) { return r.name === name; });
    var wk = mine.filter(function (r) { return r.date >= mon && r.date <= todayISO; });
    var p4 = mine.filter(function (r) { return r.date >= prev && r.date < mon; });
    var td = mine.filter(function (r) { return r.date === todayISO; });
    var days = [], plannedDays = 0;
    for (var i = 0; i < 7; i++) {
      var k = addDays(mon, i), dr = mine.filter(function (r) { return r.date === k; }), planned = !dr.length && !!pOff[k];
      if (planned && k <= todayISO) plannedDays++;
      days.push({ date: k, future: k > todayISO, isToday: k === todayISO, filled: dr.length > 0 || planned, off: planned || (dr.length > 0 && dr.every(function (r) { return r.off; })), planned: planned,
        booking: sum(dr, 'bookClose'), appt: sum(dr, 'appts'), turnup: sum(dr, 'turnups'), live: r1(sum(dr, 'live')), liveLeads: sum(dr, 'liveLeads') });
    }
    var live = r1(sum(wk, 'live'));
    var dow = Math.round((parseISO(todayISO) - parseISO(mon)) / 864e5) + 1;
    var filledDays = {}; wk.forEach(function (r) { filledDays[r.date] = 1; });
    var p4days = {}; p4.forEach(function (r) { p4days[r.date] = 1; });
    var todayPlanned = !td.length && !!pOff[todayISO];
    return {
      mon: mon, sun: sun, dow: dow,
      today: { filled: td.length > 0 || todayPlanned, off: todayPlanned || (td.length > 0 && td.every(function (r) { return r.off; })), planned: todayPlanned, booking: sum(td, 'bookClose'), appt: sum(td, 'appts'), turnup: sum(td, 'turnups'), live: r1(sum(td, 'live')),
        close: sum(td, 'bookClose'), spa: sum(td, 'spa'), contacts: sum(td, 'contacts'), leads: sum(td, 'adLeads'), liveLeads: sum(td, 'liveLeads') },
      week: { days: Object.keys(filledDays).length + plannedDays, offDays: days.filter(function (x) { return !x.future && x.off; }).length, booking: sum(wk, 'bookClose'), appt: sum(wk, 'appts'), turnup: sum(wk, 'turnups'), live: live,
        close: sum(wk, 'bookClose'), spa: sum(wk, 'spa'), leads: sum(wk, 'adLeads'), liveLeads: sum(wk, 'liveLeads'), contacts: sum(wk, 'contacts'),
        liveLight: light(live, th.live), turnupLight: light(sum(wk, 'turnups'), th.turnup) },
      avg4: { days: r1(Object.keys(p4days).length / 4), booking: r1(sum(p4, 'bookClose') / 4), appt: r1(sum(p4, 'appts') / 4),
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
  var MS_FIELD = { appt: 'appts', turnup: 'turnups', booking: 'bookClose', spa: 'spa' };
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
  /* one person's state as of dateISO: activity, last report, blocker, ramp and the raw flags. mine = only this person's rows (cheap to re-run per day) */
  function assess(name, r, mine, dateISO, th, plan) {
    var a = activity(mine, name, dateISO, th, plan), role = str(r['角色']) === 'tm' ? 'tm' : 'sales';
    var upTo = mine.filter(function (x) { return x.date <= dateISO; });
    var last = upTo.reduce(function (m, x) { return x.date > m ? x.date : m; }, '');
    /* a planned off day counts as wrapped up, so it does not start a 「没交日报」 count */
    Object.keys((plan && plan.off) || {}).forEach(function (d) { if (d <= dateISO && d > last) last = d; });
    var silent = last ? daysBetween(last, dateISO) : null;
    var weekAgo = addDays(dateISO, -7), blk = null;
    upTo.forEach(function (x) {
      var b = str(x.block);
      if (x.date >= weekAgo && b && NO_BLOCK.indexOf(b.toLowerCase()) < 0 && (!blk || x.date > blk.date)) blk = { text: b, date: x.date };
    });
    var rp = rampOf(name, joinISO(r['入职日']), mine, dateISO, role);
    /* a planned or reported off day is not a working day, so a person off most of the week is not flagged */
    var raw = {
      newMiss: !!(rp && rp.watch && rp.miss),
      quiet: silent === null || silent >= 2,
      noAppt: a.dow - a.week.offDays >= 3 && a.week.appt === 0,
      lowTurnup: a.dow - a.week.offDays >= 4 && a.week.appt > 0 && a.week.turnupLight === 'bad'
    };
    return { a: a, role: role, last: last, silent: silent, blk: blk, rp: rp, raw: raw };
  }
  var FLAG_KEYS = ['quiet', 'noAppt', 'lowTurnup', 'newMiss'];
  /* Context Not Control (Felix 19 Dec 2026): every flag belongs to the person first. self = what the person sees today; onset = the first day
     it was on; late = still on after flagDelay days (the only version 总览 may show). Leaders never get these flags, only 卡点 (a request for help). */
  function flagsOf(name, r, mine, todayISO, th, plan) {
    var now = assess(name, r, mine, todayISO, th, plan), self = {}, late = {}, onset = {}, daysOn = {}, open = [];
    FLAG_KEYS.forEach(function (k) { self[k] = !!now.raw[k]; late[k] = false; onset[k] = null; daysOn[k] = 0; if (self[k]) { open.push(k); onset[k] = todayISO; } });
    for (var back = 1; back <= 14 && open.length; back++) {
      var d = addDays(todayISO, -back), was = assess(name, r, mine, d, th, plan).raw;
      open = open.filter(function (k) { if (!was[k]) return false; onset[k] = d; daysOn[k] = back; return true; });
    }
    FLAG_KEYS.forEach(function (k) { late[k] = self[k] && daysOn[k] >= FCG.flagDelay; });
    return { now: now, self: self, late: late, onset: onset, daysOn: daysOn, anySelf: FLAG_KEYS.some(function (k) { return self[k]; }), anyLate: FLAG_KEYS.some(function (k) { return late[k]; }) };
  }
  /* goal of one week for someone else: numbers and off days only, never the RM target */
  function goalPublic(goals, name, mon) {
    var g = goals.filter(function (x) { return x.name === name && x.monday === mon; })[0];
    return g ? { appts: g.appts, turnups: g.turnups, live: g.live, off: g.off.filter(function (d) { return d >= mon && d <= addDays(mon, 6); }).length } : null;
  }
  function podOf(roster, name, reps, todayISO, th, goals) {
    goals = goals || [];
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
    var mon = mondayOf(todayISO);
    var members = order.map(function (o) {
      var r = byName[o.name], mine = reps.filter(function (x) { return x.name === o.name; });
      var f = flagsOf(o.name, r, mine, todayISO, th, planOf(goals, o.name)), n = f.now, a = n.a;
      var g = goalPublic(goals, o.name, mon);
      return { name: o.name, via: o.via, role: n.role, rank: str(r['现职级']), today: a.today, week: a.week, avg4: a.avg4, days: a.days, dow: a.dow,
        last: n.last, silent: n.silent, block: n.blk, ramp: n.rp, goal: g,
        /* help = the person asked (卡点). late = flags left unattended flagDelay+ days, for 总览 only; the Leader page does not draw them */
        help: !!n.blk, late: f.late, anyLate: f.anyLate, red: !!n.blk };
    }).sort(function (p, q) { return ((q.help ? 1 : 0) - (p.help ? 1 : 0)) || p.name.localeCompare(q.name, 'en', { sensitivity: 'base', numeric: true }); });
    var s = { n: members.length, filledToday: 0, help: 0, red: 0, appt: 0, turnup: 0, booking: 0, liveLeads: 0, goals: 0 };
    members.forEach(function (m) {
      if (m.today.filled) s.filledToday++; if (m.help) { s.help++; s.red++; } if (m.goal) s.goals++;
      s.appt += m.week.appt; s.turnup += m.week.turnup; s.liveLeads += m.week.liveLeads; if (m.role !== 'tm') s.booking += m.week.booking;
    });
    return { members: members, sum: s };
  }

  /* ---- 做法 (Felix 19 Dec 2026: show HOW the people who close run their week, never money): the sales people with the most 成交 + SPA
     reported in the last 4 full weeks, their weekly rhythm, the team average and me. Counts only; no RM anywhere. ---- */
  function playbookOf(roster, reps, name, todayISO) {
    var mon = mondayOf(todayISO), from = addDays(mon, -28), to = addDays(mon, -1), W = 4;
    var rows = roster.filter(function (r) { return str(r['角色']) !== 'tm' && str(r['名字']); }).map(function (r) {
      var n = str(r['名字']), mine = reps.filter(function (x) { return x.name === n && x.date >= from && x.date < mon && !x.off; });
      var days = mine.length;
      return { name: n, closes: sum(mine, 'bookClose') + sum(mine, 'spa'), days: days,
        week: { days: r1(days / W), appts: r1(sum(mine, 'appts') / W), turnups: r1(sum(mine, 'turnups') / W), live: r1(sum(mine, 'live') / W), contacts: r1(sum(mine, 'contacts') / W) },
        contactsDay: days ? r1(sum(mine, 'contacts') / days) : 0, wafcg: days ? Math.round(mine.filter(function (x) { return x.wafcg; }).length / days * 100) : 0 };
    });
    var active = rows.filter(function (r) { return r.days > 0; });
    if (!active.length) return null;
    function byAct(a, b) { return (b.week.turnups - a.week.turnups) || (b.week.appts - a.week.appts) || a.name.localeCompare(b.name); }
    var top = active.filter(function (r) { return r.closes > 0; }).sort(function (a, b) { return (b.closes - a.closes) || byAct(a, b); }).slice(0, 3);
    var by = top.length ? 'closes' : 'turnups';
    if (!top.length) top = active.slice().sort(byAct).slice(0, 3);
    var avg = { days: 0, appts: 0, turnups: 0, live: 0, contacts: 0 }, wf = 0, cd = 0;
    active.forEach(function (r) { for (var k in avg) avg[k] += r.week[k]; wf += r.wafcg; cd += r.contactsDay; });
    for (var k in avg) avg[k] = r1(avg[k] / active.length);
    return { from: from, to: to, by: by, top: top, n: active.length, me: rows.filter(function (r) { return r.name === name; })[0] || null,
      avg: { name: '', week: avg, contactsDay: r1(cd / active.length), wafcg: Math.round(wf / active.length) } };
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
    var roster = table(tabs.roster), th = thresholds(tabs.settings), reps = dedupe(reportsOf(tabs.reports)), goals = goalsOf(tabs.goals);
    var pace = FCG.agentTarget * ytd(todayISO), mon = mondayOf(todayISO), monthKey = todayISO.slice(0, 7);
    var byName = {}, people = roster.map(function (r) {
      var join = joinISO(r['入职日']), o = {
        name: str(r['名字']), role: str(r['角色']) === 'tm' ? 'tm' : 'sales', rank: str(r['现职级']), upline: str(r['上线']), line: str(r['Line']) || '-',
        year: num(r['2026 佣金 RM']), life: num(r['累计佣金 RM']), join: join, tenure: join ? daysBetween(join, todayISO) : null
      };
      byName[o.name] = o; return o;
    });
    var sales = people.filter(function (p) { return p.role === 'sales'; });

    /* exceptions = a gap the person has seen for flagDelay+ days and left, or a 卡点 they raised; grouped by their direct upline.
       This is the only place the flags appear outside the person's own page (admin only). */
    var tops = people.filter(function (p) { return !p.upline; }), redBy = {}, seen = {};
    tops.forEach(function (tp) {
      podOf(roster, tp.name, reps, todayISO, th, goals).members.forEach(function (m) {
        if (seen[m.name] || !(m.anyLate || m.help)) return; seen[m.name] = 1;
        var up = byName[m.name] ? byName[m.name].upline : tp.name;
        (redBy[up] = redBy[up] || []).push({ name: m.name, flags: { quiet: m.late.quiet, noAppt: m.late.noAppt, lowTurnup: m.late.lowTurnup, newMiss: m.late.newMiss, block: m.help }, block: m.block });
      });
    });
    var redGroups = Object.keys(redBy).map(function (u) { return { upline: u, top: !byName[u] || !byName[u].upline, people: redBy[u] }; })
      .sort(function (a, b) { return b.people.length - a.people.length || a.upline.localeCompare(b.upline); });

    /* leaders: rank Pre leader or above, or anybody who already has people under them */
    var leaders = [], noPod = [];
    people.forEach(function (p) {
      if (p.role === 'tm') return;
      var members = podOf(roster, p.name, reps, todayISO, th, goals).members, isLead = (RANK_ORDER[p.rank] || 0) >= RANK_ORDER['Pre leader'] || members.length > 0;
      if (!isLead) return;
      if (!members.length) { noPod.push(p.name); return; }
      var ms = members.filter(function (m) { return m.role !== 'tm'; });
      var comm = 0, at100 = 0; ms.forEach(function (m) { var y = byName[m.name].year; comm += y; if (y >= FCG.agentTarget) at100++; });
      leaders.push({ name: p.name, rank: p.rank, top: !p.upline, year: p.year, members: members.length, sales: ms.length,
        memberYear: comm, memberAt100k: at100, red: members.filter(function (m) { return m.anyLate || m.help; }).length });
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
    var goals = goalsOf(tabs.goals), plan = planOf(goals, name), mine = reps.filter(function (r) { return r.name === name; });
    var ramp = rampOf(name, me.join, reps, todayISO, role);
    var act = activity(reps, name, todayISO, th, plan);
    var todayRep = reps.filter(function (r) { return r.name === name && r.date === todayISO; })[0] || null;
    var ystISO = addDays(todayISO, -1);
    var ystRep = reps.filter(function (r) { return r.name === name && r.date === ystISO; })[0] || null;
    /* streak: a reported day or a planned off day both count as wrapped up */
    var streak = 0, d = todayRep || plan.off[todayISO] ? todayISO : ystISO;
    while (plan.off[d] || reps.some(function (r) { return r.name === name && r.date === d; })) { streak++; d = addDays(d, -1); if (streak > 400) break; }
    /* my own heads-up: the flags only I see (and 总览 after flagDelay days). 卡点 is mine to write, so it is not listed back to me. */
    var mf = flagsOf(name, meRow, mine, todayISO, th, plan);
    var myFlags = FLAG_KEYS.filter(function (k) { return mf.self[k]; }).map(function (k) {
      return { key: k, since: mf.onset[k], daysOn: mf.daysOn[k], late: mf.late[k], leaderIn: Math.max(0, FCG.flagDelay - mf.daysOn[k]),
        detail: k === 'quiet' ? mf.now.silent : k === 'newMiss' && mf.now.rp ? mf.now.rp.miss : null };
    });
    var goalsMe = goalsFor(goals, mine, name, todayISO, act);
    goalsMe.enabled = tabs.goals !== undefined;   /* the API must send the tab (Apps Script v5+); until then the card explains */
    var playbook = playbookOf(roster, reps, name, todayISO);
    var allV = viewingsOf(tabs.viewings), vToday = viewingsFor(allV, name, todayISO, todayISO, tabs.appts, roster, []), vYst = viewingsFor(allV, name, ystISO, todayISO, tabs.appts, roster, []);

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
      var n = str(r['名字']), a = activity(reps, n, todayISO, th, planOf(goals, n));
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
      apptYearApp: vToday.mineYear,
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
    var pod = podOf(roster, name, reps, todayISO, th, goals);
    var isLeader = (RANK_ORDER[me.rankNow] || 0) >= RANK_ORDER['Pre leader'] || pod.members.length > 0;

    return {
      pod: pod, isLeader: isLeader, ramp: ramp, weekCases: weekCases, birthdays: birthdaysWeek(roster, todayISO), notices: noticesOf(tabs.notices, todayISO),
      myFlags: myFlags, goals: goalsMe, rates: ratesOf(reps, mine), playbook: playbook, flagDelay: FCG.flagDelay,
      whyOn: tabs.why === true,   /* the API stores reasons (Apps Script v7+) */
      viewings: { enabled: tabs.viewings !== undefined, today: vToday, yesterday: vYst, projChips: viewingsFor(allV, name, todayISO, todayISO, tabs.appts, roster, projects).projChips, peopleChips: vToday.peopleChips },
      me: me, fcg: fcg, totals: totals, months: months, today: todayISO, todayReport: todayRep, yesterdayReport: ystRep, streak: streak, act: act, thresholds: th,
      money: money, rank: rank, gdv: gdv, projects: projects, otherSales: otherSales, projectTotal: projects.length ? ptotal : null, doFirst: doFirst, board: board,
      rosterNames: roster.map(function (r) { return str(r['名字']); }).sort(function (p, q) { return p.localeCompare(q, 'en', { sensitivity: 'base', numeric: true }); }), ladderStart: FCG.ladderStart
    };
  }

  return { build: build, ratesOf: ratesOf, weeklyNeed: weeklyNeed, laps: laps, whyList: whyList, company: companyOf, isoOf: isoOf, addDays: addDays, mondayOf: mondayOf, FCG: FCG };
})();
if (typeof module !== 'undefined') module.exports = FCGCore;
