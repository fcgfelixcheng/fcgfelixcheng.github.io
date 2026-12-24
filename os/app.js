/* FCG OS app v2.18 (22 Dec 2026): Context Not Control. 中 / EN.
 * 2.17: heads-up card (my own gaps, nobody else sees them), own weekly goals + off days (set vs done), 做法 playbook on 团队, Leader page without red flags.
 * Three screens: 今日 (my page), 日报 (the 15-field daily report), 团队 (activity board, no money).
 * Talks to the API in config.js (Apps Script /exec, or the local stand-in at /api). */
(function () {
  var CFG = window.FCG_CONFIG || {};
  var API = CFG.API_URL || '/api';
  var S = { auth: null, raw: null, data: null, as: null, tab: 'report', reportDay: 'today', form: null, goal: null, lang: 'zh', vw: null, pre: null, formAuto: false, ask: {}, laps: 'week' };
  var $view = document.getElementById('view');
  try { S.lang = localStorage.getItem('fcgos.lang') === 'en' ? 'en' : 'zh'; } catch (e) {}

  /* ---------- strings ---------- */
  var T = {
    zh: {
      loading: '载入中…', tagline: '你的数字、你的日报、你的职级。<br>系统帮你记录，最重要的还是行动。', iam: '我是', pickName: '选你的名字',
      pin: 'PIN（4 位数，Felix 私下给你）', enter: '进入', needPin: '选名字，再输入 4 位 PIN', iosTip: 'iPhone：Safari → 分享 → 加到主画面 · 安卓：Chrome ⋮ → 安装应用 · 电脑：Chrome / Edge 地址栏点安装，或直接用网页',
      cantConnect: '连不上系统：', retry: '再试', logout: '退出 {n}？', viewAs: '看谁的页面', admin: 'Admin',
      tabs: { today: '我的数字', report: '收工', pod: '我的组', team: '团队', master: '总览' }, repTitle: '收工', repHead: '今天发生了什么', sendShort: '一天一份，今天内随时可以改',
      greet: ['早安', '午安', '晚上好'], groupHead: 'FCG 群主', upline: '上线 {n}', streak: '收工连续 <b class="gold">{n}</b> 天',
      ctaDoneT: '今天收工了 ✓', ctaDoneS: '{t} 交的 · 今天内可以改', ctaEdit: '改一下', ctaT: '今天还没收工', ctaS: '15 格，1 分钟，报上今天的数就收工', ctaGo: '去收工',
      first: '先做这个', firstConvert: '先把订了的单签掉。{p} 还有 {n} 个 case pending，每签一张 SPA，你的职级 bar 和 line 的 prime bar 都会动。', firstBook: 'ERP 里没有 pending 的单，这个星期的重点是约新的看房。',
      today: '今天', filled: '已交', notFilled: '还没交', week: '本周', weekRange: '周一 {a} 到 周日 {b}，算到今天',
      kBooking: 'Booking 收单', kAppt: 'Appt 约见', kTurnup: 'Turn up 到场', kLive: 'TT LIVE', kLeads: '广告线索', kLiveLeads: 'LIVE 线索', leadsShort: '{n} leads',
      avg4: '4 周平均 {n}', liveBar: 'LIVE 每周 {n} h', liveDone: '达标', liveGap: '还差 {n} h',
      dow: ['一', '二', '三', '四', '五', '六', '日'], dowLong: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'], isToday: ' · 今天',
      lgFilled: '交了', lgMissing: '没交', lgFuture: '还没到', ribaoDays: '收工 {a} / {b} 天', offBtn: '今天休息（Off day）', offDone: '休息日 ✓', offSent: '休息日，已记上', offNote: '休息日也算收工，一周 7 天', lgOff: '休息', thDay: '日', thRibao: '收工', thBooking: 'Booking', thAppt: 'Appt', thTurnup: 'Turn up', thLive: 'LIVE h', thLiveLeads: 'LIVE 线索',
      weekNote: '标配：两人一组每天 LIVE 4 小时，5 天 = 20 小时。本周 = 周一到周日，算到今天。4 周平均 = 之前 4 个整周。数字来自你每天交的日报。',
      tmNote: 'Telemarketer 没有收入目标，只看 Appt、Turn up{live} 和广告线索。', tmLive: '、LIVE',
      cashH: '今年现金收入 vs RM100K', ahead: '超前', behind: '落后', cashNote: '红线 = 按 RM100K 的进度，今天应该在哪里。佣金 = ERP Commission Summary 自己的单（不含 overriding）。只有你看得到。',
      rankH: '职级 bar', rankBar: { senior: 'Senior agent · 累计 RM60K', pre: 'Pre leader · 今年 RM60K', leader: 'Leader · 今年 RM120K' },
      noDrop: '已经上位，不会降级', rankNoteLocked: 'Pre leader 及以上（Pre leader、Leader、Prime leader、Project manager、Project director）升上去就不会降级。你要看的是下一级：2027 年「今年」的 bar 归零，重新往上做。', ruleSays: '规则说：', lowerThan: '比现在的 {r} 低', gapTo: '还差 {rm} 到 {r}',
      rankNote: '这是你 2027 年 1 月 1 日的起步职级，由 2026 的数字决定。1 月 1 日起，「今年」的 bar 归零，2027 再做到一次才保住职级（年底 12 月 31 日复核）。Senior = 累计 RM60K，一次过。',
      gdvH: 'GDV 阶梯 · 今年签了 SPA 的总额', gdvSub: '{a} 个 case 签了 · {b} 个 pending', gdvNext: '下一级 <b class="gold">{l}</b> 还差 {rm}', gdvAll: '<b class="green">全部达标</b>',
      gdvLabel: { asia: '亚洲游', gadget: '电子产品', car6: '车供 6 个月', car12: '车供 12 个月', eu_half: '欧洲半张票', eu_full: '欧洲 1 张票', pa3: '助理 3 个月' },
      done: '达标 ✓', toGo: '还差 {rm}', gdvNote: 'GDV 只算项目单签了 SPA 的（convert）。Booking、取消、租、二手（subsale）和其他单不算。奖励按 Felix 17 Dec 2026 的阶梯。',
      projH: '今年的项目（ERP {d}）', pProject: '项目', pTotal: 'Booking 总数', pTotalRM: 'Booking RM', pSigned: '签了', pSignedRM: '签了 RM', pPending: 'Pending', pPendingRM: 'Pending RM', pCancel: '取消', pCancelRM: '取消 RM', pSum: '合计',
      otherNote: '不算在项目奖励里（租、二手、其他）：签了 {n} 个，{rm}', swipe: '← 左右滑动看全部 →', noProj: 'ERP 2026 没有你的单', projNote: 'Booking 总数 = 签了 + Pending + 取消。来源：ERP Project Personal Sales 2026。# = co-broke 份额（0.5 = 半个 case）。',
      dragHint: '数字可以左右拖动来改，也可以按 + 和 −', onlyOwn: '只能交自己的数。上面切回 {n} 再交。', fName: '名字', fDate: '日期', dToday: '今天 {d}', dYesterday: '补昨天', submitted: '已交过，改了再按更新',
      f: { contacts: 'New Lead / New TikTok Lead', appts: '约见（个）', turnups: '到场（个）', bookIn: 'Booking 收单（单）', bookClose: 'Booking 成交（单）', spa: 'SPA Signing（单）',
        live: '今天 TikTok LIVE（小时）', liveLeads: '今天 TikTok LIVE 带来的线索（个）', wafcg: 'WaFCG 今天该跟的都跟完了吗', recruit: '今天见了几个招募对象（人）',
        adSpend: '今天广告花费（RM）', adLeads: '今天广告带来的线索（个）', block: '卡在哪（选填）' },
      fs: { contacts: '今天第一次聊的新客户：WhatsApp / 电话 / 到场', appts: '约好的看房', turnups: '真的来了', live: '半小时一格', liveLeads: 'LIVE 里拿到的 leads', adSpend: '没投就 0' },
      yes: '是', no: '否', blockSub: '· Leader 会看到，帮你解决', blockPh: '例：客户 loan 被拒，要换银行', send: '收工，交今天的数', update: '更新今天的数',
      sendNote: '交了会直接进「FCG 日报看板」，Felix 的记分板同步看到。一天一份，今天内随时可以改。', pickYn: 'WaFCG 跟完了吗？选 是 或 否', sending: '交着…', again: '再试一次',
      /* 2.18 约见记录 (22 Dec 2026): viewings recorded in the app, wrap-up prefilled from them */
      vwTodayH: '今天的看房 · 来了吗', vwYstH: '昨天的看房 · 来了吗', vwOpenOld: '之前还没答的', vwR: { came: '来了', noshow: '没来', resched: '改期', booked: '订了 💰' },
      vwNoshow: '没来的不算到场。想跟进就在 WhatsApp 跟，App 不发讯息。', vwOnDayNote: '你答的会直接填进下面的「到场」「Booking」。这就是约见表上的 ✅ 💰，不用再回群里打。',
      vwMadeTodayH: '今天约到的看房', vwMadeYstH: '昨天约到的看房', vwAdd: '＋ 加一个约见（几点 · 哪个项目 · 跟谁）', vwWith: '跟 {n} 联名', vwBy: '{n} 约的',
      vwExtra: '群名单上这天还有 {n} 个写了你的名字、这里没有的。有读到才显示这一行。', vwNone: '还没有。约到看房就加一行，到那天 App 会问你来了吗。',
      vwAddH: '加一个约见 · 三下按完', vwDay: '哪天看房', vwTime: '几点', vwProj: '哪个项目', vwProjSub: '· 你今年有单的排前面', vwWho: '跟谁联名', vwWhoSub: '· 没有就跳过',
      vwOther: '其他…', vwOtherPh: '打项目名字', vwSave: '加进去', vwCancel: '取消', vwAddNote: '不记客户名字和电话。只记几点、哪里、跟谁，够算约见和到场。',
      vwAdded: '加了', vwDel: '删掉这一行？', vwNeed: '几点和哪个项目要选', vwNoApi: '约见记录要等 Felix 更新一次 API（Apps Script v6）。在那之前约见照旧自己填数字。',
      vwToday: '今天', vwTmr: '明天', dowS: ['日', '一', '二', '三', '四', '五', '六'], dowP: '周',
      preFrom: { appts: '= 上面加的 {n} 行', turnups: '= 答「来了」「订了」{n} 个', bookClose: '= 答「订了」{n} 个' }, preEdited: '你改的 · App 算 {n}', whyH: '到场原因 · 每个都要写', whyNote: '来了的每一个客户：买了还是没买，为什么。不用写客户名字和电话。', whyN: '第 {n} 个到场', whyB: '买了', whyNo: '没买', whyPhB: '为什么买？例如：月供比租便宜', whyPhNo: '为什么没买？例如：贷款过不了、太远、要问家人', whySave: '保存原因', whyNeed: '到场的每一个都要写：买 / 不买 + 原因', whyListH: '到场原因 · 最近 14 天', lapsH: 'LAPS', lapsP: { today: '今天', week: '本周', month: '本月', year: '今年' }, lapsK: ['Lead', '约见', '到场', '成交'], lapsWho: '谁', lapsSum: '总数', lapsNote: 'L = New Lead · A = 约见 · P = 到场 (Presentation) · S = Booking 成交。从收工数字加起来（{d} 起），没交收工的不算。', whyNone: '还没有', sendOk: '对，收工', preNote: '金色 = App 从你记的约见算出来的，改了算你的。全部存在 Google Sheet，不经过任何人的电脑。',
      sentStreak: '收工！连续 {n} 天 🔥', sent: '收工！已进看板', failed: '没交到：',
      teamH: '本周行动榜 · 只比行动，不比收入', tWho: '谁', noneYet: '本周还没有人收工报数。做第一个。',
      teamNote: '绿点 = 今天交了。灯：Turn up 每周 {a} 绿 / {b} 黄；LIVE 每周 {c} h 绿 / {d} h 黄。这里没有任何人的收入。',
      oH: '总成绩 · 全团队（含 Telemarketer）', oAppt: 'Appt 名单', oTU: 'Turn up', oBook: 'Booking', oSigned: '签了', oSignedRM: '签了 RM', oCancel: '取消',
      oSales: '销售合计', oTele: 'Tele 合计', oAll: '全部合计',
      oNote: 'Appt = FCG APPT GROUP 名单上 2026 的约见（合计里联名只算一次）。Turn up = 他们收工里报的，从各自第一次收工开始算。Booking、签了、取消 = ERP 2026 项目单（Booking = 签了 + pending + 取消；租、二手、其他不算；Telemarketer 没有 ERP 单，所以是 –）。',
      mH: 'Felix 总览 · 全团队', mWho: '谁', mCash: '今年现金', mPace: '进度', mRank: '职级', mRule: '规则说', mGdv: 'GDV', mPend: 'Pending', mToday: '今天收工', mWk: '本周', mApptR: 'Appt 报', mApptL: 'Appt 名单', mTU: 'Turn up',
      mSum: '合计', mTap: '点名字看那个人的页面', mFilled: '今天收工 {a} / {b}', mAhead: '超前', mBehind: '落后', mNote: '现金 = ERP 佣金自己的单，进度 = 按 RM100K 今天应该在哪里。GDV 只算项目单。Appt 报 = 他们收工里报的，Appt 名单 = FCG APPT GROUP 名单上的。Telemarketer 没有收入目标。只有你看得到这一页。',
      mGroup: '团队佣金 {c} / RM10M', mHeads: '{n} 人', mPast: '{a} / {b} 过 RM100K', mPendAll: '{n} 个 case pending',
      codeH: 'FCG 准则', codeAttire: '穿着', codeAttireS: 'Attire', codePro: '专业', codeProS: 'Professional', codeChar: '品德', codeCharS: 'Character',
      cdH: '距离 {y} 新年', cdDays: '天', cdNow: '{y} 新年快乐', cdSub: '{y} 赛季从 1 月 1 日开始', bdTitle: '公告栏', bdMsg: '通知', bdTill: '到', bdHol: '公共假期', bdBd: '生日', bdToday: '今天', bdEst: '以官方公布为准', bdBdNote: '只有你（管理员）看得到生日',
      wkH: '本周两单', wkWd: '平日（周一到周五）', wkWe: '周末（周六、周日）', wkOk: '✓ 有了', wkNo: '没有', wkWait: '还没有', wkWeWait: '周末还没到', wkNote: '方向：每个 agent 每周两单，平日 1 单、周末 1 单。按 ERP 的下单日期算 Booking，取消（Void）的也算，联名的单每人算 1 单。数据是 ERP {e} 读的，之后下的单要等下次读取才会出现。', mmWk: '本周 平日', mmWk2: '本周 周末',
      onList: '名单 {n}', monH: '订单 · 上月 vs 本月', monLast: '上月 · {m}', monCur: '本月 · {m}（到 {d}）', monSub: '本月转 Converted {s} · 取消 {c}', monPend: 'Pending · 全部还没转的单', monPendSub: '{c} 张单（所有月份）', monNone: 'ERP 暂时没有这个月的单',
      monNote: 'Booking = 这个月下的单，含取消（Void）的，联名按分成算。「本月转」是这个月转成 Converted 的，不管哪个月下的单（日期来自 ERP 单自己的记录）。Pending = 现在还没转的所有单。来自 ERP 单表（{e} 读的，最新一张单 {l}）。租、二手也在 ERP 单表里的话不会算进来，只算项目单。',
      bmH: '订单 · 上月 vs 本月 · 全团队', mmWho: '谁', mmBook: 'Booking', mmRM: 'RM', mmSigned: '本月转 Converted', mmPend: 'Pending（全部）', mmCanc: '取消', mmTeam: '团队合计',
      mmNote: '每人一行，联名按分成算。ERP 里不属于这 {n} 个人的 agent（例如外面的 agent）不在表里。Telemarketer 没有 ERP 单，所以是 –。数据 {e} 读的，最新一张单 {l}。',
      totH: '累计 · {y}', totAppt: '约见 · 团队名单', totTU: 'Turn up · 收工报的', totUp: '其中 {n} 个还没到日子', totSince: '{d} 起', totNone: '收工报了就有',
      totNote: '约见 = FCG APPT GROUP 名单上你约的（括号里第一个名字，联名各算一个）。Turn up = 你在收工里报的总数；WhatsApp 7 Oct 之后没有 Turn up 记录，所以从收工开始算。',
      notInRoster: 'FCG OS 名单里找不到「{n}」', hours: 'h',
      fcgH: 'FCG 2027 · 我们一起冲的数字', fcgHeads: '{n} 人', fcgHeadsT: '目标 100 人', fcgComm: '团队佣金', fcgCommT: '目标 RM10M', fcgEach: '每人 RM100K 现金',
      fcgAt: '{n} / {m} 个 agent 已过 RM100K', fcgNow: '现在：{h} 人 · 2026 团队佣金 {c}（ERP {d}）', fcgShare: '你的 RM100K = 团队 RM10M 的 {p}%',
      fcgStart: '2027 赛季 {n} 天后开始，2026 的数字定你的起步职级', fcgLive: '2027 赛季进行中',
      podH: '我的组 · {n} 人', podSub: '只看行动和他自己定的目标，没有任何人的收入。系统不替你标红任何人；写了卡点的人排最前，那是他在找你。',
      podFiled: '今天收工', podRed: '找你帮', podAppt: '本周约见', podTurn: '本周到场', podBook: '本周 Booking',
      podNeed: '这几位在找你', podAll: '全部人', podOk: '正常', podVia: '经 {n}',
      podHelp: '找你帮', podGoal: '自定：约见 {a} · 到场 {u} · LIVE {l}h · 休 {o} 天', podGoalDone: '做到：约见 {a} · 到场 {u} · LIVE {l}h', podNoGoal: '这周还没定自己的目标', podGoals: '定了目标',
      p1Goal: '问：这周你自己定了约见 {g}，现在 {d}。哪一步最卡？要我帮哪一块？', p1NoGoal: '问：这周你想做到几个约见？打开 FCG OS 定一下，我们按你定的走。',
      hdH: '先给你看 · 只有你看得到', hdSub: '这是你自己的数字在说话，不是谁在催。{n} 天内自己处理掉，它就不会进 Felix 的总览；Leader 不会收到任何红灯。',
      hdQuiet: '{n} 天没收工', hdQuietNever: '还没交过一次收工', hdNoAppt: '这周还没有约见', hdTurn: '这周约了但到场少', hdNew: '新人里程碑「{m}」过了日子',
      hdIn: '{n} 天后进总览', hdLate: '已在总览 · {n} 天没动', hdSince: '{d} 起',
      gH: '我的目标 · 自己定', gSub: '这周想做到的数字和哪天休息，你自己定。系统只记「你定的 vs 做到的」；RM100K 是 FCG 的参考线，不是谁给你的指标。',
      gWeek: '这周 · 周一 {a} 到 周日 {b}', gAppt: '约见', gTurn: '到场', gLive: 'LIVE 小时', gOff: '休息日（点一下）', gYear: '2027 想赚到', gYearPh: '选填 · 只有你看得到',
      gNeed: '要做到：约 {b} 单（每月 {m} 单）· 每周约 {t} 个到场、{a} 个约见', gNeedNote: '估算：每单约 RM{c}。到场 {x} 个出 1 单（{xs}），1 个到场要约 {y} 个（{ys}）。', gSrc: { own: '你自己的记录', team: '团队平均', guess: '先假设' },
      gPast: '过去 {n} 周平均 {v}', gShort: '这周还差：{list} · 还剩 {d} 天', gShortAll: '这周自己定的都做到了 ✓', gShortA: '约见 {v}', gShortT: '到场 {v}', gShortL: 'LIVE {v}h',
      gSave: '定下来', gUpdate: '改一下', gSaved: '记下了。这是你自己定的。', gSetOn: '定于 {t}', gNotSet: '这周还没定。下面预填的是你上周定的，改好按「定下来」。', gFirst: '第一次定目标：填这周想做到的数字，再点哪天休息。',
      gDone: '做到', gHist: '过去 4 周 · 定 vs 做到', gAll: '全做到', gPart: '{n}/3', gHit: '定了 {n} 周，{h} 周全做到', gNoHist: '定满一周后，这里出现「定 vs 做到」。', gOffShort: '休 {n} 天', gOffPlanned: '休息（预定）',
      gNoApi: '目标功能等 Felix 更新一次 API（Apps Script 新版本）后开放。', gOnlyOwn: '目标只能本人定。',
      pbH: '做法 · 做得好的人怎么过一周', pbSub: '最近 4 周（{a} 到 {b}）收工里报的数，按成交 + SPA 排；没人成交就按到场。只有动作，没有任何人的收入。',
      pbWho: '谁', pbCloses: '成交+SPA', pbDays: '收工天/周', pbContacts: '新联系/天', pbAppt: '约见/周', pbTurn: '到场/周', pbLive: 'LIVE h/周', pbWafcg: 'WaFCG 跟完', pbAvg: '全队平均', pbMe: '你',
      pbNote: '收工只记 LIVE 小时，不记几点开播。想知道几点、怎么约，直接问本人，这就是最好的 context。',
      fQuiet: '没交日报', fNoAppt: '没约见', fTurn: '到场少', fBlock: '有卡点',
      lastNever: '从没交过日报', lastDays: '最后一次 {d}（{n} 天前）', lastToday: '今天已交', lastYst: '昨天交的',
      weekLine: '本周：约见 {a} · 到场 {u} · Booking {b}', blockLabel: '卡在', oneH: '1 对 1 开场',
      p1Quiet: '{n} 天没交收工了。先问：最近怎么样？不是催日报。', p1Never: '还没交过一次收工。先问：登入顺不顺？今天最想先做哪一件？',
      p1NoAppt: '本周还没有约见。问：名单上谁最有机会约？你需要我帮你哪一步？', p1Turn: '约了但到场少。问：客户为什么没来？前一天有没有再确认？',
      p1Block: '这句话开场：「{b}」。问：我能帮你拿走哪一块？', p1Ok: '数字正常。问：这周最得意的一件事？下周最想我帮什么？',
      podEmpty: '名单里还没有人挂在你的上线下面。去「FCG OS 名单」的「上线」栏，把你的组员的上线填成你的名字，他们就会出现在这里。',
      podEmptyPre: '你是 {r}，这页是你的组。现在还没有人，之后有人挂在你下面就会出现。',
      msH: '新人里程碑 · 入职第 {d} 天', msAppt: '第一个约见', msTurnup: '第一个到场', msBooking: '第一张 Booking', msSpa: '第一个 SPA',
      msDone: '第 {n} 天做到了', msLate: '第 {n} 天做到（晚了）', msOver: '第 {d} 天前该有，还没有', msLeft: '第 {d} 天前，还剩 {n} 天',
      msNote: '这是给新人的节奏，不是考试。卡住了就告诉你的 Leader，早点帮你。', cashNoteNew: '你在新人期（入职 {j}）。前 {lag} 天不算现金，因为佣金要几个月才到账。{left}之后红线按 RM100K / 年走。',
      cashLeft: '还有 {n} 天开始算。', cashStarted: '红线已经开始算。', fNew: '新人落后', tagNew: '新人 第 {d} 天',
      p1New: '新人第 {d} 天，还没有{m}。问：卡在哪一步？谁带你做第一次？',
      coH: '公司 · 先看这个', coSub: '只列要你处理的事。点一行跳到那个人的组。',
      coNone: '今天没有要你处理的例外。', coRedH: '要找的人（谁该找谁）', coRedLine: '{u} 要找 {n} 人', coRedYou: '你自己要找 {n} 人',
      coNoPod: '没有组员（Leader 但没在带人）', coNoPodNote: '100 人靠 Leader 带人。没有组员的 Leader，团队长不出来。',
      coDrop: '规则说会降级', coBehind: '现金不到进度线一半 · 共 {n} 人', coNew: '新人落后里程碑', coNewItem: '第 {d} 天 · 还没有{m}',
      pipeH: '单的进度 · 全团队 · 项目单', pipeBook: 'Booking 总数', pipeSigned: '签了 SPA', pipePend: 'Pending', pipeCancel: '取消',
      pipeRate: '取消率 {p}%', pipeRM: 'Pending RM {p}', pipeProj: '项目', pipeCr: '取消率',
      pipeNote: 'ERP 的「阶段」栏大部分是空的，所以这里只能分 签了 / Pending / 取消，看不到卡在贷款还是 Key-in。取消率 30% 以上标红。租、二手、其他（{n} 个 case）不算。',
      pplH: '人 · 全团队', pplHeads: '{a} / {b} 人', pplActive: '本周有交日报', pplToday: '今天收工', pplRecruit: '本周 / 本月见招募对象', pplCpl: '本月广告 RM {c} / 线索',
      pplLine: 'Line', pplHeadsCol: '人', pplYear: '今年现金', pplAt: '过 100K', pplAct: '本周活跃',
      pplTenure: '入职时间：0-3 月 {a} · 3-6 月 {b} · 6-12 月 {c} · 1 年以上 {d}',
      pplNoJoin: '想看留存、新人进度线和里程碑：在「FCG OS 名单」第 12 栏「入职日」填每个人的入职日期（例如 2026-03-01）。填了之后，新人的红线会从入职后第 90 天才开始，这里会出现入职时间分布和落后的新人。',
      ldrH: 'Leader 成绩 · 有没有在建团队', ldrWho: 'Leader', ldrMem: '组员', ldrAt: '组员过 100K', ldrYear: '组员今年现金', ldrRed: '红灯',
      allH: '全部人明细',
      podNoAdmin: '这个人没有组员。', podLegend: '点点 = 周一到周日有没有交收工', sinceTag: '组员（经 {n}）'
    },
    en: {
      loading: 'Loading…', tagline: 'Your numbers, your daily report, your rank.<br>The system keeps the record. Action is what counts.', iam: 'I am', pickName: 'Pick your name',
      pin: 'PIN (4 digits, from Felix)', enter: 'Enter', needPin: 'Pick a name and type the 4-digit PIN', iosTip: 'iPhone: Safari → Share → Add to Home Screen · Android: Chrome ⋮ → Install app · Computer: Chrome / Edge install icon in the address bar, or just use the web page',
      cantConnect: 'Cannot reach the system: ', retry: 'Retry', logout: 'Log out {n}?', viewAs: 'View as', admin: 'Admin',
      tabs: { today: 'My numbers', report: 'Wrap Up', pod: 'My team', team: 'Whole team', master: 'Master' }, repTitle: 'Wrap Up', repHead: 'What happened today', sendShort: 'One report a day, you can change it any time today',
      greet: ['Morning', 'Afternoon', 'Evening'], groupHead: 'FCG group head', upline: 'under {n}', streak: '<b class="gold">{n}</b>-day wrap-up streak',
      ctaDoneT: 'Wrapped up for today ✓', ctaDoneS: 'sent {t} · you can edit it today', ctaEdit: 'Edit', ctaT: 'Not wrapped up yet today', ctaS: '15 fields, 1 minute, log today\'s numbers and you are done', ctaGo: 'Wrap up',
      first: 'Do this first', firstConvert: 'Convert what is booked. {n} cases pending in {p}. Each signed SPA there moves your rank bar and the line\'s prime bar.', firstBook: 'Nothing is pending in ERP, so this week is about new viewings.',
      today: 'Today', filled: 'filled', notFilled: 'not yet', week: 'This week', weekRange: 'Mon {a} to Sun {b}, counted to today',
      kBooking: 'Booking', kAppt: 'Appt', kTurnup: 'Turn up', kLive: 'TT LIVE', kLeads: 'Ad leads', kLiveLeads: 'LIVE leads', leadsShort: '{n} leads',
      avg4: '4-wk avg {n}', liveBar: 'LIVE {n} h a week', liveDone: 'done', liveGap: '{n} h to go',
      dow: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], dowLong: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], isToday: ' · today',
      lgFilled: 'filled', lgMissing: 'missing', lgFuture: 'ahead', ribaoDays: 'wrapped up {a} of {b} days', offBtn: 'Off day today', offDone: 'Off day ✓', offSent: 'Off day logged', offNote: 'An off day counts as wrapped up. 7 days a week', lgOff: 'off', thDay: 'Day', thRibao: 'Wrap up', thBooking: 'Booking', thAppt: 'Appt', thTurnup: 'Turn up', thLive: 'LIVE h', thLiveLeads: 'LIVE leads',
      weekNote: 'Standard: LIVE 4 h a day as a pair, 5 days = 20 h. This week = Monday to Sunday, counted up to today. 4-wk avg = the four full weeks before this one. Numbers come from the report you fill every day.',
      tmNote: 'Telemarketers have no income target: only Appt, Turn up{live} and ad leads.', tmLive: ', LIVE',
      cashH: 'Cash income this year vs RM100K', ahead: 'ahead by', behind: 'behind by', cashNote: 'Red tick = where you should be today at RM100K pace. Commission = ERP Commission Summary, own cases (overriding not counted). Only you can see this.',
      rankH: 'Rank bars', rankBar: { senior: 'Senior · RM60K life', pre: 'Pre leader · RM60K', leader: 'Leader · RM120K' },
      noDrop: 'Already there, no demotion', rankNoteLocked: 'From Pre leader up (Pre leader, Leader, Prime leader, Project manager, Project director) nobody is demoted. What matters is the next rank: the yearly bars go back to 0 on 1 Jan 2027, so build toward it again.', ruleSays: 'Rule says: ', lowerThan: 'below your current {r}', gapTo: '{rm} to {r}',
      rankNote: 'That is your starting rank on 1 Jan 2027, set by your 2026 numbers. On 1 Jan 2027 the yearly bars go back to 0 and you hold the rank by hitting the number again in 2027 (review 31 Dec). Senior = RM60K lifetime, once.',
      gdvH: 'GDV ladder · signed SPA value this year', gdvSub: '{a} cases signed · {b} pending', gdvNext: 'next: <b class="gold">{l}</b>, {rm} to go', gdvAll: '<b class="green">all tiers done</b>',
      gdvLabel: { asia: 'Asia trip', gadget: 'Gadget', car6: 'Car 6 mo', car12: 'Car 12 mo', eu_half: 'Europe half', eu_full: 'Europe ticket', pa3: 'PA 3 mo' },
      done: 'done ✓', toGo: '{rm} to go', gdvNote: 'GDV counts signed project SPA only (convert). Bookings, cancellations, rent, subsale and other sales are not included. Tiers as set by Felix, 17 Dec 2026.',
      projH: 'Projects this year (ERP {d})', pProject: 'Project', pTotal: 'Total bookings', pTotalRM: 'Booking RM', pSigned: 'Signed', pSignedRM: 'Signed RM', pPending: 'Pending', pPendingRM: 'Pending RM', pCancel: 'Cancelled', pCancelRM: 'Cancelled RM', pSum: 'Total',
      otherNote: 'Not counted in the project incentive (rent, subsale, other): {n} signed, {rm}', swipe: '← swipe to see all →', noProj: 'No 2026 cases in ERP', projNote: 'Total bookings = signed + pending + cancelled. Source: ERP Project Personal Sales 2026. # = co-broke share (0.5 = half a case).',
      dragHint: 'Drag a number left or right to change it, or use + and −', onlyOwn: 'You can only wrap up your own day. Switch back to {n} above.', fName: 'Name', fDate: 'Date', dToday: 'Today {d}', dYesterday: 'Yesterday', submitted: 'already filed, edit and press update',
      f: { contacts: 'New Lead / New TikTok Lead', appts: 'Appointments', turnups: 'Turn ups', bookIn: 'Bookings (收单)', bookClose: 'Bookings closed (成交)', spa: 'SPA signings',
        live: 'TikTok LIVE today (hours)', liveLeads: 'Leads from TikTok LIVE today', wafcg: 'WaFCG: all follow-ups done today?', recruit: 'Recruitment prospects met today',
        adSpend: 'Ad spend today (RM)', adLeads: 'Leads from ads today', block: 'Where are you stuck? (optional)' },
      fs: { contacts: 'first-time chats today: WhatsApp, call or walk-in', appts: 'viewings booked', turnups: 'actually showed up', live: 'half-hour steps', liveLeads: 'leads collected in LIVE', adSpend: '0 if no ads' },
      yes: 'Yes', no: 'No', blockSub: '· your Leader sees this and helps', blockPh: 'e.g. buyer\'s loan rejected, switching bank', send: 'Wrap up today', update: 'Update today',
      sendNote: 'Goes straight into the FCG 日报看板 sheet; Felix\'s scoreboard sees it at once. One per day, editable any time today.', pickYn: 'WaFCG done? Pick Yes or No', sending: 'Sending…', again: 'Try again',
      vwTodayH: "Today's viewings · did they come?", vwYstH: "Yesterday's viewings · did they come?", vwOpenOld: 'Earlier ones not answered yet', vwR: { came: 'Came', noshow: 'No show', resched: 'Moved', booked: 'Booked 💰' },
      vwNoshow: 'A no-show is not a turn up. Follow up on WhatsApp yourself; the app sends nothing.', vwOnDayNote: 'Your answers fill Turn ups and Bookings below. That is the ✅ 💰 of the appointment list, nothing to type in the group.',
      vwMadeTodayH: 'Viewings booked today', vwMadeYstH: 'Viewings booked yesterday', vwAdd: '＋ Add a viewing (time · project · with whom)', vwWith: 'with {n}', vwBy: 'booked by {n}',
      vwExtra: 'The group list has {n} more for this day with your name that are not here. Shown only when the list was read.', vwNone: 'None yet. Add a line when you book a viewing; on the day the app asks whether they came.',
      vwAddH: 'Add a viewing · three taps', vwDay: 'Which day', vwTime: 'What time', vwProj: 'Which project', vwProjSub: '· the ones you booked this year come first', vwWho: 'Joint with', vwWhoSub: '· skip if none',
      vwOther: 'Other…', vwOtherPh: 'type the project name', vwSave: 'Add it', vwCancel: 'Cancel', vwAddNote: 'No customer name or phone. Only time, place and who, enough to count appointments and turn ups.',
      vwAdded: 'Added', vwDel: 'Remove this line?', vwNeed: 'Pick a time and a project', vwNoApi: 'Viewing records need Felix to update the API once (Apps Script v6). Until then type the appointment number as before.',
      vwToday: 'Today', vwTmr: 'Tomorrow', dowS: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], dowP: '',
      preFrom: { appts: '= the {n} lines above', turnups: '= {n} answered Came / Booked', bookClose: '= {n} answered Booked' }, preEdited: 'yours · app counted {n}', whyH: 'Turn-up reasons · one for each', whyNote: 'For every client who came: bought or not, and why. No client name or phone.', whyN: 'Turn up {n}', whyB: 'Bought', whyNo: 'Did not buy', whyPhB: 'Why did they buy? e.g. instalment cheaper than rent', whyPhNo: 'Why not? e.g. loan fails, too far, asking family', whySave: 'Save reason', whyNeed: 'Every turn up needs bought / not bought and the reason', whyListH: 'Turn-up reasons · last 14 days', lapsH: 'LAPS', lapsP: { today: 'Today', week: 'This week', month: 'This month', year: 'This year' }, lapsK: ['Leads', 'Appts', 'Turn ups', 'Sales'], lapsWho: 'Who', lapsSum: 'Total', lapsNote: 'L = new leads · A = appointments · P = presentations (turn ups) · S = bookings closed. Added up from Wrap Up (since {d}); days not wrapped up are not counted.', whyNone: 'None yet', sendOk: 'Yes, wrap up', preNote: 'Gold = the app counted it from the viewings you recorded; change it and it is yours. Everything lives in the Google Sheet, on nobody\'s computer.',
      sentStreak: 'Wrapped up! {n}-day streak 🔥', sent: 'Wrapped up! It is on the board', failed: 'Not sent: ',
      teamH: 'This week\'s action board · action only, not income', tWho: 'Who', noneYet: 'Nobody has wrapped up this week. Be the first.',
      teamNote: 'Green dot = filed today. Lights: Turn up {a}/week green, {b} amber; LIVE {c} h/week green, {d} h amber. No income is shown here.',
      oH: 'Total outcome · whole team, telemarketers included', oAppt: 'Appt list', oTU: 'Turn up', oBook: 'Booking', oSigned: 'Signed', oSignedRM: 'Signed RM', oCancel: 'Cancelled',
      oSales: 'Sales total', oTele: 'Tele total', oAll: 'All total',
      oNote: 'Appt = 2026 appointments on the FCG APPT GROUP list (a joint entry counts once in the totals). Turn up = what they report in Wrap Up, counted from each person\'s first report. Booking, Signed, Cancelled = ERP 2026 project sales (Booking = signed + pending + cancelled; rent, subsale and other excluded; telemarketers have no ERP cases, so –).',
      mH: 'Felix master · whole team', mWho: 'Who', mCash: 'Cash YTD', mPace: 'Pace', mRank: 'Rank', mRule: 'Rule says', mGdv: 'GDV', mPend: 'Pending', mToday: 'Wrapped up today', mWk: 'This week', mApptR: 'Appt rep.', mApptL: 'Appt list', mTU: 'Turn up',
      mSum: 'Total', mTap: 'Tap a name to open that person\'s page', mFilled: 'Wrapped up today {a} of {b}', mAhead: 'ahead', mBehind: 'behind', mNote: 'Cash = own cases in ERP commission; pace = where each should be today at RM100K. GDV counts project sales only. Appt rep. = what they report in Wrap Up, Appt list = what the FCG APPT GROUP list shows. Telemarketers have no income target. Only you can see this page.',
      mGroup: 'Group commission {c} of RM10M', mHeads: '{n} heads', mPast: '{a} of {b} past RM100K', mPendAll: '{n} cases pending',
      codeH: 'FCG code', codeAttire: 'Attire', codeAttireS: '穿着', codePro: 'Professional', codeProS: '专业', codeChar: 'Character', codeCharS: '品德',
      cdH: 'Until New Year {y}', cdDays: 'days', cdNow: 'Happy New Year {y}', cdSub: 'The {y} season starts on 1 Jan', bdTitle: 'Notice board', bdMsg: 'Notice', bdTill: 'until', bdHol: 'Public holiday', bdBd: 'Birthday', bdToday: 'today', bdEst: 'date to be confirmed by the government', bdBdNote: 'Only you (admin) can see birthdays',
      wkH: 'Two cases a week', wkWd: 'Weekdays (Mon to Fri)', wkWe: 'Weekend (Sat, Sun)', wkOk: '✓ done', wkNo: 'none', wkWait: 'not yet', wkWeWait: 'weekend not here yet', wkNote: 'Direction: every agent, two cases a week, 1 on weekdays and 1 on the weekend. Counted as Booking by the ERP booking date, cancelled (Void) ones included, a joint case counts as 1 for each agent. Data read from ERP {e}; cases booked after that show up on the next read.', mmWk: 'This week weekdays', mmWk2: 'This week weekend',
      onList: 'On list {n}', monH: 'Booking · last month vs this month', monLast: 'Last month · {m}', monCur: 'This month · {m} (to {d})', monSub: 'converted this month {s} · cancelled {c}', monPend: 'Pending · every case not converted yet', monPendSub: '{c} cases (all months)', monNone: 'No cases in ERP for this month yet',
      monNote: 'Booking = cases booked in the month, cancelled (Void) ones included, joint cases split by share. Converted = cases converted this month, whatever month they were booked (date from the case log in ERP). Pending = every case not converted yet. From the ERP sales list (read {e}, newest case {l}). Project cases only.',
      bmH: 'Booking · last month vs this month · whole team', mmWho: 'Who', mmBook: 'Booking', mmRM: 'RM', mmSigned: 'Converted this month', mmPend: 'Pending (all)', mmCanc: 'Cancelled', mmTeam: 'Team total',
      mmNote: 'One row per person, joint cases split by share. Agents in ERP who are not one of these {n} people are not in the table. Telemarketers have no ERP cases, so –. Read {e}, newest case {l}.',
      totH: 'Totals · {y}', totAppt: 'Appointments · team list', totTU: 'Turn ups · from Wrap Up', totUp: '{n} still to come', totSince: 'since {d}', totNone: 'starts when you wrap up',
      totNote: 'Appointments = what the FCG APPT GROUP list shows under your name (first name in the bracket; joint entries count for each). Turn ups = what you report in Wrap Up. WhatsApp has no turn-up record after 7 Oct, so the count starts from Wrap Up.',
      notInRoster: '"{n}" is not in the FCG OS roster', hours: 'h',
      fcgH: 'FCG 2027 · the numbers we chase together', fcgHeads: '{n} heads', fcgHeadsT: 'target 100', fcgComm: 'Group commission', fcgCommT: 'target RM10M', fcgEach: 'RM100K cash each',
      fcgAt: '{n} of {m} agents past RM100K', fcgNow: 'Now: {h} heads · 2026 group commission {c} (ERP {d})', fcgShare: 'Your RM100K = {p}% of the group\'s RM10M',
      fcgStart: 'The 2027 season starts in {n} days; your 2026 numbers set your starting rank', fcgLive: '2027 season in progress',
      podH: 'My team · {n} people', podSub: 'Action and the goals they set themselves, nobody\'s income. The system flags nobody for you; whoever wrote a blocker is listed first, they are asking for you.',
      podFiled: 'Wrapped up today', podRed: 'Asked for help', podAppt: 'Appt this week', podTurn: 'Turn up this week', podBook: 'Booking this week',
      podNeed: 'These people asked for you', podAll: 'Everyone', podOk: 'OK', podVia: 'via {n}',
      podHelp: 'Asked for help', podGoal: 'Own goal: Appt {a} · Turn up {u} · LIVE {l}h · {o} off', podGoalDone: 'Done: Appt {a} · Turn up {u} · LIVE {l}h', podNoGoal: 'No own goal set this week', podGoals: 'Set a goal',
      p1Goal: 'Ask: you set {g} appointments this week, you are at {d}. Which step is hardest? Which part can I take?', p1NoGoal: 'Ask: how many appointments do you want this week? Set it in FCG OS and we go by your number.',
      hdH: 'Heads-up · only you see this', hdSub: 'Your own numbers talking, nobody chasing. Handle it within {n} days and it never reaches Felix\'s overview; Leaders get no red flags at all.',
      hdQuiet: '{n} days without a Wrap Up', hdQuietNever: 'No Wrap Up yet', hdNoAppt: 'No appointment yet this week', hdTurn: 'Booked but few turned up this week', hdNew: 'New-hire milestone "{m}" is past its day',
      hdIn: 'reaches the overview in {n} days', hdLate: 'in the overview · {n} days unattended', hdSince: 'since {d}',
      gH: 'My goals · set by me', gSub: 'You decide this week\'s numbers and your off days. The app only records "what you set vs what you did"; RM100K is FCG\'s reference line, not a quota.',
      gWeek: 'This week · Mon {a} to Sun {b}', gAppt: 'Appointments', gTurn: 'Turn ups', gLive: 'LIVE hours', gOff: 'Off days (tap)', gYear: 'What I want to earn in 2027', gYearPh: 'optional · only you see it',
      gNeed: 'That takes about {b} bookings ({m} a month): about {t} turn ups and {a} appointments a week', gNeedNote: 'Estimate: about RM{c} a booking. {x} turn ups per booking ({xs}), appointments per turn up: {y} ({ys}).', gSrc: { own: 'your records', team: 'team average', guess: 'assumed for now' },
      gPast: 'past {n} wk average {v}', gShort: 'Still short this week: {list} · {d} days left', gShortAll: 'Everything you set for this week is done ✓', gShortA: 'Appts {v}', gShortT: 'Turn ups {v}', gShortL: 'LIVE {v}h',
      gSave: 'Set it', gUpdate: 'Change', gSaved: 'Saved. You set this yourself.', gSetOn: 'set {t}', gNotSet: 'Not set for this week yet. Prefilled from last week; adjust and tap "Set it".', gFirst: 'First time: fill in what you want to do this week, then tap your off days.',
      gDone: 'done', gHist: 'Last 4 weeks · set vs done', gAll: 'all met', gPart: '{n}/3', gHit: '{n} weeks set, {h} fully met', gNoHist: '"Set vs done" appears after your first full week.', gOffShort: '{n} off', gOffPlanned: 'off (planned)',
      gNoApi: 'Goals open once Felix updates the API (new Apps Script version).', gOnlyOwn: 'Only the person can set their own goals.',
      pbH: 'How they do it · a week of the people who close', pbSub: 'Wrap Up numbers of the last 4 weeks ({a} to {b}), ranked by closes + SPA; by turn ups when nobody closed. Action only, nobody\'s income.',
      pbWho: 'Who', pbCloses: 'Closes+SPA', pbDays: 'Wrap Up days/wk', pbContacts: 'New contacts/day', pbAppt: 'Appt/wk', pbTurn: 'Turn up/wk', pbLive: 'LIVE h/wk', pbWafcg: 'WaFCG cleared', pbAvg: 'Team average', pbMe: 'You',
      pbNote: 'Wrap Up records LIVE hours, not the time of day. For the when and the how, ask the person: that is the best context there is.',
      fQuiet: 'No report', fNoAppt: 'No appt', fTurn: 'Low turn up', fBlock: 'Blocker',
      lastNever: 'Never filed a report', lastDays: 'Last report {d} ({n} days ago)', lastToday: 'Filed today', lastYst: 'Filed yesterday',
      weekLine: 'This week: Appt {a} · Turn up {u} · Booking {b}', blockLabel: 'Stuck on', oneH: '1-on-1 opener',
      p1Quiet: '{n} days without a Wrap Up. Ask first: how are you doing? Not a chase for the report.', p1Never: 'Has never filed a Wrap Up. Ask: was login smooth? What is the one thing you want to do first today?',
      p1NoAppt: 'No appointment yet this week. Ask: who on your list is easiest to book? Which step do you need me for?', p1Turn: 'Booked but few turned up. Ask: why did they not come? Did you reconfirm the day before?',
      p1Block: 'Open with this line: "{b}". Ask: which part can I take off you?', p1Ok: 'Numbers are fine. Ask: what are you proudest of this week? What do you want from me next week?',
      podEmpty: 'Nobody is under you in the roster yet. In the sheet tab "FCG OS 名单", set the 上线 (upline) column of your people to your name and they appear here.',
      podEmptyPre: 'You are {r}, so this page is your team. Nobody is under you yet. They show up here once they are.',
      msH: 'New-hire milestones · day {d} since joining', msAppt: 'First appointment', msTurnup: 'First turn up', msBooking: 'First Booking', msSpa: 'First SPA',
      msDone: 'Done on day {n}', msLate: 'Done on day {n} (late)', msOver: 'Due by day {d}, not yet', msLeft: 'Due by day {d}, {n} days left',
      msNote: 'This is a pace for new people, not an exam. If you are stuck, tell your Leader early.', cashNoteNew: 'You are in the new-hire period (joined {j}). No cash is expected in the first {lag} days because commission takes months to arrive. {left}After that the red tick runs at RM100K a year.',
      cashLeft: '{n} days until it starts. ', cashStarted: 'The red tick has started. ', fNew: 'New hire behind', tagNew: 'New · day {d}',
      p1New: 'New hire, day {d}, no {m} yet. Ask: which step are you stuck on? Who helps you do the first one?',
      coH: 'Company · look at this first', coSub: 'Only what needs you. Tap a row to jump to that person\'s team.',
      coNone: 'No exceptions for you today.', coRedH: 'People to talk to (who should talk to whom)', coRedLine: '{u} should talk to {n}', coRedYou: 'You should talk to {n}',
      coNoPod: 'No team members (Leaders not building a team)', coNoPodNote: 'A 100-person team is built by Leaders. A Leader with nobody under them is not growing the team.',
      coDrop: 'Rule says they drop a rank', coBehind: 'Cash under half the pace line · {n} people', coNew: 'New hires behind on milestones', coNewItem: 'Day {d} · no {m} yet',
      pipeH: 'Pipeline · whole team · project sales', pipeBook: 'Bookings', pipeSigned: 'SPA signed', pipePend: 'Pending', pipeCancel: 'Cancelled',
      pipeRate: 'Cancel rate {p}%', pipeRM: 'Pending RM {p}', pipeProj: 'Project', pipeCr: 'Cancel rate',
      pipeNote: 'The ERP Stage column is mostly blank, so this can only split Signed / Pending / Cancelled. It cannot show a deal stuck at loan or key-in. Cancel rate 30%+ is red. Rent, subsale and other ({n} cases) are left out.',
      pplH: 'People · whole team', pplHeads: '{a} of {b} people', pplActive: 'Filed a report this week', pplToday: 'Wrapped up today', pplRecruit: 'Recruit meetings week / month', pplCpl: 'Ads this month RM {c} per lead',
      pplLine: 'Line', pplHeadsCol: 'Heads', pplYear: 'Cash YTD', pplAt: 'Past 100K', pplAct: 'Active this week',
      pplTenure: 'Tenure: 0-3 mo {a} · 3-6 mo {b} · 6-12 mo {c} · 1 yr+ {d}',
      pplNoJoin: 'For retention, the new-hire pace line and milestones: fill column 12 (入职日, join date, e.g. 2026-03-01) in the sheet tab "FCG OS 名单". New hires\' red tick then starts 90 days after joining, and the tenure split and the list of new hires falling behind appear here.',
      ldrH: 'Leaders · are they building a team', ldrWho: 'Leader', ldrMem: 'People', ldrAt: 'Past 100K', ldrYear: 'Their cash YTD', ldrRed: 'Red',
      allH: 'Everyone in detail',
      podNoAdmin: 'This person has no team members.', podLegend: 'Dots = Wrap Up filed, Mon to Sun', sinceTag: 'via {n}'
    }
  };
  function t(k, vars) {
    var s = T[S.lang][k]; if (s === undefined) s = T.zh[k]; if (typeof s !== 'string') return s;
    return s.replace(/\{(\w+)\}/g, function (_, v) { return vars && v in vars ? vars[v] : ''; });
  }

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rm(n) { return 'RM ' + Math.round(n || 0).toLocaleString('en-MY'); }
  function rmS(n) {
    n = n || 0; var a = Math.abs(n);
    if (a >= 1e6) return 'RM ' + (Math.round(n / 1e4) / 100) + 'M';
    if (a >= 1e3) return 'RM ' + (Math.round(n / 100) / 10) + 'K';
    return rm(n);
  }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('en-MY'); }
  function n2(v) { return (Math.round((v || 0) * 100) / 100).toLocaleString('en-MY'); }
  function pct(p) { return Math.max(0, Math.min(100, Math.round((p || 0) * 1000) / 10)) + '%'; }
  function dmy(iso) { if (!iso) return ''; var p = iso.split('-'); return (+p[2]) + '/' + (+p[1]); }
  function niceDate(iso) {
    if (!iso) return '';
    var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), w = (d.getDay() + 6) % 7;
    if (S.lang === 'en') return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][w] + ' ' + d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + t('dowLong')[w];
  }
  /* motion: every switch animates (page, day toggle, view-as, login, sheet, toast, colour tone) */
  var TAB_ORDER = ['report', 'today', 'pod', 'team', 'master'];
  document.getElementById('tabs').setAttribute('data-ver', 'FCG OS v' + (CFG.VERSION || ''));
  var $ind = document.createElement('i'); $ind.className = 'tabind'; document.getElementById('tabs').appendChild($ind);
  var $sweep = document.createElement('div'); $sweep.id = 'sweep'; document.body.appendChild($sweep);
  function moveInd() {
    var on = document.querySelector('#tabs button.on'); if (!on) return;
    $ind.style.width = on.offsetWidth * .5 + 'px'; $ind.style.transform = 'translateX(' + (on.offsetLeft + on.offsetWidth * .25) + 'px)';
  }
  window.addEventListener('resize', moveInd);
  function sweepGo(dir) {
    $sweep.className = ''; void $sweep.offsetWidth; $sweep.className = 'go ' + (dir === 'l' ? 'rev' : 'fwd');
  }
  function animateIn(kind) {
    moveInd(); if (kind === 'r' || kind === 'l') sweepGo(kind);
    $view.setAttribute('data-anim', kind || 'f');
    $view.classList.remove('vin'); void $view.offsetWidth;
    Array.prototype.forEach.call($view.children, function (c, i) { c.style.setProperty('--i', Math.min(i, 9)); });
    $view.classList.add('vin');
  }
  function closeSheet(el) {
    if (!el.parentNode || el.classList.contains('out')) return;
    el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
  }
  function toast(msg) {
    var el = document.getElementById('toast'); el.hidden = true; void el.offsetWidth; el.textContent = msg; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.hidden = true; }, 2800);
  }
  function greet() { var h = new Date().getHours(); return t('greet')[h < 12 ? 0 : h < 18 ? 1 : 2]; }
  function bar(label, value, max, valText, tick, cls) {
    return '<div class="bar ' + (cls || '') + '"><div class="lbl">' + esc(label) + '</div><div class="trk"><div class="fil" style="width:' + pct(value / max) + '"></div>' +
      (tick != null ? '<div class="tick" style="left:' + pct(tick / max) + '"></div>' : '') + '</div><div class="val">' + valText + '</div></div>';
  }

  /* ---------- API ---------- */
  function getJSON(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (j.error) throw new Error(j.error); return j; }); }
  var api = {
    names: function () { return getJSON(API + '?action=names').then(function (j) { return j.names; }); },
    me: function (auth) {
      return getJSON(API + '?action=me&name=' + encodeURIComponent(auth.name) + '&pin=' + encodeURIComponent(auth.pin) + '&t=' + Date.now());
    },
    post: function (body) {
      body.name = S.auth.name; body.pin = S.auth.pin;
      /* text/plain avoids the CORS preflight Apps Script cannot answer */
      return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); }).then(function (j) { if (j.error) throw new Error(j.error); return j; });
    }
  };
  function rebuild() {
    var who = S.as || S.auth.name;
    var d = FCGCore.build(S.raw.tabs, who, S.raw.today);
    if (d.error) throw new Error(d.error === 'not_in_roster' ? t('notInRoster', { n: d.name }) : d.error);
    d.viewer = { name: S.auth.name, admin: !!S.raw.admin };
    S.data = d;
  }
  function reload() { return api.me(S.auth).then(function (raw) { S.raw = raw; rebuild(); render(); }); }

  /* ---------- language ---------- */
  var $lang = document.getElementById('lang');
  function paintLang() { $lang.textContent = S.lang === 'zh' ? 'EN' : '中'; }
  $lang.onclick = function () {
    S.lang = S.lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('fcgos.lang', S.lang); } catch (e) {}
    paintLang();
    if (S.data) render(); else showLogin();
  };
  paintLang();

  /* ---------- login ---------- */
  function showLogin(msg) {
    document.getElementById('top').hidden = true;
    document.getElementById('tabs').hidden = true;
    $view.innerHTML = '<div class="loading">' + t('loading') + '</div>';
    api.names().then(function (names) {
      names = names.slice().sort(function (p, q) { return p.localeCompare(q, 'en', { sensitivity: 'base', numeric: true }); });
      $view.innerHTML =
        '<div class="login"><div class="row between"><div class="big"><span class="gold">FCG</span> OS</div><button class="who" id="lang2" type="button">' + (S.lang === 'zh' ? 'EN' : '中') + '</button></div>' +
        '<p>' + t('tagline') + '</p>' +
        '<label>' + t('iam') + '</label><select id="lname" class="in"><option value="">' + t('pickName') + '</option>' +
        names.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('') + '</select>' +
        '<label>' + t('pin') + '</label><input id="lpin" class="in" inputmode="numeric" pattern="[0-9]*" maxlength="4" type="password" autocomplete="one-time-code">' +
        '<div class="err" id="lerr">' + esc(msg || '') + '</div>' +
        '<button class="primary" id="lgo" type="button">' + t('enter') + '</button>' +
        '<div class="note" style="text-align:center;margin-top:18px">' + t('iosTip') + '</div></div>';
      document.getElementById('lang2').onclick = $lang.onclick;
      animateIn('f');
      var last = null; try { last = JSON.parse(localStorage.getItem('fcgos.last')); } catch (e) {}
      if (last && names.indexOf(last) >= 0) document.getElementById('lname').value = last;
      function go() {
        var n = document.getElementById('lname').value, p = document.getElementById('lpin').value.trim();
        if (!n || p.length !== 4) { document.getElementById('lerr').textContent = t('needPin'); return; }
        var b = document.getElementById('lgo'); b.disabled = true; b.textContent = t('loading');
        S.auth = { name: n, pin: p }; S.as = null;
        reload().then(function () { localStorage.setItem('fcgos.auth', JSON.stringify(S.auth)); localStorage.setItem('fcgos.last', JSON.stringify(n)); })
          .catch(function (e) { S.auth = null; showLogin(e.message); });
      }
      document.getElementById('lgo').onclick = go;
      document.getElementById('lpin').onkeydown = function (e) { if (e.key === 'Enter') go(); };
    }).catch(function (e) { $view.innerHTML = '<div class="empty">' + t('cantConnect') + esc(e.message) + '<br><button class="ghost" onclick="location.reload()" style="margin-top:10px">' + t('retry') + '</button></div>'; });
  }

  /* ---------- shell ---------- */
  function render() {
    var d = S.data;
    document.getElementById('top').hidden = false;
    document.getElementById('tabs').hidden = false;
    document.getElementById('who').textContent = d.viewer.name + (d.viewer.admin ? ' · ' + t('admin') : '');
    var showPod = d.viewer.admin || d.isLeader;
    if (S.tab === 'master' && !d.viewer.admin) S.tab = 'today';
    if (S.tab === 'pod' && !showPod) S.tab = 'today';
    document.getElementById('app').classList.toggle('wide', S.tab === 'master');
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
      b.classList.toggle('on', b.dataset.tab === S.tab); b.querySelector('span').textContent = t('tabs')[b.dataset.tab];
      if (b.dataset.tab === 'master') b.style.display = d.viewer.admin ? '' : 'none';
      if (b.dataset.tab === 'pod') b.style.display = showPod ? '' : 'none';
    });
    var html = countdownHtml(d, S.tab !== 'today');
    if (d.viewer.admin && S.tab !== 'master') {
      html += '<div class="asbar"><span>' + t('viewAs') + '</span><select id="asPick" class="in">' + d.rosterNames.map(function (n) {
        return '<option' + (n === d.me.name ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></div>';
    }
    html += { today: vToday, report: vReport, pod: vPod, team: vTeam, master: vMaster }[S.tab](d);
    $view.innerHTML = html;
    var pick = document.getElementById('asPick');
    if (pick) pick.onchange = function () { S.as = pick.value === S.auth.name ? null : pick.value; S.form = null; rebuild(); render(); };
    bind[S.tab] && bind[S.tab](d);
    Array.prototype.forEach.call($view.querySelectorAll('[data-count]'), function (el) {
      var to = +el.getAttribute('data-count'), t0 = null;
      if (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      el.textContent = '0';
      requestAnimationFrame(function step(ts) { t0 = t0 || ts; var p = Math.min(1, (ts - t0) / 1100); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); });
    });
    animateIn(S.anim); S.anim = 'f';
    /* 2.18: a tap inside the 收工 page (chips, result buttons) re-renders in place; only a tab change or reload goes back to the top */
    if (S.keepScroll) { var sy = S.keepScroll; S.keepScroll = 0; window.scrollTo(0, sy); } else window.scrollTo(0, 0);
  }
  function rerender() { S.keepScroll = window.scrollY || 1; render(); }
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.onclick = function () { go(b.dataset.tab); }; });
  /* ---------- colour tones ---------- */
  var THEMES = [
    { id: 'gold', zh: '黑金（现在）', en: 'Black gold (now)', c: ['#0E0E0E', '#181715', '#D4A030'], tc: '#0E0E0E' },
    { id: 'midnight', zh: '午夜蓝', en: 'Midnight blue', c: ['#0A1020', '#121A2E', '#4DA3FF'], tc: '#0A1020' },
    { id: 'emerald', zh: '祖母绿', en: 'Emerald', c: ['#08130F', '#0F1D17', '#2FD08A'], tc: '#08130F' },
    { id: 'violet', zh: '皇家紫', en: 'Royal violet', c: ['#100B1C', '#181229', '#A78BFA'], tc: '#100B1C' },
    { id: 'coral', zh: '石墨珊瑚', en: 'Graphite coral', c: ['#121212', '#1C1C1E', '#FF6B4A'], tc: '#121212' },
    { id: 'ivory', zh: '象牙白金（浅色）', en: 'Ivory gold (light)', c: ['#F6F2EA', '#FFFFFF', '#B7791F'], tc: '#F6F2EA' },
    { id: 'ios', zh: 'iOS 白蓝（浅色）', en: 'iOS white blue (light)', c: ['#F2F2F7', '#FFFFFF', '#0A84FF'], tc: '#F2F2F7' }
  ];
  function applyTheme(id) {
    var th = THEMES.filter(function (x) { return x.id === id; })[0] || THEMES[0];
    var rt = document.documentElement; if (applyTheme.ready) { rt.classList.add('theming'); clearTimeout(applyTheme._t); applyTheme._t = setTimeout(function () { rt.classList.remove('theming'); }, 650); }
    document.documentElement.setAttribute('data-theme', th.id);
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', th.tc);
    try { localStorage.setItem('fcgos.theme', th.id); } catch (e) {}
    return th.id;
  }
  var curTheme = 'gold'; try { curTheme = localStorage.getItem('fcgos.theme') || 'gold'; } catch (e) {}
  curTheme = applyTheme(curTheme); applyTheme.ready = true;
  function openThemes() {
    var el = document.createElement('div'); el.className = 'sheet';
    function draw() {
      el.innerHTML = '<div><h3>' + (S.lang === 'en' ? 'Colour tone' : '选配色') + '</h3><div class="sub">' + (S.lang === 'en' ? 'Tap one, the whole app changes. Your choice is kept on this phone.' : '点一个，整个 App 马上换。只存在你这部手机。') + '</div>' +
        THEMES.map(function (x) {
          return '<button type="button" class="sw ' + (x.id === curTheme ? 'on' : '') + '" data-t="' + x.id + '"><span class="dots">' + x.c.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span><b>' + x[S.lang === 'en' ? 'en' : 'zh'] + '</b>' + (x.id === curTheme ? '<span class="tick">✓</span>' : '') + '</button>';
        }).join('') + '</div>';
      Array.prototype.forEach.call(el.querySelectorAll('.sw'), function (b) { b.onclick = function (ev) { ev.stopPropagation(); curTheme = applyTheme(b.dataset.t); draw(); }; });
    }
    el.onclick = function (ev) { if (ev.target === el) closeSheet(el); };
    draw(); document.body.appendChild(el);
  }
  document.getElementById('themeBtn').onclick = openThemes;
  document.getElementById('who').onclick = function () {
    if (confirm(t('logout', { n: S.auth.name }))) { localStorage.removeItem('fcgos.auth'); S.auth = null; S.data = null; S.raw = null; S.as = null; showLogin(); }
  };
  function go(tab) { S.anim = tab === S.tab ? 'f' : TAB_ORDER.indexOf(tab) > TAB_ORDER.indexOf(S.tab) ? 'r' : 'l'; S.tab = tab; if (tab === 'report') S.form = null; render(); }

  /* ---------- 今日 = my page ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monName(key) { var m = +key.slice(5, 7); return S.lang === 'en' ? MON[m - 1] : m + '月'; }
  function monSub(o) { return t('monSub', { s: n2(o.signedN), c: n2(o.cancN) }); }
  function tile(k, v, sub, cls) { return '<div class="tile"><div class="k">' + k + '</div><div class="v ' + (cls || '') + '">' + v + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>'; }
  /* count down to New Year (= the 2027 season start). Gone after 1 Jan. */
  function countdownHtml(d, slim) {
    var target = d.ladderStart || '2027-01-01', y = target.slice(0, 4);
    var n = Math.round((new Date(target + 'T00:00:00') - new Date(d.today + 'T00:00:00')) / 86400000);
    if (n < 0) return '';
    var f = function (k) { return t(k, { y: y }); };
    if (n === 0) return '<div class="card cd cd0"><div class="cdbig">' + f('cdNow') + '</div></div>';
    return '<div class="card cd' + (slim ? ' s' : '') + '"><div class="cdnum" data-count="' + n + '">' + n + '</div><div><div class="cdh">' + f('cdH') + '</div><div class="sub">' + f('cdSub') + '</div></div><div class="cdu">' + t('cdDays') + '</div></div>';
  }
  /* notice board: only the items of THIS week; nothing to show = no card at all */
  function boardHtml(d) {
    var items = [], dow = FCGCore.isoOf ? new Date(d.today + 'T00:00:00').getDay() : 1, mon = FCGCore.addDays(d.today, -((dow + 6) % 7)), wk = [], i;
    for (i = 0; i < 7; i++) wk.push(FCGCore.addDays(mon, i));
    (d.notices || []).forEach(function (n) { items.push({ tag: t('bdMsg'), name: esc(n.text), days: [], msg: true, till: n.to !== n.from ? n.to : '' }); });
    var seen = {};
    (window.FCG_HOLIDAYS || []).forEach(function (h) {
      if (wk.indexOf(h.d) < 0) return;
      var g = seen[h.zh]; if (!g) { g = seen[h.zh] = { tag: t('bdHol'), name: S.lang === 'en' ? h.en : h.zh, days: [], est: !!h.est, hol: true }; items.push(g); }
      g.days.push(h.d);
    });
    if (d.viewer.admin) (d.birthdays || []).forEach(function (b) {
      items.push({ tag: t('bdBd'), name: esc(b.name), days: [b.date], today: b.today, bd: true });
    });
    if (!items.length) return '';
    return '<div class="card board"><div class="k gold">' + t('bdTitle') + '</div>' + items.map(function (it) {
      var when = it.msg ? (it.till ? t('bdTill') + ' ' + niceDate(it.till) : '') : it.days.map(niceDate).join(' / ');
      return '<div class="bi' + (it.today ? ' now' : '') + '"><span class="pill ' + (it.bd ? 'bd' : it.msg ? 'msg' : 'hol') + '">' + it.tag + '</span><div><b>' + it.name + '</b>' +
        (it.today ? ' <em>' + t('bdToday') + '</em>' : '') + (when || it.est ? '<div class="sub">' + when + (it.est ? ' · ' + t('bdEst') : '') + '</div>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function vToday(d) {
    var me = d.me, a = d.act, tr = d.todayReport, tm = me.role === 'tm', noLive = tm && me.name !== 'Pavi';
    var out = boardHtml(d) + '<div class="card"><div class="hello">' + greet() + (S.lang === 'zh' ? '，' : ', ') + esc(me.name) + '</div><div class="sub">' +
      '<span class="pill">' + esc(me.rankNow) + '</span> ' + (me.upline ? t('upline', { n: esc(me.upline) }) : t('groupHead')) + ' · ' + niceDate(d.today) +
      (d.streak ? ' · ' + t('streak', { n: d.streak }) : '') + '</div></div>';
    out += headsUpHtml(d);
    out += lapsCard(me.name);

    var fc = d.fcg;
    out += '<div class="card fcg"><div class="k gold">' + t('fcgH') + '</div>' +
      '<div class="grid3" style="margin-top:8px">' +
      '<div class="tile"><div class="k">' + t('fcgHeadsT') + '</div><div class="v">' + t('fcgHeads', { n: fc.heads }) + '</div><div class="mini"><i style="width:' + pct(fc.headsPct) + '"></i></div></div>' +
      '<div class="tile"><div class="k">' + t('fcgComm') + ' · ' + t('fcgCommT') + '</div><div class="v">' + rmS(fc.comm2026) + '</div><div class="mini"><i style="width:' + pct(fc.groupPct) + '"></i></div></div>' +
      '<div class="tile"><div class="k">' + t('fcgEach') + '</div><div class="v">' + fc.at100k + ' / ' + fc.salesHeads + '</div><div class="mini"><i style="width:' + pct(fc.salesHeads ? fc.at100k / fc.salesHeads : 0) + '"></i></div></div></div>' +
      '<div class="sub" style="margin-top:8px">' + t('fcgAt', { n: fc.at100k, m: fc.salesHeads }) + ' · ' + (tm ? '' : t('fcgShare', { p: fc.myShare }) + ' · ') +
      (fc.year2027 ? t('fcgLive') : t('fcgStart', { n: fc.daysToStart })) + '</div>' +
      '</div>';

    out += tr
      ? '<div class="card cta done"><div><b>' + t('ctaDoneT') + '</b><span>' + t('ctaDoneS', { t: esc(tr.ts.slice(11, 16) || '') }) + '</span></div><button class="ghost" data-go="report">' + t('ctaEdit') + '</button></div>'
      : '<div class="card cta"><div><b>' + t('ctaT') + '</b><span>' + t('ctaS') + '</span></div><button class="go" data-go="report">' + t('ctaGo') + '</button></div>';

    if (d.doFirst) out += '<div class="card first"><div class="k">' + t('first') + '</div><div>' +
      (d.doFirst.kind === 'convert' ? t('firstConvert', { p: esc(d.doFirst.project), n: n2(d.doFirst.pending) }) : t('firstBook')) + '</div></div>';

    var liveSub = function (x) { return noLive ? '' : t('leadsShort', { n: x.liveLeads }); };
    out += '<h2>' + t('today') + ' · ' + niceDate(d.today) + ' · ' + (a.today.filled ? '<span class="green">' + t('filled') + '</span>' : '<span class="muted">' + t('notFilled') + '</span>') + '</h2>';
    out += '<div class="card"><div class="grid4">' +
      (tm ? '' : tile(t('kBooking'), a.today.booking)) + tile(t('kAppt'), a.today.appt) + tile(t('kTurnup'), a.today.turnup) +
      (noLive ? tile(t('kLeads'), a.today.leads) : tile(t('kLive'), n1(a.today.live) + '<small> h</small>', liveSub(a.today))) +
      (tm && !noLive ? tile(t('kLeads'), a.today.leads) : '') + '</div></div>';

    var th = d.thresholds;
    out += '<h2>' + t('week') + ' · ' + t('weekRange', { a: dmy(a.mon), b: dmy(a.sun) }) + '</h2><div class="card">';
    out += '<div class="grid4">' +
      (tm ? '' : tile(t('kBooking'), a.week.booking, t('avg4', { n: n1(a.avg4.booking) }))) +
      tile(t('kAppt'), a.week.appt, t('avg4', { n: n1(a.avg4.appt) }) + (d.totals.hasList ? '<br>' + t('onList', { n: d.totals.apptWeek }) : '')) +
      tile(t('kTurnup'), a.week.turnup, t('avg4', { n: n1(a.avg4.turnup) }), a.week.turnupLight) +
      (noLive ? tile(t('kLeads'), a.week.leads, t('avg4', { n: n1(a.avg4.leads) })) : tile(t('kLive'), n1(a.week.live) + '<small> h</small>', t('avg4', { n: n1(a.avg4.live) }) + '<br>' + liveSub(a.week), a.week.liveLight)) +
      (tm && !noLive ? tile(t('kLeads'), a.week.leads, t('avg4', { n: n1(a.avg4.leads) })) : '') + '</div>';
    if (!noLive) {
      out += '<div class="bars" style="margin-top:12px">' + bar(t('liveBar', { n: th.live[0] }), a.week.live, th.live[0],
        n1(a.week.live) + ' / ' + th.live[0] + ' h · ' + (a.week.live >= th.live[0] ? '<span class="green">' + t('liveDone') + '</span>' : t('liveGap', { n: n1(th.live[0] - a.week.live) })), th.live[1]) + '</div>';
    }
    out += '<div class="strip">' + a.days.map(function (x, i) {
      var c = x.future ? 'future' : x.filled ? 'filled' : 'missing';
      return '<div class="d ' + c + (x.isToday ? ' today' : '') + (x.planned || (x.future && d.goals && d.goals.cur && d.goals.cur.off.indexOf(x.date) >= 0) ? ' planned' : '') + '"><span class="w">' + t('dow')[i] + '</span><span class="dot"></span><span class="n">' + dmy(x.date).split('/')[0] + '</span></div>';
    }).join('') + '</div>';
    out += '<div class="legend"><span class="dot filled"></span> ' + t('lgFilled') + ' <span class="dot missing"></span> ' + t('lgMissing') + ' <span class="dot future"></span> ' + t('lgFuture') + ' · ' + t('ribaoDays', { a: a.week.days, b: 7 }) + '</div>';
    out += '<div class="swipe"><table class="tbl wide-sm"><thead><tr><th>' + t('thDay') + '</th><th>' + t('thRibao') + '</th>' + (tm ? '' : '<th>' + t('thBooking') + '</th>') + '<th>' + t('thAppt') + '</th><th>' + t('thTurnup') + '</th>' +
      (noLive ? '' : '<th>' + t('thLive') + '</th><th>' + t('thLiveLeads') + '</th>') + '</tr></thead><tbody>' +
      a.days.map(function (x, i) {
        var lbl = t('dowLong')[i] + ' ' + dmy(x.date);
        if (x.future) return '<tr class="future"><td>' + lbl + '</td><td colspan="6"></td></tr>';
        return '<tr' + (x.isToday ? ' class="today"' : '') + '><td>' + lbl + (x.isToday ? t('isToday') : '') + '</td>' +
          '<td>' + (x.off ? '<span class="green">' + t(x.planned ? 'gOffPlanned' : 'lgOff') + '</span>' : x.filled ? '<span class="green">' + t('lgFilled') + '</span>' : '<span class="red">' + t('lgMissing') + '</span>') + '</td>' + (tm ? '' : '<td>' + x.booking + '</td>') + '<td>' + x.appt + '</td><td>' + x.turnup + '</td>' +
          (noLive ? '' : '<td>' + n1(x.live) + '</td><td>' + x.liveLeads + '</td>') + '</tr>';
      }).join('') + '</tbody></table></div>';
    out += '<div class="note">' + t('weekNote') + '</div></div>';
    out += goalsHtml(d, noLive);

    if (!tm && d.weekCases) {
      var wk = d.weekCases;
      var wkTile = function (label, n, over, notYet) {
        var st = n >= wk.target ? '<span class="green">' + t('wkOk') + '</span>' : notYet ? t('wkWeWait') : over ? '<span class="red">' + t('wkNo') + '</span>' : t('wkWait');
        return tile(label, n + ' / ' + wk.target, st, n >= wk.target ? 'green' : '');
      };
      out += '<h2>' + t('wkH') + '</h2><div class="card"><div class="grid2">' + wkTile(t('wkWd'), wk.wd, wk.wdOver, false) + wkTile(t('wkWe'), wk.we, wk.weOver, !wk.weStarted) + '</div>' +
        '<div class="note">' + t('wkNote', { e: esc(wk.erpDate || '–') }) + '</div></div>';
    }
    if (!tm && d.months) {
      var mo = d.months, lc = mo.lastCase ? dmy(mo.lastCase) : '–';
      out += '<h2>' + t('monH') + '</h2><div class="card">';
      if (!mo.has) out += '<div class="note">' + t('monNone') + '</div>';
      else out += '<div class="grid2">' +
        tile(t('monLast', { m: monName(mo.prevKey) }), n2(mo.prev.n), rm(mo.prev.rm) + '<br>' + monSub(mo.prev)) +
        tile(t('monCur', { m: monName(mo.curKey), d: dmy(d.today) }), n2(mo.cur.n), rm(mo.cur.rm) + '<br>' + monSub(mo.cur)) + '</div>' +
        '<div class="grid2">' + tile(t('monPend'), n2(mo.pend.n), rm(mo.pend.rm) + '<br>' + t('monPendSub', { c: mo.pend.cases })) + '</div>' +
        '<div class="note">' + t('monNote', { e: esc(mo.erpDate || '–'), l: lc }) + '</div>';
      out += '</div>';
    }
    var tt = d.totals;
    out += '<h2>' + t('totH', { y: d.today.slice(0, 4) }) + '</h2><div class="card"><div class="grid2">' +
      tile(t('totAppt'), tt.hasList ? tt.apptYear : '–', tt.apptUpcoming ? t('totUp', { n: tt.apptUpcoming }) : '') +
      tile(t('totTU'), tt.turnupYear, tt.turnupSince ? t('totSince', { d: dmy(tt.turnupSince) }) : t('totNone')) + '</div>' +
      '<div class="note">' + t('totNote') + '</div></div>';

    if (tm) { out += '<div class="note" style="text-align:center">' + t('tmNote', { live: noLive ? '' : t('tmLive') }) + '</div>'; return out; }

    var m = d.money, rp = d.ramp;
    if (rp && rp.showMs && rp.milestones.length) {
      out += '<h2>' + t('msH', { d: rp.tenure }) + '</h2><div class="card">' + rp.milestones.map(function (x) {
        var st = x.done ? (x.late ? 'warn' : 'ok') : x.overdue ? 'bad' : '', ic = x.done ? '✓' : x.overdue ? '!' : '○';
        var sub = x.done ? t(x.late ? 'msLate' : 'msDone', { n: x.doneDay }) : x.overdue ? t('msOver', { d: x.day }) : t('msLeft', { d: x.day, n: x.left });
        return '<div class="msr ' + st + '"><span class="msi">' + ic + '</span><span><b>' + t('ms' + x.key.charAt(0).toUpperCase() + x.key.slice(1)) + '</b><br><small>' + sub + '</small></span></div>';
      }).join('') + '<div class="note">' + t('msNote') + '</div></div>';
    }
    out += '<h2>' + t('cashH') + '</h2><div class="card"><div class="big">' + rm(m.year) + '</div>' +
      '<div class="bars">' + bar('RM100K', m.year, m.target, (m.ahead ? '<span class="green">' + t('ahead') + '</span> ' : '<span class="red">' + t('behind') + '</span> ') + rm(m.diff), m.pace) + '</div>' +
      '<div class="note">' + (rp && rp.isNew ? t('cashNoteNew', { j: dmy(rp.join), lag: rp.lagDays, left: rp.lagLeft > 0 ? t('cashLeft', { n: rp.lagLeft }) : t('cashStarted') }) : t('cashNote')) + '</div></div>';

    var rk = d.rank;
    out += '<h2>' + t('rankH') + '</h2><div class="card"><div class="bars">' + rk.bars.map(function (b) {
      return bar(t('rankBar')[b.key], b.value, b.max, b.done ? '<span class="green">✓ ' + rm(b.value) + '</span>' : rm(b.value), null, b.done ? 'done' : '');
    }).join('') + '</div>' +
      '<div class="rule">' + (rk.locked && !rk.up ? '<b class="gold">' + esc(me.rankNow) + '</b> · ' + t('noDrop') : t('ruleSays') + '<b class="gold">' + esc(rk.rule) + '</b>' + (rk.drops ? ' <span class="pill r">' + t('lowerThan', { r: esc(me.rankNow) }) + '</span>' : '')) +
      (rk.gap && !(rk.locked && rk.gapTo === 'Pre leader') ? ' · ' + t('gapTo', { rm: rm(rk.gap), r: rk.gapTo }) : '') + '</div>' +
      '<div class="note">' + t(rk.locked ? 'rankNoteLocked' : 'rankNote') + '</div></div>';

    var g = d.gdv;
    out += '<h2>' + t('gdvH') + '</h2><div class="card"><div class="big">' + rm(g.value) + '</div><div class="sub">' + t('gdvSub', { a: n2(g.cases), b: n2(g.pendingCases) }) + ' · ' +
      (g.next ? t('gdvNext', { l: t('gdvLabel')[g.next.label], rm: rmS(g.next.gap) }) : t('gdvAll')) + '</div>' +
      '<div class="bars" style="margin-top:10px">' + g.ladder.map(function (x) {
        return bar(rmS(x.rm).replace('RM ', '') + ' ' + t('gdvLabel')[x.label], x.pct, 1, x.done ? '<span class="green">' + t('done') + '</span>' : t('toGo', { rm: rmS(x.gap) }), null, x.done ? 'done' : x.next ? 'next' : '');
      }).join('') + '</div><div class="note">' + t('gdvNote') + '</div></div>';

    var prow = function (p, cls) {
      return '<tr class="' + (cls || '') + '"><td>' + (p.total ? t('pSum') : esc(p.project)) + '</td><td><b>' + n2(p.totalN) + '</b></td><td>' + rmS(p.totalRM) + '</td><td class="g">' + n2(p.convertN) + '</td><td class="g">' + rmS(p.convertRM) + '</td>' +
        '<td>' + n2(p.pendingN) + '</td><td>' + rmS(p.pendingRM) + '</td><td class="r">' + n2(p.cancelN) + '</td><td class="r">' + rmS(p.cancelRM) + '</td></tr>';
    };
    out += '<h2>' + t('projH', { d: esc(me.erpDate) }) + '</h2><div class="card">' + (d.projects.length ?
      '<div class="swipe"><table class="tbl wide"><thead><tr><th>' + t('pProject') + '</th><th>' + t('pTotal') + '</th><th>' + t('pTotalRM') + '</th><th class="g">' + t('pSigned') + '</th><th class="g">' + t('pSignedRM') + '</th><th>' + t('pPending') + '</th><th>' + t('pPendingRM') + '</th><th class="r">' + t('pCancel') + '</th><th class="r">' + t('pCancelRM') + '</th></tr></thead><tbody>' +
      d.projects.map(function (p) { return prow(p); }).join('') + prow(d.projectTotal, 'total') + '</tbody></table></div><div class="hint">' + t('swipe') + '</div>' : '<div class="empty">' + t('noProj') + '</div>') +
      (d.otherSales && d.otherSales.convertN ? '<div class="note">' + t('otherNote', { n: n2(d.otherSales.convertN), rm: rmS(d.otherSales.convertRM) }) + '</div>' : '') +
      '<div class="note">' + t('projNote') + '</div></div>';
    out += '<h2>' + t('codeH') + '</h2><div class="card"><div class="grid2">' + tile(t('codeChar'), '', t('codeCharS')) + tile(t('codePro'), '', t('codeProS')) + '</div><div class="grid2">' + tile(t('codeAttire'), '', t('codeAttireS')) + '</div></div>';
    return out;
  }
  function capKey(k) { return 'ms' + k.charAt(0).toUpperCase() + k.slice(1); }
  /* ---------- heads-up: my own gaps, nobody else's business (19 Dec 2026) ---------- */
  function headsUpHtml(d) {
    if (!d.myFlags || !d.myFlags.length) return '';
    return '<div class="card hd"><div class="k gold">' + t('hdH') + '</div><div class="sub">' + t('hdSub', { n: d.flagDelay }) + '</div>' + d.myFlags.map(function (f) {
      var what = f.key === 'quiet' ? (f.detail === null ? t('hdQuietNever') : t('hdQuiet', { n: f.detail })) : f.key === 'noAppt' ? t('hdNoAppt') : f.key === 'lowTurnup' ? t('hdTurn') : t('hdNew', { m: t(capKey(f.detail || 'appt')) });
      var when = f.late ? '<span class="red">' + t('hdLate', { n: f.daysOn }) + '</span>' : t('hdIn', { n: f.leaderIn });
      return '<div class="hdi"><b>' + what + '</b><small>' + when + (f.since && f.since !== d.today ? ' · ' + t('hdSince', { d: dmy(f.since) }) : '') + '</small></div>';
    }).join('') + '</div>';
  }
  /* ---------- my goals: set by me, recorded as set vs done (19 Dec 2026) ---------- */
  function needHtml(d, yearRM) {
    var r = d.rates, n = r && FCGCore.weeklyNeed(yearRM, r);
    if (!n) return '';
    return '<b>' + t('gNeed', { b: n.bookings, m: n1(n.perMonth), t: n.turnups, a: n.appts }) + '</b><small>' +
      t('gNeedNote', { c: r.perBooking.toLocaleString('en-US'), x: n1(r.tpb.v), xs: t('gSrc')[r.tpb.src], y: n1(r.apt.v), ys: t('gSrc')[r.apt.src] }) + '</small>';
  }
  function goalsHtml(d, noLive) {
    var g = d.goals, out = '<h2>' + t('gH') + '</h2>';
    if (!g.enabled) return out + '<div class="card"><div class="note">' + t('gNoApi') + '</div></div>';
    var own = !(d.viewer.admin && S.as && S.as !== d.viewer.name), tm = d.me.role === 'tm';
    if (!S.goal || S.goal.monday !== g.monday || S.goal.who !== d.me.name) {
      var p = g.prefill, off = {}; if (g.cur) g.cur.off.forEach(function (x) { off[x] = 1; });
      S.goal = { who: d.me.name, monday: g.monday, appts: p ? p.appts : 0, turnups: p ? p.turnups : 0, live: p ? p.live : 0, off: off, yearRM: g.cur ? g.cur.yearRM : (p ? p.yearRM : 0) };
    }
    var f = S.goal, days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return FCGCore.addDays(g.monday, i); });
    out += '<div class="card goals"><div class="sub">' + t('gSub') + '</div>';
    out += '<div class="note" style="margin:8px 0 4px">' + t('gWeek', { a: dmy(g.monday), b: dmy(days[6]) }) + ' · ' + (g.cur ? '<span class="green">' + t('gSetOn', { t: esc((g.cur.ts || '').slice(5, 16)) }) + '</span>' : g.prefill ? t('gNotSet') : t('gFirst')) + '</div>';
    if (own) {
      var gs = function (k, label, step) {
        return '<div class="field"><label>' + label + (g.past ? '<small>' + t('gPast', { n: g.past.weeks, v: n1(g.past[k]) }) + '</small>' : '') + '</label><div class="step"><button type="button" data-gk="' + k + '" data-d="-' + step + '">−</button><output id="g_' + k + '">' + f[k] + '</output><button type="button" data-gk="' + k + '" data-d="' + step + '">+</button></div></div>';
      };
      out += gs('appts', t('gAppt'), 1) + gs('turnups', t('gTurn'), 1) + (noLive ? '' : gs('live', t('gLive'), 1));
      out += '<div class="field" style="display:block"><label>' + t('gOff') + '</label><div class="gchips">' + days.map(function (x, i) {
        return '<button type="button" data-goff="' + x + '" class="' + (f.off[x] ? 'on' : '') + '">' + t('dow')[i] + '<small>' + dmy(x).split('/')[0] + '</small></button>';
      }).join('') + '</div></div>';
      if (!tm) out += '<div class="field"><label>' + t('gYear') + '<small>' + t('gYearPh') + '</small></label><input id="gyear" class="in small" inputmode="numeric" placeholder="RM" value="' + (f.yearRM || '') + '"></div><div id="gneed" class="gneed">' + needHtml(d, f.yearRM) + '</div>';
      out += '<button class="primary" id="gsave" type="button">' + (g.cur ? t('gUpdate') : t('gSave')) + '</button>';
    } else if (g.cur) {
      out += '<div class="note">' + t('podGoal', { a: g.cur.appts, u: g.cur.turnups, l: n1(g.cur.live), o: g.offThisWeek.length }) + '</div>';
    } else out += '<div class="note">' + t('gOnlyOwn') + '</div>';
    if (g.cur && g.now) {
      var row = function (label, done, goal) { return goal > 0 ? bar(label, done, goal, n1(done) + ' / ' + n1(goal) + (done >= goal ? ' <span class="green">✓</span>' : '')) : ''; };
      out += '<div class="bars" style="margin-top:12px">' + row(t('gAppt'), g.now.appts, g.cur.appts) + row(t('gTurn'), g.now.turnups, g.cur.turnups) + (noLive ? '' : row(t('gLive'), g.now.live, g.cur.live)) + '</div>';
      if (own && g.gap && g.gap.any) {
        var short = [['gShortA', g.gap.appts], ['gShortT', g.gap.turnups], ['gShortL', noLive ? 0 : g.gap.live]].filter(function (x) { return x[1] > 0; });
        out += '<div class="gshort">' + (short.length ? t('gShort', { list: short.map(function (x) { return t(x[0], { v: n1(x[1]) }); }).join(' · '), d: g.gap.daysLeft }) : '<span class="green">' + t('gShortAll') + '</span>') + '</div>';
      }
    }
    out += '</div>';
    out += '<div class="card"><div class="k gold">' + t('gHist') + '</div>' + (g.weeks.length ? '<div class="sub">' + t('gHit', { n: g.weeks.length, h: g.hitWeeks }) + '</div>' + g.weeks.map(function (w) {
      var n = (w.met.appts ? 1 : 0) + (w.met.turnups ? 1 : 0) + (w.met.live ? 1 : 0);
      var cell = function (label, done, goal, ok) { return '<span class="' + (ok ? 'green' : '') + '">' + label + ' ' + n1(done) + '/' + n1(goal) + '</span>'; };
      return '<div class="gw"><b>' + dmy(w.monday) + '</b> <span class="pill ' + (w.all ? 'g' : 'y') + '">' + (w.all ? t('gAll') : t('gPart', { n: n })) + '</span><div class="sub">' +
        cell(t('gAppt'), w.done.appts, w.goal.appts, w.met.appts) + ' · ' + cell(t('gTurn'), w.done.turnups, w.goal.turnups, w.met.turnups) + (noLive ? '' : ' · ' + cell(t('gLive'), w.done.live, w.goal.live, w.met.live)) +
        (w.goal.off.length ? ' · ' + t('gOffShort', { n: w.goal.off.length }) : '') + '</div></div>';
    }).join('') : '<div class="note">' + t('gNoHist') + '</div>') + '</div>';
    return out;
  }
  function bind_laps() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-laps]'), function (b) { b.onclick = function () { S.laps = b.dataset.laps; rerender(); }; });
  }
  function bind_today() {
    bind_laps();
    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) { b.onclick = function () { go(b.dataset.go); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-gk]'), function (b) {
      b.onclick = function () { var k = b.dataset.gk, v = Math.max(0, Math.round((S.goal[k] + parseFloat(b.dataset.d)) * 10) / 10); S.goal[k] = v; document.getElementById('g_' + k).textContent = v; };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-goff]'), function (b) {
      b.onclick = function () { var x = b.dataset.goff; if (S.goal.off[x]) delete S.goal.off[x]; else S.goal.off[x] = 1; b.classList.toggle('on', !!S.goal.off[x]); };
    });
    var gy = document.getElementById('gyear');
    if (gy) gy.oninput = function () { S.goal.yearRM = parseFloat(gy.value.replace(/[^0-9.]/g, '')) || 0; document.getElementById('gneed').innerHTML = needHtml(S.data, S.goal.yearRM); };
    var gs = document.getElementById('gsave');
    if (gs) gs.onclick = function () {
      var y = document.getElementById('gyear'); S.goal.yearRM = y ? (parseFloat(String(y.value).replace(/[^0-9.]/g, '')) || 0) : 0;
      var btn = this; btn.disabled = true; btn.textContent = t('sending');
      api.post({ action: 'goals', goals: { monday: S.goal.monday, appts: S.goal.appts, turnups: S.goal.turnups, live: S.goal.live, off: Object.keys(S.goal.off).sort(), yearRM: S.goal.yearRM } })
        .then(function () { S.goal = null; return reload(); }).then(function () { toast(t('gSaved')); })
        .catch(function (e) { btn.disabled = false; btn.textContent = t('again'); toast(t('failed') + e.message); });
    };
  }

  /* ---------- 日报: the Form's fields in Form order, + LIVE leads after LIVE hours ---------- */
  var STEP1 = [['contacts', 1], ['appts', 1], ['turnups', 1], ['bookClose', 1], ['spa', 1], ['live', 0.5], ['liveLeads', 1]];
  var HIDDEN = ['bookIn', 'adLeads'];   // 19 Dec 2026: no longer asked in the form; old values kept, new days stay 0 (LIVE leads asked again since 24 Dec)
  var STEP2 = [['recruit', 1]];
  var STEP3 = [];
  function blankForm(date) {
    var f = { date: date, wafcg: null, adSpend: 0, block: '', why: [] };
    STEP1.concat(STEP2, STEP3).forEach(function (x) { f[x[0]] = 0; });
    HIDDEN.forEach(function (k) { f[k] = 0; });
    return f;
  }
  function stepper(x, f) {
    var sub = t('fs')[x[0]], k = x[0], src = '', cls = '';
    if (S.pre && k in S.pre) {
      if (f[k] === S.pre[k]) { src = '<span class="src sys">' + t('preFrom')[k].replace('{n}', S.pre[k]) + '</span>'; cls = ' sys'; }
      else src = '<span class="src you">' + t('preEdited', { n: S.pre[k] }) + '</span>';
    }
    return '<div class="field' + cls + '"><label>' + t('f')[k] + (sub ? '<small>' + sub + '</small>' : '') + src + '</label>' +
      '<div class="step"><button type="button" data-k="' + x[0] + '" data-d="-' + x[1] + '">−</button><output id="o_' + x[0] + '">' + f[x[0]] + '</output>' +
      '<button type="button" data-k="' + x[0] + '" data-d="' + x[1] + '">+</button></div></div>';
  }
  /* ---------- 约见记录 (2.18): the viewings I recorded, asked back on the day, and the add sheet ---------- */
  var VW_TIMES = ['10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm'];
  function dayChip(iso, today) {
    if (iso === today) return t('vwToday');
    var p = iso.split('-'), dt = new Date(+p[0], +p[1] - 1, +p[2]), w = t('dowS')[dt.getDay()];
    return (iso === FCGCore.addDays(today, 1) ? t('vwTmr') : t('dowP') + w) + ' ' + dmy(iso);
  }
  function vwLine(v, me) {
    var who = v.by === me ? (v.with.length ? t('vwWith', { n: esc(v.with.join(', ')) }) : '') : t('vwBy', { n: esc(v.by) }) + (v.with.filter(function (n) { return n !== me; }).length ? ' · ' + t('vwWith', { n: esc(v.with.filter(function (n) { return n !== me; }).join(', ')) }) : '');
    return '<b>' + esc(v.time) + ' · ' + esc(v.proj) + '</b>' + (who ? ' <span class="m">· ' + who + '</span>' : '');
  }
  function viewingsHtml(d, V, date) {
    if (!d.viewings) return '';
    if (!d.viewings.enabled) return '<div class="card"><div class="note">' + t('vwNoApi') + '</div></div>';
    var me = d.me.name, isToday = date === d.today, out = '';
    var ask = V.onDay.concat(V.open);
    if (ask.length) {
      out += '<h2>' + (isToday ? t('vwTodayH') : t('vwYstH')) + '</h2><div class="card yday">' +
        ask.map(function (v, i) {
          var old = v.date !== date;
          return (old && (i === 0 || ask[i - 1].date === date) ? '<div class="sub" style="margin-top:8px">' + t('vwOpenOld') + '</div>' : '') +
            '<div class="ap"><div class="t">' + (old ? '<span class="m">' + dmy(v.date) + ' · </span>' : '') + vwLine(v, me) + '</div><div class="row4">' +
            ['came', 'noshow', 'resched', 'booked'].map(function (r) { return '<button type="button" data-vr="' + esc(v.id) + '|' + r + '" class="' + ((S.ask[v.id] ? S.ask[v.id].r : v.result) === r ? 'on ' + r : '') + '">' + t('vwR')[r] + '</button>'; }).join('') + '</div>' +
            (v.result === 'noshow' ? '<div class="st muted">' + t('vwNoshow') + '</div>' : '') + reasonBox(d, v) + '</div>';
        }).join('') + '<div class="note">' + t('vwOnDayNote') + '</div></div>';
    }
    out += '<h2>' + (isToday ? t('vwMadeTodayH') : t('vwMadeYstH')) + '</h2><div class="card">';
    if (V.madeOnDay.length) out += V.madeOnDay.map(function (v) {
      return '<div class="al"><div>' + vwLine(v, me) + '<div class="m sub">' + dayChip(v.date, d.today) + '</div></div><button type="button" class="x" data-vdel="' + esc(v.id) + '" aria-label="remove">×</button></div>';
    }).join('');
    else if (!S.vw) out += '<div class="sub">' + t('vwNone') + '</div>';
    out += S.vw ? addSheetHtml(d, date) : '<button class="addb" type="button" id="vadd">' + t('vwAdd') + '</button>';
    if (V.listExtra) out += '<div class="ovl">' + t('vwExtra', { n: V.listExtra }) + '</div>';
    return out + '</div>';
  }
  /* 2.19: a viewing answered Came / Booked is saved together with its reason */
  function reasonBox(d, v) {
    if (!d.whyOn) return '';
    var a = S.ask[v.id], res = a ? a.r : v.result;
    if (res !== 'came' && res !== 'booked') return '';
    var text = a ? a.t : v.reason, done = !a && v.reason;
    return '<div class="why"><textarea class="in" rows="2" maxlength="200" data-why="' + esc(v.id) + '|' + res + '" placeholder="' + esc(t(res === 'booked' ? 'whyPhB' : 'whyPhNo')) + '">' + esc(text) + '</textarea>' +
      (done ? '' : '<button type="button" class="whysave" data-whysave="' + esc(v.id) + '">' + t('whySave') + '</button>') + '</div>';
  }
  /* turn ups that are not one of the listed viewings (walk-ins): one bought / not + reason each */
  function cameRows(V) { return V ? V.onDay.filter(function (v) { return v.result === 'came' || v.result === 'booked'; }) : []; }
  function extraTurnups(V) { return Math.min(20, Math.max(0, Math.ceil(S.form.turnups) - cameRows(V).length)); }
  function whyCard(d, V) {
    if (!d.whyOn) return '';
    var n = extraTurnups(V); if (!n) return '';
    var out = '<div class="whyin"><div class="k gold">' + t('whyH') + '</div>';
    for (var i = 0; i < n; i++) {
      var w = S.form.why[i] || { b: null, t: '' };
      out += '<div class="ap"><div class="t">' + t('whyN', { n: i + 1 }) + '</div><div class="row4">' +
        '<button type="button" data-wb="' + i + '|1" class="' + (w.b === true ? 'on booked' : '') + '">' + t('whyB') + '</button>' +
        '<button type="button" data-wb="' + i + '|0" class="' + (w.b === false ? 'on resched' : '') + '">' + t('whyNo') + '</button></div>' +
        '<div class="why"><textarea class="in" rows="2" maxlength="200" data-wt="' + i + '" placeholder="' + esc(t(w.b === true ? 'whyPhB' : 'whyPhNo')) + '">' + esc(w.t) + '</textarea></div></div>';
    }
    return out + '<div class="note">' + t('whyNote') + '</div></div>';
  }
  function whyAt(i) { while (S.form.why.length <= i) S.form.why.push({ b: null, t: '' }); return S.form.why[i]; }
  function addSheetHtml(d, date) {
    var w = S.vw, days = [];
    for (var i = 0; i < 7; i++) days.push(FCGCore.addDays(d.today, i));
    var chip = function (attr, val, on, label) { return '<button type="button" data-' + attr + '="' + esc(val) + '" class="' + (on ? 'on' : '') + '">' + label + '</button>'; };
    var projs = d.viewings.projChips.slice(0, 8);
    return '<div class="addsheet"><div class="k gold">' + t('vwAddH') + '</div>' +
      '<div class="lbl2">' + t('vwDay') + '</div><div class="chips2">' + days.map(function (x) { return chip('vd', x, w.date === x, dayChip(x, d.today)); }).join('') +
      chip('vd', 'other', w.dateOther, t('vwOther')) + '</div>' + (w.dateOther ? '<input id="vwDate" class="in" type="date" value="' + esc(w.date) + '" style="margin-top:6px">' : '') +
      '<div class="lbl2">' + t('vwTime') + '</div><div class="chips2">' + VW_TIMES.map(function (x) { return chip('vt', x, w.time === x, x); }).join('') + chip('vt', 'other', w.timeOther, t('vwOther')) + '</div>' +
      (w.timeOther ? '<input id="vwTime" class="in" value="' + esc(w.timeOther === true ? '' : w.time) + '" placeholder="9.30am" style="margin-top:6px">' : '') +
      '<div class="lbl2">' + t('vwProj') + ' <span class="muted">' + t('vwProjSub') + '</span></div><div class="chips2">' + projs.map(function (x) { return chip('vp', x, w.proj === x, esc(x)); }).join('') + chip('vp', 'other', w.projOther, t('vwOther')) + '</div>' +
      (w.projOther ? '<input id="vwProj" class="in" value="' + esc(w.projOther === true ? '' : w.proj) + '" placeholder="' + esc(t('vwOtherPh')) + '" style="margin-top:6px;text-transform:uppercase">' : '') +
      '<div class="lbl2">' + t('vwWho') + ' <span class="muted">' + t('vwWhoSub') + '</span></div><div class="chips2">' + d.viewings.peopleChips.slice(0, 8).map(function (x) { return chip('vw', x, w.with[x], esc(x)); }).join('') + '</div>' +
      '<button class="primary" id="vsave" type="button" style="margin-top:14px">' + t('vwSave') + '</button><button class="linkbtn" id="vcancel" type="button">' + t('vwCancel') + '</button>' +
      '<div class="note" style="text-align:center">' + t('vwAddNote') + '</div></div>';
  }
  /* editing a saved reason brings the save button back without losing the cursor */
  function rerenderKeepFocus(el) {
    var key = el.dataset.why, at = el.selectionStart; rerender();
    var next = document.querySelector('[data-why="' + key + '"]'); if (next) { next.focus(); next.setSelectionRange(at, at); }
  }
  function bind_viewings(d, date) {
    var post = function (viewing, msg, onOk) {   /* save, refetch, redraw in place (the page stays where the finger is) */
      var sy = window.scrollY || 1;
      return api.post({ action: 'viewing', viewing: viewing }).then(function () { return api.me(S.auth); }).then(function (raw) { S.raw = raw; rebuild(); if (onOk) onOk(); S.keepScroll = sy; render(); if (msg) toast(msg); })
        .catch(function (e) { toast(t('failed') + e.message); S.keepScroll = sy; render(); });
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-vr]'), function (b) {
      b.onclick = function () {
        var p = b.dataset.vr.split('|'), on = b.classList.contains('on');
        if (d.whyOn && !on && (p[1] === 'came' || p[1] === 'booked')) {   /* ask why first; saved together with the answer */
          var box = document.querySelector('[data-why^="' + p[0] + '|"]');
          S.ask[p[0]] = { r: p[1], t: box ? box.value : '' }; rerender(); return;
        }
        delete S.ask[p[0]]; b.disabled = true; post({ op: 'result', id: p[0], result: on ? '' : p[1] });
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-vdel]'), function (b) {
      b.onclick = function () { if (window.confirm(t('vwDel'))) post({ op: 'del', id: b.dataset.vdel }); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-why]'), function (el) {
      el.oninput = function () {
        var p = el.dataset.why.split('|'); S.ask[p[0]] = { r: p[1], t: el.value };
        if (!el.parentNode.querySelector('button')) rerenderKeepFocus(el);
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-whysave]'), function (b) {
      b.onclick = function () {
        var id = b.dataset.whysave, el = b.parentNode.querySelector('textarea'), res = el.dataset.why.split('|')[1], text = el.value.trim();
        if (text.length < 2) { toast(t('whyNeed')); el.focus(); return; }
        b.disabled = true; post({ op: 'result', id: id, result: res, reason: text }, '', function () { delete S.ask[id]; });
      };
    });
    var add = document.getElementById('vadd');
    if (add) add.onclick = function () { S.vw = { date: FCGCore.addDays(d.today, 1), time: '', proj: '', with: {}, dateOther: false, timeOther: false, projOther: false }; rerender(); };
    if (!S.vw) return;
    var w = S.vw;
    var keep = function () {   /* text typed in the free inputs survives a re-render */
      var di = document.getElementById('vwDate'), ti = document.getElementById('vwTime'), pi = document.getElementById('vwProj');
      if (di && di.value) w.date = di.value; if (ti) w.time = ti.value.trim(); if (pi) w.proj = pi.value.trim().toUpperCase();
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-vd]'), function (b) { b.onclick = function () { keep(); if (b.dataset.vd === 'other') w.dateOther = true; else { w.dateOther = false; w.date = b.dataset.vd; } rerender(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-vt]'), function (b) { b.onclick = function () { keep(); if (b.dataset.vt === 'other') { w.timeOther = true; w.time = ''; } else { w.timeOther = false; w.time = b.dataset.vt; } rerender(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-vp]'), function (b) { b.onclick = function () { keep(); if (b.dataset.vp === 'other') { w.projOther = true; w.proj = ''; } else { w.projOther = false; w.proj = b.dataset.vp; } rerender(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-vw]'), function (b) { b.onclick = function () { keep(); if (w.with[b.dataset.vw]) delete w.with[b.dataset.vw]; else w.with[b.dataset.vw] = 1; rerender(); }; });
    document.getElementById('vcancel').onclick = function () { S.vw = null; rerender(); };
    document.getElementById('vsave').onclick = function () {
      keep();
      if (!w.time || !w.proj || !w.date) { toast(t('vwNeed')); return; }
      var btn = this; btn.disabled = true;
      post({ op: 'add', date: w.date, time: w.time, proj: w.proj, with: Object.keys(w.with), made: date }, t('vwAdded'), function () { S.vw = null; });
    };
  }
  function vReport(d) {
    if (d.viewer.admin && S.as && S.as !== d.viewer.name) return '<div class="empty">' + t('onlyOwn', { n: esc(d.viewer.name) }) + '</div>';
    var date = S.reportDay === 'today' ? d.today : FCGCore.addDays(d.today, -1);
    var existing = S.reportDay === 'today' ? d.todayReport : d.yesterdayReport;
    var V = d.viewings && d.viewings.enabled ? (S.reportDay === 'today' ? d.viewings.today : d.viewings.yesterday) : null;
    if (!S.form || S.form.date !== date) {
      S.form = blankForm(date); S.vw = null; S.pre = null; S.formAuto = false;
      if (existing) { for (var k in existing) if (k in S.form) S.form[k] = k === 'why' ? existing.why.map(function (w) { return { b: w.b, t: w.t }; }) : existing[k]; }
      else if (V) { S.pre = V.pre; S.formAuto = true; for (var pk in V.pre) S.form[pk] = V.pre[pk]; }
    } else if (V && !existing) {
      S.pre = V.pre;   /* a new answer or line above changes the app's count; untouched numbers follow it */
      if (S.formAuto) for (var pk2 in V.pre) S.form[pk2] = V.pre[pk2];
    }
    var f = S.form;
    var out = '<div class="pghead"><h1>' + t('repTitle') + '</h1><div class="seg small"><button data-day="today" class="' + (S.reportDay === 'today' ? 'on' : '') + '">' + t('dToday', { d: dmy(d.today) }) + '</button>' +
      '<button data-day="yesterday" class="' + (S.reportDay === 'yesterday' ? 'on' : '') + '">' + t('dYesterday') + '</button></div></div>';
    out += '<div class="sub" style="margin:0 4px 10px">' + niceDate(date) + (existing ? ' · <b class="green">' + (existing.off ? t('offDone') : t('submitted')) + '</b>' : '') + '</div>';
    out += viewingsHtml(d, V, date);
    out += '<h2>' + t('repHead') + '</h2><div class="sub" style="margin:-4px 4px 8px">' + t('dragHint') + '</div><div class="card">' + STEP1.map(function (x) { return stepper(x, f) + (x[0] === 'turnups' ? whyCard(d, V) : ''); }).join('') +
      '<div class="field"><label>' + t('f').wafcg + '</label><div class="yn"><button type="button" data-yn="1" class="y ' + (f.wafcg === true ? 'on' : '') + '">' + t('yes') + '</button>' +
      '<button type="button" data-yn="0" class="n ' + (f.wafcg === false ? 'on' : '') + '">' + t('no') + '</button></div></div>' +
      STEP2.map(function (x) { return stepper(x, f); }).join('') +
      '<div class="field"><label>' + t('f').adSpend + '<small>' + t('fs').adSpend + '</small></label><input id="adSpend" class="in small" inputmode="decimal" value="' + (f.adSpend || '') + '" placeholder="0"></div>' +
      STEP3.map(function (x) { return stepper(x, f); }).join('') + '</div>';
    out += '<div class="card"><label class="sub">' + t('f').block + ' ' + t('blockSub') + '</label>' +
      '<textarea id="block" class="in" rows="2" style="margin-top:6px" placeholder="' + esc(t('blockPh')) + '">' + esc(f.block) + '</textarea></div>';
    var okLabel = existing ? t('update') : (S.pre && S.formAuto ? t('sendOk') : t('send'));
    out += '<div class="note" style="text-align:center">' + (S.pre ? t('preNote') : t('sendNote')) + '</div><div class="sendbar"><button class="primary" id="send" type="button">' + okLabel + '</button>' +
      '<button class="linkbtn" id="offday" type="button">' + t('offBtn') + '</button>' +
      '<div class="sendnote">' + niceDate(date) + ' · ' + t('sendShort') + '</div></div>';
    return out;
  }
  function bind_report() {
    bind_viewings(S.data, S.reportDay === 'today' ? S.data.today : FCGCore.addDays(S.data.today, -1));
    Array.prototype.forEach.call(document.querySelectorAll('[data-day]'), function (b) {
      b.onclick = function () { S.reportDay = b.dataset.day; S.form = null; S.anim = b.dataset.day === 'yesterday' ? 'r' : 'l'; render(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('.step button'), function (b) {
      b.onclick = function () {
        var k = b.dataset.k, v = Math.max(0, Math.round((S.form[k] + parseFloat(b.dataset.d)) * 10) / 10);
        S.form[k] = v; document.getElementById('o_' + k).textContent = v; S.formAuto = false; rerender();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-wb]'), function (b) {
      b.onclick = function () { var p = b.dataset.wb.split('|'); whyAt(+p[0]).b = p[1] === '1'; rerender(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-wt]'), function (el) {
      el.oninput = function () { whyAt(+el.dataset.wt).t = el.value; };
    });
    /* drag a number left / right to change it (22 px = one step) */
    Array.prototype.forEach.call(document.querySelectorAll('.step output'), function (o) {
      var k = o.id.slice(2), minus = document.querySelector('.step button[data-k="' + k + '"]'), stepSz = Math.abs(parseFloat(minus.dataset.d)), x0 = 0, v0 = 0, on = false, moved = false;
      o.onpointerdown = function (e) { on = true; moved = false; x0 = e.clientX; v0 = S.form[k]; try { o.setPointerCapture(e.pointerId); } catch (err) {} o.classList.add('drag'); };
      o.onpointermove = function (e) {
        if (!on) return; var n = Math.round((e.clientX - x0) / 22);
        var v = Math.max(0, Math.round((v0 + n * stepSz) * 10) / 10); if (v !== S.form[k]) { moved = true; S.form[k] = v; o.textContent = v; S.formAuto = false; }
      };
      o.onpointerup = o.onpointercancel = function () { on = false; o.classList.remove('drag'); if (moved && k === 'turnups') { moved = false; rerender(); } };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-yn]'), function (b) {
      b.onclick = function () {
        S.form.wafcg = b.dataset.yn === '1';
        Array.prototype.forEach.call(document.querySelectorAll('[data-yn]'), function (x) { x.classList.toggle('on', x === b); });
      };
    });
    var off = document.getElementById('offday');
    if (off) off.onclick = function () {
      var f = blankForm(S.form.date); f.wafcg = false; f.block = '[OFF]'; f.why = '';
      var btn = this; btn.disabled = true;
      api.post({ action: 'report', report: f }).then(reload).then(function () {
        S.tab = 'today'; S.form = null; render(); toast(t('offSent'));
      }).catch(function (e) { btn.disabled = false; toast(t('failed') + e.message); });
    };
    var send = document.getElementById('send');
    if (!send) return;
    send.onclick = function () {
      var f = S.form;
      f.adSpend = parseFloat(document.getElementById('adSpend').value) || 0;
      f.block = document.getElementById('block').value.trim();
      f.pre = S.pre ? 'app' : ''; f.preN = S.pre ? [S.pre.appts, S.pre.turnups, S.pre.bookClose].join('|') : '';
      if (f.wafcg === null) { toast(t('pickYn')); window.scrollTo(0, 0); return; }
      var why = [];
      if (S.data.whyOn) {
        var day = S.data.viewings && S.data.viewings.enabled ? (S.reportDay === 'today' ? S.data.viewings.today : S.data.viewings.yesterday) : null;
        var missing = cameRows(day).filter(function (v) { return !v.reason || S.ask[v.id]; })[0];
        if (!missing && day) missing = day.onDay.concat(day.open).filter(function (v) { return S.ask[v.id]; })[0];
        if (missing) { toast(t('whyNeed')); var m = document.querySelector('[data-why^="' + missing.id + '|"]'); if (m) { m.scrollIntoView({ block: 'center' }); m.focus(); } return; }
        for (var i = 0; i < extraTurnups(day); i++) {
          var w = f.why[i];
          if (!w || w.b === null || w.t.trim().length < 2) { toast(t('whyNeed')); var el = document.querySelector('[data-wt="' + i + '"]'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } return; }
          why.push((w.b ? '买了' : '没买') + '｜' + w.t.trim().replace(/\s+/g, ' '));
        }
      }
      var payload = {}; for (var key in f) payload[key] = f[key];
      payload.why = why.join('\n');
      var btn = this; btn.disabled = true; btn.textContent = t('sending');
      api.post({ action: 'report', report: payload }).then(reload).then(function () {
        S.tab = 'today'; S.form = null; render(); toast(S.data.streak > 1 ? t('sentStreak', { n: S.data.streak }) : t('sent'));
      }).catch(function (e) { btn.disabled = false; btn.textContent = t('again'); toast(t('failed') + e.message); });
    };
  }

  /* ---------- 团队: activity only ---------- */
  function vTeam(d) {
    var any = d.board.some(function (x) { return x.days; });
    var out = '<h2>' + t('teamH') + '</h2><div class="card">' +
      '<div class="swipe"><table class="tbl wide-sm"><thead><tr><th>' + t('tWho') + '</th><th>' + t('thRibao') + '</th><th>' + t('thBooking') + '</th><th>' + t('thAppt') + '</th><th>' + t('thTurnup') + '</th><th>' + t('thLive') + '</th><th>' + t('thLiveLeads') + '</th></tr></thead><tbody>' +
      d.board.map(function (x) {
        var noLive = x.role === 'tm' && x.name !== 'Pavi';
        return '<tr class="' + (x.name === d.me.name ? 'me' : '') + '"><td>' + esc(x.name) + (x.role === 'tm' ? ' <small>TM</small>' : '') + (x.todayFilled ? ' <span class="green">●</span>' : '') + '</td>' +
          '<td>' + x.days + '/7</td><td>' + (x.role === 'tm' ? '–' : x.booking) + '</td><td>' + x.appt + '</td>' +
          '<td><span class="light ' + x.turnupLight + '"></span>' + x.turnup + '</td>' +
          '<td>' + (noLive ? '–' : '<span class="light ' + x.liveLight + '"></span>' + n1(x.live)) + '</td><td>' + (noLive ? '–' : x.liveLeads) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (any ? '' : '<div class="empty">' + t('noneYet') + '</div>') + '</div>' +
      '<div class="note">' + t('teamNote', { a: d.thresholds.turnup[0], b: d.thresholds.turnup[1], c: d.thresholds.live[0], d: d.thresholds.live[1] }) + '</div>';
    return out + playbookHtml(d);
  }
  /* ---------- 做法: how the people who close run their week, counts only (19 Dec 2026) ---------- */
  function playbookHtml(d) {
    var pb = d.playbook; if (!pb) return '';
    var byCloses = pb.by === 'closes';
    var row = function (r, cls, label, no) {
      return '<tr class="' + (cls || '') + '"><td>' + (no ? '<span class="pbno">' + no + '</span> ' : '') + (label || esc(r.name)) + '</td>' + (byCloses ? '<td class="g">' + (r.closes === undefined ? '' : n1(r.closes)) + '</td>' : '') +
        '<td>' + n1(r.week.days) + '</td><td>' + n1(r.contactsDay) + '</td><td>' + n1(r.week.appts) + '</td><td>' + n1(r.week.turnups) + '</td><td>' + n1(r.week.live) + '</td><td>' + r.wafcg + '%</td></tr>';
    };
    var inTop = pb.me && pb.top.some(function (x) { return x.name === pb.me.name; });
    return '<h2>' + t('pbH') + '</h2><div class="card pb"><div class="sub">' + t('pbSub', { a: dmy(pb.from), b: dmy(pb.to) }) + '</div>' +
      '<div class="swipe"><table class="tbl wide-sm"><thead><tr><th>' + t('pbWho') + '</th>' + (byCloses ? '<th class="g">' + t('pbCloses') + '</th>' : '') + '<th>' + t('pbDays') + '</th><th>' + t('pbContacts') + '</th><th>' + t('pbAppt') + '</th><th>' + t('pbTurn') + '</th><th>' + t('pbLive') + '</th><th>' + t('pbWafcg') + '</th></tr></thead><tbody>' +
      pb.top.map(function (r, i) { return row(r, r.name === d.me.name ? 'me' : '', null, i + 1); }).join('') +
      row({ week: pb.avg.week, contactsDay: pb.avg.contactsDay, wafcg: pb.avg.wafcg }, 'total', t('pbAvg')) +
      (pb.me && pb.me.days && !inTop ? row(pb.me, 'me', t('pbMe')) : '') +
      '</tbody></table></div><div class="hint">' + t('swipe') + '</div><div class="note">' + t('pbNote') + '</div></div>';
  }


  /* ---------- 我的组 / My pod: Leader page (18 Dec 2026). Activity only, never money ---------- */
  /* Context Not Control (Felix 19 Dec 2026): the Leader page draws NO red flags. A person appears first only when they wrote a 卡点
     (they asked for help). The opener starts from the person's own goal, never from a gap the system found. */
  function podPrompt(m) {
    if (m.block) return t('p1Block', { b: esc(m.block.text) });
    if (m.goal && m.goal.appts > 0) return t('p1Goal', { g: m.goal.appts, d: m.week.appt });
    if (m.goal) return t('p1Ok');
    return t('p1NoGoal');
  }
  function podFlags(m) {
    var o = '';
    if (m.help) o += '<span class="pill y">' + t('podHelp') + '</span> ';
    if (m.goal) o += '<span class="pill g">' + t('podGoals') + '</span> ';
    return o || '<span class="pill">' + t('podNoGoal') + '</span>';
  }
  function podCard(m, d) {
    var last = m.silent === null ? t('lastNever') : m.silent === 0 ? t('lastToday') : m.silent === 1 ? t('lastYst') : t('lastDays', { d: dmy(m.last), n: m.silent });
    return '<div class="card pm' + (m.help ? ' alert' : '') + '">' +
      '<div class="pmh"><b>' + esc(m.name) + '</b>' + (m.role === 'tm' ? ' <small>TM</small>' : '') + (m.rank ? ' <small>' + esc(m.rank) + '</small>' : '') +
      (m.via ? ' <small>' + t('podVia', { n: esc(m.via) }) + '</small>' : '') + (m.ramp && m.ramp.watch ? ' <small>' + t('tagNew', { d: m.ramp.tenure }) + '</small>' : '') + (m.today.filled ? ' <span class="green">●</span>' : '') + '</div>' +
      '<div class="pmf">' + podFlags(m) + '</div>' +
      '<div class="strip pms">' + m.days.map(function (x, i) {
        var cls = x.future ? 'future' : x.filled ? 'filled' : 'missing';
        return '<div class="d ' + cls + (x.isToday ? ' today' : '') + '"><span class="dot"></span></div>';
      }).join('') + '</div>' +
      '<div class="note">' + last + '</div>' +
      '<div class="note">' + t('weekLine', { a: m.week.appt, u: m.week.turnup, b: m.role === 'tm' ? '–' : m.week.booking }) + '</div>' +
      (m.goal ? '<div class="note">' + t('podGoal', { a: m.goal.appts, u: m.goal.turnups, l: n1(m.goal.live), o: m.goal.off }) + '</div>' : '') +
      (m.block ? '<div class="pmb"><small>' + t('blockLabel') + ' · ' + dmy(m.block.date) + '</small><br>' + esc(m.block.text) + '</div>' : '') +
      '<div class="pmo"><small>' + t('oneH') + '</small><br>' + podPrompt(m) + '</div></div>';
  }
  function vPod(d) {
    var p = d.pod, s = p.sum;
    if (!p.members.length) {
      var msg = d.viewer.admin && d.me.name !== d.viewer.name ? t('podNoAdmin')
        : (RANKS_LEAD[d.me.rankNow] ? t('podEmptyPre', { r: esc(d.me.rankNow) }) : t('podEmpty'));
      return '<h2>' + t('podH', { n: 0 }) + '</h2><div class="card"><div class="empty">' + msg + '</div></div>';
    }
    var need = p.members.filter(function (m) { return m.help; });
    var out = '<h2>' + t('podH', { n: s.n }) + '</h2><div class="note" style="margin:-6px 0 10px">' + t('podSub') + '</div>' +
      '<div class="card"><div class="grid4">' +
      tile(t('podFiled'), s.filledToday + '<small>/' + s.n + '</small>', '', s.filledToday === s.n ? 'ok' : '') +
      tile(t('podRed'), s.help, '', s.help ? 'warn' : 'ok') +
      tile(t('podAppt'), s.appt, '') + tile(t('podTurn'), s.turnup, '') + '</div>' +
      '<div class="note">' + t('podBook') + ' ' + s.booking + ' · ' + t('podGoals') + ' ' + s.goals + '/' + s.n + ' · ' + t('podLegend') + '</div></div>';
    if (need.length) out += '<h2>' + t('podNeed') + '</h2>' + need.map(function (m) { return podCard(m, d); }).join('');
    var ok = p.members.filter(function (m) { return !m.help; });
    if (ok.length) out += '<h2>' + (need.length ? t('podOk') : t('podAll')) + '</h2>' + ok.map(function (m) { return podCard(m, d); }).join('');
    return out;
  }
  var RANKS_LEAD = { 'Pre leader': 1, 'Leader': 1, 'Prime leader': 1, 'Project manager': 1, 'Project director': 1 };


  /* ---------- 公司 / Company: top of 总览, Felix only (19 Dec 2026) ---------- */
  function vCompany(d) {
    var c = FCGCore.company(S.raw.tabs, S.raw.today), fc = d.fcg, out = '<h2>' + t('coH') + '</h2><div class="note" style="margin:-6px 0 10px">' + t('coSub') + '</div>';
    var flagTxt = function (p) {
      var f = []; if (p.flags.quiet) f.push(t('fQuiet')); if (p.flags.noAppt) f.push(t('fNoAppt')); if (p.flags.lowTurnup) f.push(t('fTurn')); if (p.flags.newMiss) f.push(t('fNew')); if (p.flags.block) f.push(t('fBlock'));
      return esc(p.name) + ' <small>' + f.join(' · ') + '</small>';
    };
    var any = false, ex = '';
    c.redGroups.forEach(function (g) {
      any = true;
      ex += '<div class="exr jump" data-podof="' + esc(g.upline) + '"><b>' + (g.top && g.upline === d.viewer.name ? t('coRedYou', { n: g.people.length }) : t('coRedLine', { u: esc(g.upline), n: g.people.length })) + '</b>' +
        '<div class="exs">' + g.people.map(flagTxt).join('<br>') + '</div></div>';
    });
    if (c.noPod.length) { any = true; ex += '<div class="exr"><b>' + t('coNoPod') + '</b><div class="exs">' + c.noPod.map(esc).join(' · ') + '<br><small>' + t('coNoPodNote') + '</small></div></div>'; }
    if (c.drops.length) { any = true; ex += '<div class="exr"><b>' + t('coDrop') + '</b><div class="exs">' + c.drops.map(function (x) { return esc(x.name) + ' <small>' + esc(x.from) + ' → ' + esc(x.to) + '</small>'; }).join('<br>') + '</div></div>'; }
    if (c.behindN) { any = true; ex += '<div class="exr"><b>' + t('coBehind', { n: c.behindN }) + '</b><div class="exs">' + c.behind.map(function (x) { return esc(x.name) + ' <small>' + rmS(x.year) + ' · −' + rmS(x.gap).replace('RM ', '') + '</small>'; }).join('<br>') + '</div></div>'; }
    if (c.newMiss.length) { any = true; ex += '<div class="exr"><b>' + t('coNew') + '</b><div class="exs">' + c.newMiss.map(function (x) { return esc(x.name) + ' <small>' + t('coNewItem', { d: x.days, m: t('ms' + x.miss.charAt(0).toUpperCase() + x.miss.slice(1)) }) + '</small>'; }).join('<br>') + '</div></div>'; }
    out += '<div class="card">' + (any ? ex : '<div class="empty">' + t('coNone') + '</div>') + '</div>';

    /* pipeline */
    var pl = c.pipeline, pt = pl.total;
    if (pl.has) {
      out += '<h2>' + t('pipeH') + '</h2><div class="card"><div class="grid4">' +
        tile(t('pipeBook'), n1(pt.totalN), rmS(pt.totalRM)) + tile(t('pipeSigned'), n1(pt.convertN), rmS(pt.convertRM), 'ok') +
        tile(t('pipePend'), n1(pt.pendingN), t('pipeRM', { p: rmS(pt.pendingRM) }), 'warn') + tile(t('pipeCancel'), n1(pt.cancelN), t('pipeRate', { p: Math.round(pt.cancelRate * 100) }), pt.cancelRate >= 0.3 ? 'bad' : '') + '</div>' +
        '<div class="swipe"><table class="tbl"><thead><tr><th>' + t('pipeProj') + '</th><th>' + t('pipePend') + '</th><th>' + t('pipeSigned') + '</th><th>' + t('pipeCr') + '</th></tr></thead><tbody>' +
        pl.projects.map(function (p) {
          return '<tr><td>' + esc(p.project) + '</td><td>' + n1(p.pendingN) + ' · ' + rmS(p.pendingRM) + '</td><td>' + n1(p.convertN) + '</td><td class="' + (p.cancelRate >= 0.3 && p.totalN >= 2 ? 'red' : '') + '">' + Math.round(p.cancelRate * 100) + '%</td></tr>';
        }).join('') + '</tbody></table></div><div class="note">' + t('pipeNote', { n: n1(pl.otherN) }) + '</div></div>';
    }

    /* people */
    var pp = c.people;
    out += '<h2>' + t('pplH') + '</h2><div class="card"><div class="grid4">' +
      tile(t('pplHeadsCol'), pp.heads + '<small>/' + pp.target + '</small>', pp.sales + ' sales · ' + pp.tm + ' TM') +
      tile(t('pplActive'), pp.activeWeek + '<small>/' + pp.heads + '</small>', '', pp.activeWeek === pp.heads ? 'ok' : 'warn') +
      tile(t('pplToday'), pp.filledToday + '<small>/' + pp.heads + '</small>', '') + tile(t('pplRecruit'), pp.recruitWeek + ' / ' + pp.recruitMonth, '') + '</div>' +
      (pp.spendMonth ? '<div class="note">' + t('pplCpl', { c: n2(pp.cpl) }) + '</div>' : '') +
      '<div class="swipe"><table class="tbl"><thead><tr><th>' + t('pplLine') + '</th><th>' + t('pplHeadsCol') + '</th><th>' + t('pplYear') + '</th><th>' + t('pplAt') + '</th><th>' + t('pplAct') + '</th></tr></thead><tbody>' +
      pp.lines.map(function (l) { return '<tr><td>' + esc(l.line) + '</td><td>' + l.heads + '</td><td>' + rmS(l.year) + '</td><td>' + l.at100k + '</td><td>' + l.active + '/' + l.heads + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (c.hasJoin ? '<div class="note">' + t('pplTenure', { a: c.buckets[0], b: c.buckets[1], c: c.buckets[2], d: c.buckets[3] }) + '</div>' : '<div class="note">' + t('pplNoJoin') + '</div>') + '</div>';

    /* leaders */
    var ld = c.leaders.filter(function (x) { return !x.top; });
    if (ld.length) {
      out += '<h2>' + t('ldrH') + '</h2><div class="card"><div class="swipe"><table class="tbl"><thead><tr><th>' + t('ldrWho') + '</th><th>' + t('ldrMem') + '</th><th>' + t('ldrAt') + '</th><th>' + t('ldrYear') + '</th><th>' + t('ldrRed') + '</th></tr></thead><tbody>' +
        ld.map(function (x) { return '<tr class="jump" data-podof="' + esc(x.name) + '"><td>' + esc(x.name) + ' <small>' + esc(x.rank) + '</small></td><td>' + x.members + '</td><td>' + x.memberAt100k + '/' + x.sales + '</td><td>' + rmS(x.memberYear) + '</td><td class="' + (x.red ? 'red' : '') + '">' + x.red + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>';
    }
    return out + '<h2>' + t('allH') + '</h2>';
  }

  function lapsCard(own) {   /* own = a name: that person's four numbers only (我的数字); without it, everyone (总览, admin) */
    var x = FCGCore.laps(S.raw.tabs, S.raw.today, S.laps), k = ['l', 'a', 'p', 's'];
    var row = function (r, cls, name) { return '<tr class="' + cls + '"><td>' + name + '</td>' + k.map(function (c) { return '<td>' + n1(r[c]) + '</td>'; }).join('') + '</tr>'; };
    return '<h2>' + t('lapsH') + '</h2><div class="card"><div class="seg">' + ['today', 'week', 'month', 'year'].map(function (p) { return '<button type="button" data-laps="' + p + '" class="' + (S.laps === p ? 'on' : '') + '">' + t('lapsP')[p] + '</button>'; }).join('') + '</div>' +
      '<div class="grid4">' + k.map(function (c, i) { var mine = own ? x.rows.filter(function (r) { return r.name === own; })[0] || x.total : x.total; return tile(c.toUpperCase() + ' · ' + t('lapsK')[i], n1(mine[c])); }).join('') + '</div>' + (own ? '<div class="note">' + t('lapsNote', { d: dmy(x.from) }) + '</div></div>' : '') +
      (own ? '' :
      '<table class="tbl"><thead><tr><th>' + t('lapsWho') + '</th><th>L</th><th>A</th><th>P</th><th>S</th></tr></thead><tbody>' +
      x.rows.map(function (r) { return row(r, '', esc(r.name)); }).join('') + row(x.total, 'total', t('lapsSum')) + '</tbody></table>' +
      '<div class="note">' + t('lapsNote', { d: dmy(x.from) }) + '</div></div>');
  }
  /* ---------- 总览 / Master: Felix only, everyone side by side (money included, so admin-only) ---------- */
  function vMaster(d) {
    var rows = d.rosterNames.map(function (n) { var x = FCGCore.build(S.raw.tabs, n, S.raw.today); return x.error ? null : x; }).filter(Boolean);
    rows.sort(function (a, b) { return a.me.name.localeCompare(b.me.name, 'en', { sensitivity: 'base', numeric: true }); });
    var fc = d.fcg, filled = rows.filter(function (x) { return x.act.today.filled; }).length;
    var cash = 0, gdv = 0, pend = 0;
    rows.forEach(function (x) { if (x.money) cash += x.money.year; if (x.gdv) { gdv += x.gdv.value; pend += x.gdv.pendingCases; } });
    var whys = FCGCore.whyList(S.raw.tabs, S.raw.today, 14);
    var out = lapsCard() + vCompany(d) + (d.whyOn ? '<h2>' + t('whyListH') + '</h2><div class="card">' + (whys.length ? whys.map(function (w) {
      return '<div class="ap"><div class="t"><span class="pill ' + (w.bought ? 'g' : 'y') + '">' + t(w.bought ? 'whyB' : 'whyNo') + '</span> ' + esc(w.name) + ' <span class="m">· ' + dmy(w.date) + (w.proj ? ' · ' + esc(w.proj) : '') + '</span></div><div>' + esc(w.text) + '</div></div>';
    }).join('') : '<div class="empty">' + t('whyNone') + '</div>') + '</div>' : '') + '<h2>' + t('mH') + '</h2><div class="card"><div class="grid3">' +
      '<div class="tile"><div class="k">' + t('fcgHeadsT') + '</div><div class="v">' + t('mHeads', { n: fc.heads }) + '</div><div class="mini"><i style="width:' + pct(fc.headsPct) + '"></i></div></div>' +
      '<div class="tile"><div class="k">' + t('mGroup', { c: rmS(fc.comm2026) }) + '</div><div class="v">' + pct(fc.groupPct).replace('.0', '') + '</div><div class="mini"><i style="width:' + pct(fc.groupPct) + '"></i></div></div>' +
      '<div class="tile"><div class="k">' + t('mPast', { a: fc.at100k, b: fc.salesHeads }) + '</div><div class="v">' + fc.at100k + ' / ' + fc.salesHeads + '</div><div class="mini"><i style="width:' + pct(fc.salesHeads ? fc.at100k / fc.salesHeads : 0) + '"></i></div></div></div>' +
      '<div class="sub" style="margin-top:8px">' + t('mFilled', { a: filled, b: rows.length }) + ' · ' + t('mPendAll', { n: n2(pend) }) + ' · GDV ' + rmS(gdv) + '</div></div>';
    out += '<div class="card"><div class="swipe"><table class="tbl wide wide-xl"><thead><tr><th>' + t('mWho') + '</th><th>' + t('mCash') + '</th><th>' + t('mPace') + '</th><th class="rk">' + t('mRank') + '</th><th>' + t('mGdv') + '</th><th>' + t('mPend') + '</th><th>' + t('mToday') + '</th><th>' + t('mApptR') + '</th><th>' + t('mApptL') + '</th><th>' + t('mTU') + '</th></tr></thead><tbody>' +
      rows.map(function (x) {
        var m = x.money, g = x.gdv, rk = x.rank, a = x.act.week, tt = x.totals;
        var rank = rk && !rk.prime ? (rk.rule !== x.me.rankNow && (rk.up || rk.drops) ? esc(x.me.rankNow) + ' <span class="' + (rk.drops ? 'r' : 'g') + '">' + (rk.drops ? '↓ ' : '↑ ') + esc(rk.rule) + '</span>' : esc(x.me.rankNow)) : esc(x.me.rankNow);
        return '<tr class="mrow" data-who="' + esc(x.me.name) + '"><td>' + esc(x.me.name) + (x.me.role === 'tm' ? ' <small>TM</small>' : '') + (x.ramp && x.ramp.isNew ? ' <small>' + (S.lang === 'en' ? 'new' : '新') + '</small>' : '') + '</td>' +
          '<td>' + (m ? rmS(m.year) : '–') + '</td>' +
          '<td>' + (m ? '<span class="' + (m.ahead ? 'g' : 'r') + '">' + (m.ahead ? '+' : '−') + rmS(Math.abs(m.diff)).replace('RM ', '') + '</span>' : '–') + '</td>' +
          '<td class="rk">' + rank + '</td><td>' + (g ? rmS(g.value) : '–') + '</td><td>' + (g ? n2(g.pendingCases) : '–') + '</td>' +
          '<td>' + (x.act.today.filled ? '<span class="green">●</span>' : '<span class="red">○</span>') + '</td>' +
          '<td>' + a.appt + '</td><td>' + (tt.hasList ? tt.apptWeek : '–') + '</td><td>' + a.turnup + '</td></tr>';
      }).join('') +
      '<tr class="total"><td>' + t('mSum') + '</td><td>' + rmS(cash) + '</td><td></td><td></td><td>' + rmS(gdv) + '</td><td>' + n2(pend) + '</td><td>' + filled + '/' + rows.length + '</td><td></td><td></td><td></td></tr>' +
      '</tbody></table></div><div class="hint">' + t('swipe') + ' · ' + t('mTap') + '</div><div class="note">' + t('mNote') + '</div></div>';
    /* ---- booking by month: last month and this month, everyone ---- */
    var m0 = rows[0].months;
    if (m0 && m0.has) {
      var mSales = rows.filter(function (x) { return x.me.role !== 'tm'; }), mTele = rows.filter(function (x) { return x.me.role === 'tm'; });
      var sum = function (list, k, key) { return list.reduce(function (s, x) { return s + (x.months ? x.months[key][k] : 0); }, 0); };
      var mrow = function (x) {
        var tm = x.me.role === 'tm', mm = x.months;
        return '<tr class="mrow" data-who="' + esc(x.me.name) + '"><td>' + esc(x.me.name) + (tm ? ' <small>TM</small>' : '') + '</td>' +
          (tm || !mm ? '<td>–</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td>' :
          '<td>' + n2(mm.prev.n) + '</td><td>' + rmS(mm.prev.rm) + '</td><td><b>' + n2(mm.cur.n) + '</b></td><td><b>' + rmS(mm.cur.rm) + '</b></td><td class="g">' + n2(mm.cur.signedN) + '</td><td>' + n2(mm.pend.n) + ' <small>' + rmS(mm.pend.rm) + '</small></td><td class="r">' + n2(mm.cur.cancN) + '</td>' + (x.weekCases ? '<td class="' + (x.weekCases.wd >= 1 ? 'g' : '') + '">' + x.weekCases.wd + '</td><td class="' + (x.weekCases.we >= 1 ? 'g' : '') + '">' + x.weekCases.we + '</td>' : '<td>–</td><td>–</td>')) + '</tr>';
      };
      var tot = '<tr class="total grand"><td>' + t('mmTeam') + '</td><td>' + n2(sum(mSales, 'n', 'prev')) + '</td><td>' + rmS(sum(mSales, 'rm', 'prev')) + '</td><td>' + n2(sum(mSales, 'n', 'cur')) + '</td><td>' + rmS(sum(mSales, 'rm', 'cur')) + '</td><td>' + n2(sum(mSales, 'signedN', 'cur')) + '</td><td>' + n2(mSales.reduce(function (s, x) { return s + (x.months ? x.months.pend.n : 0); }, 0)) + ' <small>' + rmS(mSales.reduce(function (s, x) { return s + (x.months ? x.months.pend.rm : 0); }, 0)) + '</small></td><td>' + n2(sum(mSales, 'cancN', 'cur')) + '</td><td>' + mSales.filter(function (x) { return x.weekCases && x.weekCases.wd >= 1; }).length + '/' + mSales.length + '</td><td>' + mSales.filter(function (x) { return x.weekCases && x.weekCases.we >= 1; }).length + '/' + mSales.length + '</td></tr>';
      out += '<h2>' + t('bmH') + '</h2><div class="card"><div class="swipe"><table class="tbl wide"><thead><tr><th>' + t('mmWho') + '</th><th>' + monName(m0.prevKey) + ' ' + t('mmBook') + '</th><th>' + monName(m0.prevKey) + ' ' + t('mmRM') + '</th><th>' + monName(m0.curKey) + ' ' + t('mmBook') + '</th><th>' + monName(m0.curKey) + ' ' + t('mmRM') + '</th><th class="g">' + t('mmSigned') + '</th><th>' + t('mmPend') + '</th><th class="r">' + t('mmCanc') + '</th><th>' + t('mmWk') + '</th><th>' + t('mmWk2') + '</th></tr></thead><tbody>' +
        mSales.map(mrow).join('') + tot + mTele.map(mrow).join('') +
        '</tbody></table></div><div class="hint">' + t('swipe') + '</div><div class="note">' + t('mmNote', { n: rows.length, e: esc(m0.erpDate || '–'), l: m0.lastCase ? dmy(m0.lastCase) : '–' }) + '</div></div>';
    }
    /* ---- total outcome: everyone, telemarketers included, with sales / tele / all subtotals ---- */
    var yr = d.today.slice(0, 4), appts = ((S.raw.tabs.appts) || []).filter(function (r) { return String(r[0]).slice(0, 4) === yr; });
    function uniq(names) { var set = {}; names.forEach(function (n) { set[n] = 1; }); return appts.filter(function (r) { return String(r[2]).split('|').some(function (n) { return set[n]; }); }).length; }
    var sales = rows.filter(function (x) { return x.me.role !== 'tm'; }), tele = rows.filter(function (x) { return x.me.role === 'tm'; });
    function agg(list) {
      var s = { tu: 0, book: 0, signed: 0, signedRM: 0, cancel: 0 };
      list.forEach(function (x) { s.tu += x.totals.turnupYear; var p = x.projectTotal; if (p) { s.book += p.totalN; s.signed += p.convertN; s.signedRM += p.convertRM; s.cancel += p.cancelN; } });
      return s;
    }
    function orow(x) {
      var tt = x.totals, p = x.projectTotal, tm = x.me.role === 'tm';
      return '<tr class="mrow" data-who="' + esc(x.me.name) + '"><td>' + esc(x.me.name) + (tm ? ' <small>TM</small>' : '') + '</td><td>' + (tt.hasList ? tt.apptYear : '–') + '</td><td>' + tt.turnupYear + '</td>' +
        '<td>' + (p ? n2(p.totalN) : '–') + '</td><td class="g">' + (p ? n2(p.convertN) : '–') + '</td><td class="g">' + (p ? rmS(p.convertRM) : '–') + '</td><td class="r">' + (p ? n2(p.cancelN) : '–') + '</td></tr>';
    }
    function osum(label, list, names, cls) {
      var s = agg(list), hasErp = list.some(function (x) { return x.projectTotal; });
      return '<tr class="total ' + (cls || '') + '"><td>' + label + '</td><td>' + uniq(names) + '</td><td>' + s.tu + '</td><td>' + (hasErp ? n2(s.book) : '–') + '</td><td>' + (hasErp ? n2(s.signed) : '–') + '</td><td>' + (hasErp ? rmS(s.signedRM) : '–') + '</td><td>' + (hasErp ? n2(s.cancel) : '–') + '</td></tr>';
    }
    var sNames = sales.map(function (x) { return x.me.name; }), tNames = tele.map(function (x) { return x.me.name; });
    out += '<h2>' + t('oH') + ' · ' + yr + '</h2><div class="card"><div class="swipe"><table class="tbl wide"><thead><tr><th>' + t('mWho') + '</th><th>' + t('oAppt') + '</th><th>' + t('oTU') + '</th><th>' + t('oBook') + '</th><th class="g">' + t('oSigned') + '</th><th class="g">' + t('oSignedRM') + '</th><th class="r">' + t('oCancel') + '</th></tr></thead><tbody>' +
      sales.map(orow).join('') + osum(t('oSales'), sales, sNames) +
      tele.map(orow).join('') + osum(t('oTele'), tele, tNames) +
      osum(t('oAll'), rows, sNames.concat(tNames), 'grand') +
      '</tbody></table></div><div class="hint">' + t('swipe') + '</div><div class="note">' + t('oNote') + '</div></div>';
    return out;
  }
  function bind_master() {
    bind_laps();
    Array.prototype.forEach.call(document.querySelectorAll('[data-podof]'), function (r) {
      r.onclick = function () { S.as = r.dataset.podof === S.auth.name ? null : r.dataset.podof; S.form = null; rebuild(); S.tab = 'pod'; render(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('tr.mrow'), function (r) {
      r.onclick = function () { S.as = r.dataset.who === S.auth.name ? null : r.dataset.who; S.form = null; rebuild(); S.tab = 'today'; render(); };
    });
  }

  var bind = { today: bind_today, report: bind_report, pod: function () {}, team: function () {}, master: bind_master };

  /* ---------- start ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  /* if a newer build is already published, drop the caches and reload once (guard: one try per version) */
  fetch('config.js?cb=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (tx) {
    var m = tx.match(/VERSION:\s*'([^']+)'/), cur = (CFG.VERSION || '');
    if (!m || !cur || m[1] === cur) return;
    try { if (sessionStorage.getItem('fcgos.upd') === m[1]) return; sessionStorage.setItem('fcgos.upd', m[1]); } catch (e) { return; }
    (window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : Promise.resolve()).then(function () { location.reload(); });
  }).catch(function () {});
  try { S.auth = JSON.parse(localStorage.getItem('fcgos.auth')); } catch (e) { S.auth = null; }
  if (S.auth && S.auth.name && S.auth.pin) reload().catch(function (e) { S.auth = null; showLogin(e.message); });
  else showLogin();
})();
