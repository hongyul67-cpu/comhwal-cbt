/* 컴활 1급 필기 CBT 모의고사 - 엔진
 * 문제 은행: window.COMHWAL_DATA (컴활 개념게임과 공유)
 */
'use strict';

var DATA = window.COMHWAL_DATA || {};
var SUBJECTS = [
  { key: 'comp',   label: '1과목', name: '컴퓨터 일반' },
  { key: 'excel',  label: '2과목', name: '스프레드시트 일반' },
  { key: 'access', label: '3과목', name: '데이터베이스 일반' },
];
var PASS_AVG = 60, FAIL_UNDER = 40;   // 합격 평균 / 과락 기준

var exam = null;   // { qs:[], idx, minutes, deadline, timer, startTime }

/* ---------- 유틸 ---------- */
var $ = function (id) { return document.getElementById(id); };
function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function pad2(n) { return (n < 10 ? '0' : '') + n; }

/* ---------- 문제 은행 ---------- */
function poolOf(key) {
  var s = DATA[key];
  var arr = [];
  if (s && s.units) s.units.forEach(function (u) {
    (u.quiz || []).forEach(function (q) {
      arr.push({ subj: key, subjName: s.name, q: q.q, o: q.o, a: q.a, ex: q.ex, unit: u.name });
    });
  });
  return arr;
}
function makeQ(item) {
  var opts = item.o.map(function (t, i) { return { t: t, correct: i === item.a }; });
  opts = shuffle(opts);
  return {
    subj: item.subj, subjName: item.subjName, unit: item.unit,
    q: item.q, opts: opts, ans: opts.findIndex(function (o) { return o.correct; }),
    ex: item.ex, sel: null, flag: false,
  };
}
function buildExam(counts, minutes) {
  var qs = [];
  SUBJECTS.forEach(function (s) {
    var want = counts[s.key] || 0;
    var pool = shuffle(poolOf(s.key));
    for (var i = 0; i < want && i < pool.length; i++) qs.push(makeQ(pool[i]));
  });
  return { qs: qs, idx: 0, minutes: minutes, deadline: 0, timer: null, startTime: Date.now() };
}

/* ---------- 누적 오답 (회차를 넘어 쌓임) ---------- */
var WKEY = 'comhwal_cbt_wrong_v1';
function loadWrong() { try { return JSON.parse(localStorage.getItem(WKEY)) || []; } catch (e) { return []; } }
function saveWrong(a) { try { localStorage.setItem(WKEY, JSON.stringify(a)); } catch (e) { } }
function wkey(subj, qtext) { return subj + '|' + String(qtext).slice(0, 60); }
// 문제은행의 문구가 바뀌어도 이전 오답을 같은 문항으로 복원한다.
function migrateWrongQuestions() {
  var list = loadWrong();
  if (!list.length) return;
  var aliases = Object.create(null);
  SUBJECTS.forEach(function (subject) {
    var data = DATA[subject.key];
    (data && data.units || []).forEach(function (u) {
      (u.quiz || []).forEach(function (item) {
        if (item.previousQuestion) aliases[wkey(subject.key, item.previousQuestion)] = item.q.slice(0, 60);
      });
    });
  });
  var next = Object.create(null), changed = false;
  list.forEach(function (w) {
    var replacement = aliases[wkey(w.subj, w.q)];
    if (replacement) { w.q = replacement; changed = true; }
    next[wkey(w.subj, w.q)] = w;
  });
  if (changed) saveWrong(Object.values(next));
}
migrateWrongQuestions();

function recordWrongs(qs) {
  var list = loadWrong();
  var map = {}; list.forEach(function (w) { map[wkey(w.subj, w.q)] = w; });
  qs.forEach(function (q) {
    var k = wkey(q.subj, q.q);
    if (q.sel === q.ans) { delete map[k]; }            // 맞히면 목록에서 제거
    else { map[k] = { subj: q.subj, q: String(q.q).slice(0, 60) }; }
  });
  saveWrong(Object.keys(map).map(function (k) { return map[k]; }));
}
function reviewPool() {   // 누적 오답 → 실제 문항으로 복원
  var out = [];
  loadWrong().forEach(function (w) {
    var pool = poolOf(w.subj);
    var src = pool.filter(function (x) { return String(x.q).slice(0, 60) === w.q; })[0];
    if (src) out.push(src);
  });
  return out;
}
function startReviewExam() {
  if (!examOpen()) return askCode(startReviewExam);   // 시험은 이번 주 코드로만(아래 「시험 잠금」)
  var pool = reviewPool();
  if (!pool.length) { alert('복습할 오답이 없어요.'); return; }
  var mins = Math.max(5, Math.ceil(pool.length * 0.75));
  exam = { qs: shuffle(pool).map(makeQ), idx: 0, minutes: mins, deadline: 0, timer: null, startTime: Date.now(), isReview: true, title: '오답 다시 풀기' };
  exam.deadline = Date.now() + mins * 60000;
  if (window.CBTExam) return cbtRun();
  if (window.CBTHome) CBTHome.hide();   // 공용 시험 화면을 못 불러왔을 때 — 예전 시험 화면이 첫 화면 밑에 깔리지 않게
  hide('start'); hide('result'); hide('review'); show('exam');
  $('totalCnt').textContent = exam.qs.length;
  startTimer();
  renderQ();
}

/* ---------- 시작 화면 ---------- */
var MODES = [
  { nm: '실전 모의고사', ds: '60문항 · 60분 · 3과목', counts: { comp: 20, excel: 20, access: 20 }, min: 60 },
  { nm: '하프 모의고사', ds: '30문항 · 30분 · 3과목', counts: { comp: 10, excel: 10, access: 10 }, min: 30 },
  { nm: '컴퓨터 일반만', ds: '20문항 · 20분', counts: { comp: 20 }, min: 20 },
  { nm: '스프레드시트만', ds: '20문항 · 20분', counts: { excel: 20 }, min: 20 },
  { nm: '데이터베이스만', ds: '20문항 · 20분', counts: { access: 20 }, min: 20 },
];
function renderStart() {
  hide('loading'); hide('exam'); hide('result'); hide('review');
  if (window.CBTHome) { hide('start'); return homeRender(); }   // 공용 첫 화면 틀(links/cbt-home.js). 못 불러오면 아래 예전 화면
  show('start');
  var box = $('modeList'); box.innerHTML = '';
  // 누적 오답이 있으면 맨 위에 복습 카드
  var wn = loadWrong().length;
  if (wn) {
    var rv = document.createElement('div');
    rv.className = 'modecard';
    rv.style.borderColor = 'var(--warn)';
    rv.innerHTML = '<div><div class="nm">🔁 오답 다시 풀기</div>' +
      '<div class="ds">회차를 넘어 쌓인 <b style="color:var(--warn)">' + wn + '문항</b> · 맞히면 목록에서 빠져요</div></div>' +
      '<div style="color:var(--warn);font-weight:800">▶</div>';
    rv.onclick = function () { startReviewExam(); };
    box.appendChild(rv);
  }
  MODES.forEach(function (m, i) {
    var el = document.createElement('div');
    el.className = 'modecard';
    el.innerHTML = '<div><div class="nm">' + m.nm + '</div><div class="ds">' + m.ds + '</div></div>' +
      '<div style="color:var(--pri2);font-weight:800">▶</div>';
    el.onclick = function () { startExam(m); };
    box.appendChild(el);
  });
}

/* ---------- 첫 화면 — 공용 틀 links/cbt-home.js ----------
   11개 CBT 도구가 같은 배치·같은 밝은 색(시험 화면과 같음)을 쓴다. 내용과 단추가 할 일만 여기서 넘긴다.
   예전 #start 화면은 지우지 않는다 — 틀을 못 불러오면 그대로 쓴다.
   교사 칸(시험지 PDF 자리 #pePrint · 교사 암호 칸 #tchBox)은 예전 요소를 그대로 옮겨 담는다(nodes) —
   아래 잠금 코드가 id 로 이벤트를 걸어 두었으므로 새로 만들지 않는다(id 두 벌 함정 없음).
   시험(연습·실전·하프·과목별·오답)은 이번 주 코드로 잠긴다 — 잠겨 있으면 카드에 🔒 표시, 누르면 잠금 칸으로(askCode). */
function homeRender() {
  var wn = loadWrong().length, rk = null, open = examOpen(), teacher = isTeacherNow(), LB = open ? '' : '🔒 코드';
  try { if (window.Rank) rk = Rank.get(); } catch (e) { }
  var modes = [
    { id: 'learn', kind: 'learn', icon: '📘', title: '개념 먼저 배우기', desc: '컴활 1급 필기 개념게임 — 단원별로 정답을 보며 익혀요',
      href: 'https://hongyul67-cpu.github.io/comhwal/' },
    { id: 'practice', kind: 'practice', icon: '✏️', title: '바로 채점 연습', desc: '3과목 30문항 · 시간 제한 없음 · 고르면 바로 정답·해설',
      badge: LB, onClick: startPractice },
    { id: 'exam', kind: 'exam', icon: '🎲', title: '실전 모의고사', desc: MODES[0].ds + ' · 합격 판정', primary: true,
      badge: LB, onClick: function () { startExam(MODES[0]); } },
    { id: 'review', kind: 'review', icon: '🔁', title: '오답 다시 풀기',
      desc: wn ? '회차를 넘어 쌓인 오답 · 맞히면 목록에서 빠져요' : '아직 쌓인 오답이 없어요', badge: wn ? (open ? '' : '🔒 ') + wn + '문항' : '', disabled: !wn,
      onClick: startReviewExam }
  ];
  var secs = [];
  secs.push({ id: 'random', type: 'list', title: '🎯 하프 · 과목별 모의고사', desc: '문제 은행에서 랜덤으로 · 시간 제한 있음', items: [
    { id: 'half', kind: 'exam', title: MODES[1].nm, meta: MODES[1].ds, badge: LB, onClick: function () { startExam(MODES[1]); } },
    { id: 'subj1', kind: 'exam', title: '1과목 ' + MODES[2].nm, meta: MODES[2].ds, badge: LB, onClick: function () { startExam(MODES[2]); } },
    { id: 'subj2', kind: 'exam', title: '2과목 ' + MODES[3].nm, meta: MODES[3].ds, badge: LB, onClick: function () { startExam(MODES[3]); } },
    { id: 'subj3', kind: 'exam', title: '3과목 ' + MODES[4].nm, meta: MODES[4].ds, badge: LB, onClick: function () { startExam(MODES[4]); } }
  ] });
  secs.push({ id: 'files', type: 'list', title: '📎 자료', items: [
    { id: 'xlsx', kind: 'link', title: '📗 엑셀 예제파일 내려받기', meta: '이론 체험 + 실기 예제 — 내려받아 엑셀에서 바로 연습',
      href: 'https://hongyul67-cpu.github.io/comhwal-excel/excel-files.html', target: '_blank' }
  ] });

  CBTHome.render({
    tool: '컴퓨터활용능력 1급 필기', icon: '💻', sub: 'CBT 모의고사 · 실제 시험처럼 풀고 과락·합격까지 자동 판정',
    stats: [{ value: '3과목', label: '컴퓨터·엑셀·액세스' }, { value: '60문항', label: '과목당 20문항' }, { value: '60분', label: '제한 시간' },
            { value: '60점', label: '합격(과락 40)' }].concat(rk && rk.tier ? [{ value: rk.tier.full || rk.tier.name, label: '내 계급', sub: (rk.rp || 0) + ' RP' }] : []),
    notice: '📌 <b>2027년 1월 1일 이후 시험 대비</b> — 운영체제는 <b>Windows 11</b>, 1과목에 <b>「인공지능(AI) 기초」</b> 내용을 반영한 연습용입니다. 2026년 시험과 범위가 다릅니다.',
    lock: open ? { open: true, title: teacher ? (LOCK_INFO.sem ? '시험 열림 — ' + LOCK_INFO.sem + '학기 교사 코드' : '시험 열림 — 선생님 암호') : '시험 열림 — 이번 주 코드' + (LOCK_INFO.exp ? ' (' + LOCK_INFO.exp.slice(5).replace('-', '/') + ' 전까지)' : '') } : {
      title: '시험은 이번 주 코드를 넣어야 열려요',
      desc: '선생님께 받은 <b>이번 주 코드(8자리)</b>를 넣으세요. 한 번 넣으면 이 기기에서는 그 주 동안 그냥 열려요.<br>' +
            '<b>개념 먼저 배우기</b>·엑셀 예제파일은 코드 없이 볼 수 있어요.',
      html: '<div class="ch-row"><input class="ch-input" id="lockPw" type="password" autocomplete="off" placeholder="이번 주 코드 또는 선생님 암호">' +
            '<button type="button" class="ch-btn pri" id="lockGo">열기</button></div><div id="lockMsg" class="lk-m"></div>',
      after: function (el) {
        var inp = el.querySelector('#lockPw'), btn = el.querySelector('#lockGo');
        btn.onclick = function () { var pw = inp.value.replace(/\s+/g, ''); if (!pw) { inp.focus(); return; } unlockLock(pw, false); };
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) btn.click(); });
      }
    },
    modes: modes,
    sections: secs,
    teacher: {
      html: (teacher ? '<div class="ch-muted">이번 주 학생 코드</div><div style="font-size:24px;font-weight:900;letter-spacing:.08em;margin:2px 0 10px" id="tWeek">…</div>' : '') +
            '<div class="ch-row"><button type="button" class="ch-btn" data-ch="slides" id="slidesBtn">📽️ 수업 슬라이드 열기</button></div>',
      nodes: [$('pePrint'), $('tchBox')],
      after: function (el) {
        el.querySelector('#slidesBtn').onclick = function () { var b = $('openBoard'); if (b) b.click(); };
        if (teacher) weekNow().then(function (c) {
          var w = el.querySelector('#tWeek'); if (w) w.textContent = c ? c.slice(0, 4) + ' ' + c.slice(4) : '–';
        });
      }
    },
    foot: '문제 은행은 <b>컴활 1급 필기 개념게임</b>과 공유됩니다.<br>합격 기준 — 매 과목 100점 만점 환산 · 한 과목이라도 <b>40점 미만이면 과락</b> · 과락 없이 <b>평균 60점 이상</b>이면 합격'
  });
  if (window.PrintExam) PrintExam.refresh();
}

/* 바로 채점 연습 — 공용 시험 화면의 연습 모드(practice). 고르면 그 자리에서 맞음/틀림·해설, 문항마다 채점 1회.
   틀린 문항은 누적 오답에 쌓인다(오답 다시 풀기). 계급 점수(RP)는 주지 않는다 — 실전·하프·과목별·오답에서만. */
var PRACTICE = { nm: '바로 채점 연습', counts: { comp: 10, excel: 10, access: 10 } };
function startPractice() {
  if (!examOpen()) return askCode(startPractice);
  if (!window.CBTExam) { alert('연습 화면을 불러오지 못했습니다. 새로고침해 주세요.'); return; }
  exam = buildExam(PRACTICE.counts, 0);
  exam.title = PRACTICE.nm; exam.isPractice = true;
  if (!exam.qs.length) { alert('문제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
  cbtRun();
}

/* ---------- 시험 진행 ---------- */
function startExam(m) {
  if (!examOpen()) return askCode(function () { startExam(m); });
  exam = buildExam(m.counts, m.min);
  exam.title = m.nm;                 // 활동 이름(실전/하프/과목별) — 시트의 '활동' 열과 루브릭 판정에 쓰인다
  if (!exam.qs.length) { alert('문제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
  exam.deadline = Date.now() + m.min * 60000;
  if (window.CBTExam) return cbtRun();
  if (window.CBTHome) CBTHome.hide();   // 공용 시험 화면을 못 불러왔을 때 — 예전 시험 화면이 첫 화면 밑에 깔리지 않게
  hide('start'); hide('result'); hide('review'); show('exam');
  $('totalCnt').textContent = exam.qs.length;
  startTimer();
  renderQ();
}
/* 시험·결과 화면은 공용 cbt-exam.js (11개 CBT 도구가 같은 모양, 실제 시험장 형식).
   채점 뒤 기록(누적 오답·계급·결과 제출)은 이 파일이 그대로 한다. 못 불러오면 아래 예전 화면 */
function cbtRun() {
  var ex = exam, rev = !!ex.isReview, prac = !!ex.isPractice;
  hide('start'); hide('result'); hide('review'); hide('exam');
  CBTExam.start({
    tool: '컴퓨터활용능력 1급 필기', title: ex.title || '모의고사', practice: prac,
    items: ex.qs.map(function (q, i) {
      return { q: q.q, o: q.opts.map(function (o) { return o.t; }), a: q.ans, subject: q.subjName, no: i + 1,
        e: q.ex + (window.EXFIG ? EXFIG.html({ subj: q.subj, q: q.q, a: q.opts[q.ans] && q.opts[q.ans].t, ex: q.ex }) : '') };
    }),
    minutes: prac ? undefined : ex.minutes, calc: true,
    pass: (rev || prac) ? false : { score: PASS_AVG, subjectMin: FAIL_UNDER, by: 'subjectAvg', exactAverage: true },
    subjects: SUBJECTS.map(function (s) { return s.name; }),
    retryText: rev ? '오답 다시 풀기' : '새 문제로 다시',
    onRetry: function () {
      if (rev) { if (loadWrong().length) startReviewExam(); else renderStart(); return; }
      if (prac) { startPractice(); return; }
      startExam(MODES.filter(function (m) { return m.nm === ex.title; })[0] || MODES[0]);
    },
    onExit: function () { renderStart(); },
    onFinish: function (r) {
      exam = ex;
      ex.qs.forEach(function (q, i) { q.sel = r.answers[i] == null ? null : r.answers[i]; });
      ex.result = grade();
      ex.durationSec = r.sec;
      // 누적 오답 갱신(맞힌 건 제거, 틀린 건 추가). 연습은 중간에 끝낼 수 있어 고른 문항만 — 안 푼 문항까지 오답으로 쌓지 않는다
      recordWrongs(prac ? ex.qs.filter(function (q) { return q.sel !== null; }) : ex.qs);
      var res = ex.result;
      if (window.RankKit && !prac) RankKit.award(Math.round(res.avg || (res.totalCorrect / res.totalQ * 100)), '컴활 1급 필기');
      return { html: (prac ? '<div style="font-size:14px;margin-bottom:6px">틀린 문제는 <b>오답 다시 풀기</b>에 쌓였어요 · 쌓인 오답 <b style="color:#c2410c">' + loadWrong().length + '문항</b></div>' : '') +
        (rev ? '<div style="font-size:14px;margin-bottom:6px">맞힌 문제는 오답 목록에서 빠졌어요 · 남은 오답 <b style="color:#c2410c">' + loadWrong().length + '문항</b></div>' : '') +
        submitBtnHtml() };
    }
  });
}
function startTimer() {
  clearInterval(exam.timer);
  tick();
  exam.timer = setInterval(tick, 1000);
}
function tick() {
  var left = Math.max(0, Math.round((exam.deadline - Date.now()) / 1000));
  var mm = Math.floor(left / 60), ss = left % 60;
  var el = $('timer');
  el.textContent = pad2(mm) + ':' + pad2(ss);
  el.classList.toggle('warn', left <= 300);
  if (left <= 0) { clearInterval(exam.timer); doSubmit(true); }
}
function answeredCount() {
  return exam.qs.filter(function (q) { return q.sel !== null; }).length;
}
function renderQ() {
  var q = exam.qs[exam.idx];
  var total = exam.qs.length;
  $('subjTag').textContent = q.subjName;
  $('answeredCnt').textContent = answeredCount();
  var opts = q.opts.map(function (o, i) {
    return '<div class="opt' + (q.sel === i ? ' sel' : '') + '" onclick="pick(' + i + ')">' +
      '<div class="k">' + 'ABCD'[i] + '</div><div>' + o.t + '</div></div>';
  }).join('');
  $('qhost').innerHTML =
    '<div class="qcard">' +
      '<div class="qmeta"><div class="no">' + (exam.idx + 1) + ' / ' + total + ' · ' + q.subjName + '</div>' +
        '<button class="flagbtn' + (q.flag ? ' on' : '') + '" onclick="toggleFlag()">🚩 다시 볼 문제</button></div>' +
      '<div class="qtext">' + q.q + '</div>' +
      '<div class="opts">' + opts + '</div>' +
    '</div>';
  $('prevBtn').disabled = exam.idx === 0;
  $('nextBtn').textContent = exam.idx === total - 1 ? '끝 · 제출하기' : '다음 →';
}
function pick(i) {
  exam.qs[exam.idx].sel = i;
  renderQ();
}
function toggleFlag() {
  exam.qs[exam.idx].flag = !exam.qs[exam.idx].flag;
  renderQ();
}
function go(d) {
  if (d > 0 && exam.idx === exam.qs.length - 1) { confirmSubmit(); return; }
  exam.idx = Math.min(exam.qs.length - 1, Math.max(0, exam.idx + d));
  renderQ();
}
function jump(i) { exam.idx = i; closePalette(); renderQ(); }

/* ---------- 팔레트 ---------- */
function openPalette() {
  var total = exam.qs.length;
  var cells = exam.qs.map(function (q, i) {
    var cls = 'pcell' + (q.sel !== null ? ' answered' : '') + (q.flag ? ' flagged' : '') + (i === exam.idx ? ' cur' : '');
    return '<div class="' + cls + '" onclick="jump(' + i + ')">' + (i + 1) + '</div>';
  }).join('');
  var d = document.createElement('div');
  d.className = 'drawer'; d.id = 'paletteDrawer';
  d.onclick = function (e) { if (e.target === d) closePalette(); };
  d.innerHTML = '<div class="panel"><div class="row" style="justify-content:space-between">' +
    '<b>문제 이동 (' + answeredCount() + '/' + total + ' 완료)</b>' +
    '<button class="btn ghost" style="padding:6px 12px" onclick="closePalette()">닫기</button></div>' +
    '<div class="palette">' + cells + '</div>' +
    '<div class="legend"><span><i style="background:var(--pri)"></i>푼 문제</span>' +
    '<span><i style="background:var(--card2);outline:2px solid var(--warn)"></i>다시 볼 문제</span>' +
    '<span><i style="background:var(--card2)"></i>안 푼 문제</span></div>' +
    '<button class="btn green" style="width:100%;margin-top:16px" onclick="closePalette();confirmSubmit()">답안 제출하기</button>' +
    '</div>';
  document.body.appendChild(d);
  document.body.classList.add('dw-open');   /* 떠 있는 위젯 숨기기 */
}
function closePalette() {
  var d = $('paletteDrawer'); if (d) d.remove();
  document.body.classList.remove('dw-open');
}

/* ---------- 제출·채점 ---------- */
function confirmSubmit() {
  var un = exam.qs.length - answeredCount();
  var msg = un > 0 ? ('아직 풀지 않은 문제가 ' + un + '개 있습니다.\n제출하시겠어요?') : '답안을 제출하시겠어요?';
  if (confirm(msg)) doSubmit(false);
}
function grade() {
  var per = {};
  SUBJECTS.forEach(function (s) { per[s.key] = { total: 0, correct: 0, name: s.name }; });
  exam.qs.forEach(function (q) {
    per[q.subj].total++;
    if (q.sel === q.ans) per[q.subj].correct++;
  });
  var used = SUBJECTS.filter(function (s) { return per[s.key].total > 0; });
  var scores = used.map(function (s) {
    var p = per[s.key];
    return { key: s.key, name: p.name, correct: p.correct, total: p.total, score: Math.round(p.correct / p.total * 100) };
  });
  var exact = scores.reduce(function (a, x) { return a + x.correct * 100 / x.total; }, 0) / scores.length;
  var avg = Math.round(exact * 100) / 100;
  var hasFail = scores.some(function (x) { return x.correct * 100 < x.total * FAIL_UNDER; });
  var pass = !hasFail && exact >= PASS_AVG;
  var totalCorrect = exam.qs.filter(function (q) { return q.sel === q.ans; }).length;
  return { scores: scores, avg: avg, pass: pass, hasFail: hasFail, totalCorrect: totalCorrect, totalQ: exam.qs.length };
}
function doSubmit(auto) {
  clearInterval(exam.timer);
  closePalette();
  exam.result = grade();
  exam.durationSec = Math.round((Date.now() - exam.startTime) / 1000);
  recordWrongs(exam.qs);          // 누적 오답 갱신(맞힌 건 제거, 틀린 건 추가)
  showResult(auto);
}

function showResult(auto) {
  hide('exam'); hide('review'); show('result');
  var r = exam.result;
  // 오답 복습 회차는 합격/불합격 판정 대신 정답률만 보여줌
  var isRev = !!exam.isReview;
  var verdict = isRev ? (r.totalCorrect + ' / ' + r.totalQ) : (r.pass ? '합격' : '불합격');
  var emoji = isRev ? (r.avg >= 80 ? '🎉' : '💪') : (r.pass ? '🎉' : '💪');
  var ss = r.scores.map(function (x) {
    var failMark = x.score < FAIL_UNDER ? '<div class="flag">과락</div>' : '';
    return '<div class="ss"><div class="nm">' + x.name + '</div>' +
      '<div class="sc' + (x.score < FAIL_UNDER ? ' fail' : '') + '">' + x.score + '</div>' +
      '<div class="nm">' + x.correct + '/' + x.total + '</div>' + failMark + '</div>';
  }).join('');
  var wrongN = r.totalQ - r.totalCorrect;
  /* 랭킹전 — 채점 후 RP 정산 (평균 점수 기준) */
  if (window.RankKit) RankKit.award(Math.round(r.avg || (r.totalCorrect / r.totalQ * 100)), '컴활 1급 필기');
  var sub = auto ? '<div style="color:var(--no);font-size:13px;margin-bottom:6px">⏰ 시간 종료로 자동 제출됨</div>' : '';
  $('result').innerHTML =
    '<div class="result">' + sub +
      '<div style="font-size:48px">' + emoji + '</div>' +
      '<div class="verdict ' + (isRev ? (r.avg >= 60 ? 'pass' : 'fail') : (r.pass ? 'pass' : 'fail')) + '">' + verdict + '</div>' +
      '<div class="totscore">' + (isRev ? '오답 복습' : '평균') + ' <b style="color:var(--tx)">' + r.avg + '점</b> · 정답 ' + r.totalCorrect + '/' + r.totalQ +
        ' · 소요 ' + Math.floor(exam.durationSec / 60) + '분</div>' +
      (isRev ? '<div style="color:var(--tx2);font-size:13px;margin:6px 0">맞힌 문제는 오답 목록에서 빠졌어요 · 남은 오답 <b style="color:var(--warn)">' + loadWrong().length + '문항</b></div>' : '') +
      '<div class="subjscores">' + ss + '</div>' +
      (!isRev && r.hasFail ? '<div style="color:var(--no);font-size:13px;margin-bottom:8px">한 과목 이상 40점 미만(과락)입니다.</div>' : '') +
      submitBtnHtml() +
      '<div class="row" style="justify-content:center;margin-top:8px;flex-wrap:wrap">' +
        '<button class="btn sec" onclick="openReview()">📝 오답노트 (' + wrongN + ')</button>' +
        '<button class="btn" onclick="renderStart()">다시 풀기</button>' +
      '</div>' +
    '</div>';
}

/* ---------- 결과 제출(collector) ---------- */
function submitEnabled() {
  return !!(window.ResultCollector && ResultCollector.config && ResultCollector.config.endpoint);
}
function submitBtnHtml() {
  
  return '<div class="row" style="justify-content:center;margin:6px 0 12px">' +
    '<button class="btn green" id="cbtSubmit" onclick="submitResult()">📤 선생님께 결과 제출</button></div>';
}
/* 틀린 문제를 "무엇을 틀렸는지"로 (규약 §1 ②) — "7번 하이퍼링크→인덱스" */
function rcShort(t, len) {
  t = String(t == null ? '' : t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > len ? t.slice(0, len - 1) + '\u2026' : t;
}
function rcWrongList() {
  var qs = (typeof exam !== 'undefined' && exam.qs) ? exam.qs : [];
  var out = [];
  qs.forEach(function (q, i) {
    if (q.sel === q.ans) return;
    var ch = q.choices || q.opts || [];
    var txt = function (o) { return (o && typeof o === 'object') ? (o.t != null ? o.t : o.text) : o; };
    var mine = (q.sel != null && ch[q.sel] != null) ? rcShort(txt(ch[q.sel]), 16) : '\ubb34\uc751\ub2f5';
    var ans = (ch[q.ans] != null) ? rcShort(txt(ch[q.ans]), 16) : '?';
    out.push((q.no != null ? q.no : (i + 1)) + '\ubc88 ' + mine + '\u2192' + ans);
  });
  return out;
}
function submitGuide() {
  alert(['이 링크로는 제출이 되지 않아요.', '',
    '선생님이 나눠 준 제출용 링크(주소 뒤에 ?rc=... 가 붙은 링크)로',
    '들어와야 반·번호를 입력하고 결과를 보낼 수 있습니다.', '',
    '연습은 지금 이대로 계속 하셔도 됩니다.'].join(String.fromCharCode(10)));
}
function submitResult() {
  if (!submitEnabled()) { submitGuide(); return; }
  var r = exam.result;
  ResultCollector.open({
    score: r.avg,
    correct: r.totalCorrect,
    total: r.totalQ,
    durationSec: exam.durationSec,
    labels: { score: '평균점수', correct: '맞힘', total: '문항수' },
    mode: '컴활 1급 필기 — ' + (exam.title || '모의고사') +
          (exam.isReview ? ' (복습)' : exam.isPractice ? ' (연습)' : (r.pass ? ' (합격)' : ' (불합격)')),
    extra: [exam.isPractice ? '필기 바로 채점 연습' : '필기 모의고사 응시'],
    wrong: rcWrongList(),
  });
}

/* ---------- 오답노트 ---------- */
function openReview() {
  var wrong = exam.qs.filter(function (q) { return q.sel !== q.ans; });
  hide('result'); show('review');
  $('reviewTitle').textContent = '오답노트 · ' + wrong.length + '문항';
  if (!wrong.length) {
    $('reviewHost').innerHTML = '<div class="qcard" style="text-align:center">🏆 틀린 문제가 없어요! 완벽합니다.</div>';
    return;
  }
  $('reviewHost').innerHTML = wrong.map(function (q) {
    var opts = q.opts.map(function (o, i) {
      var cls = 'opt';
      if (i === q.ans) cls += ' correct';
      else if (i === q.sel) cls += ' wrong';
      return '<div class="' + cls + '"><div class="k">' + 'ABCD'[i] + '</div><div>' + o.t +
        (i === q.ans ? ' ✔' : (i === q.sel ? ' ✖(내 답)' : '')) + '</div></div>';
    }).join('');
    var myAns = q.sel === null ? '<span style="color:var(--no)">미응답</span>' : ('ABCD'[q.sel]);
    return '<div class="reviewitem"><div class="no" style="font-size:12px;color:var(--tx2);font-weight:700;margin-bottom:6px">' +
      q.subjName + ' · ' + (q.unit || '') + '</div>' +
      '<div class="qtext" style="font-size:16px">' + q.q + '</div>' +
      '<div class="opts">' + opts + '</div>' +
      '<div class="exp"><b>해설</b><br>' + q.ex + '</div>' +
      (window.EXFIG ? EXFIG.html({ subj: q.subj, q: q.q, a: q.opts[q.ans] && q.opts[q.ans].t, ex: q.ex }) : '') +
      '</div>';
  }).join('');
}

/* ---------- 초기화 ---------- */
function init() {
  var ready = DATA.comp && DATA.comp.units && DATA.excel && DATA.access;
  if (!ready) {
    $('loading').textContent = '문제 은행을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.';
    return;
  }
  renderStart();
}
// 데이터 스크립트가 늦게 로드될 수 있어 약간의 안전장치
if (DATA.comp && DATA.excel && DATA.access) init();
else window.addEventListener('load', init);

/* =========================================================
   시험 잠금 — 이번 주 학생 코드 (2026-12-03 사용자 결정 「시험만 잠금」)
   ─────────────────────────────────────────────────────────
   문항은 전부 자작이고 개념게임(comhwal) 저장소에 공개돼 있어 숨길 것이 없다.
   그래서 문항을 암호화하지 않고, 「이번 주 코드를 아는 학생만 시험을 열게」 하는 문만 둔다.
     잠김   바로 채점 연습 · 실전 · 하프 · 과목별 · 오답 다시 풀기
     열림   개념 먼저 배우기(개념게임 링크) · 엑셀 예제파일 · 수업 슬라이드
   lock.enc(문항 없음)에는 암호마다 표식이 감싸여 있다(build_lock.py) —
     교사용 암호  → role teacher + 시크릿(ms) → 이번 주 학생 코드를 계산해 교사 칸·결과 화면에 보여 줌
     학생 코드    → role student, 그 주 월요일 ~ 다음 월요일만(기간은 암호문 안)
   저장 키 — LOCK_KEY 이 도구에서 성공한 암호 / SHARED_KEY 도구 전체 공용(만료 없는 교사 암호만).
   실패해도 공용 키는 지우지 않는다 — 다른 도구에서는 맞을 수 있다.
   문 역할이라 개발자 도구로는 넘을 수 있다(문항이 원래 공개라 상관없다).
   ========================================================= */
var LOCK_KEY = 'ch1cbt_pw_v1', SHARED_KEY = 'hong_pw_v1', SEM_KEY = 'hong_sem_v1';   // SEM_KEY 학기 교사 코드 — 도구 공용(학기 끝나면 저절로 안 맞음)
var LOCK_INFO = null, LOCK_PENDING = null;
function examOpen() { return !!LOCK_INFO; }
/* 교사 — 마스터 암호(시크릿 ms 가 들어 있음) 또는 학기 교사 코드(시크릿 대신 그 학기 학생 코드 표 codes) */
function isTeacherNow() { return !!(LOCK_INFO && LOCK_INFO.role === 'teacher' && (LOCK_INFO.ms || LOCK_INFO.codes)); }
function weekNow() {
  if (!isTeacherNow()) return Promise.resolve(null);
  var mon = lMonday(new Date());
  if (LOCK_INFO.ms) return lWeekCode(LOCK_INFO.ms, mon);
  return Promise.resolve(LOCK_INFO.codes[lIso(mon)] || null);
}
window.__weekCodeNow = weekNow;   // 결과 화면(공용 cbt-exam.js)에 「이번 주 학생 코드」 한 줄 — 교사로 열었을 때만

function lb64(x) { return Uint8Array.from(atob(x), function (c) { return c.charCodeAt(0); }); }
function lIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function lMonday(d) { var x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; }
/* 시크릿은 교사용으로 감싼 안쪽에만 있다 — 학생 코드로는 다른 주 코드를 계산할 수 없다 */
function lWeekCode(msB64, mon) {
  return crypto.subtle.importKey('raw', lb64(msB64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    .then(function (k) { return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(((LOCK_INFO && LOCK_INFO.prefix) || 'HONGW|') + lIso(mon))); })
    .then(function (buf) {
      var s = new Uint8Array(buf), n = ((s[0] << 24) >>> 0) + (s[1] << 16) + (s[2] << 8) + s[3];
      return String(n % 90000000 + 10000000);
    });
}

/* 시험 카드를 눌렀는데 아직 잠겨 있으면 — 잠금 칸으로 데려가고, 코드가 맞으면 누른 시험을 바로 연다 */
function askCode(go) {
  LOCK_PENDING = go || null;
  var inp = $('lockPw'), msg = $('lockMsg');
  if (window.CBTHome && CBTHome.isOpen() && inp) {
    var sec = inp.closest('[data-sec]') || inp;
    sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }, 250);
    if (msg) { msg.innerHTML = '🔒 시험은 <b>이번 주 코드</b>를 넣어야 열려요. 선생님께 받은 8자리를 넣어 주세요.'; msg.className = 'lk-m bad'; }
    return;
  }
  var pw = window.prompt('시험은 이번 주 코드를 넣어야 열려요.\n선생님께 받은 8자리 코드(또는 선생님 암호)를 넣어 주세요.');   // 공용 첫 화면을 못 불러왔을 때
  if (pw) unlockLock(pw.replace(/\s+/g, ''), false);
}

/* lock.enc 의 감싼 표식을 훑어 이 암호로 풀리는 것을 찾는다. salt 공유라 PBKDF2 는 1회 */
function unlockLock(pw, quiet) {
  var msg = $('lockMsg');
  function say(t, cls) {
    if (quiet) return;                                   // 저장된 암호로 조용히 열 때는 아무 말도 안 한다
    if (msg) { msg.innerHTML = t; msg.className = 'lk-m' + (cls ? ' ' + cls : ''); }
    else if (cls === 'bad') alert(t.replace(/<[^>]+>/g, ''));
  }
  say('여는 중…');
  return fetch('lock.enc', { cache: 'no-store' }).then(function (r) { return r.json(); })
    .then(function (b) {
      return crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey'])
        .then(function (base) {
          return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: lb64(b.kdf.salt), iterations: b.kdf.iter, hash: 'SHA-256' },
            base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        })
        .then(function (kek) {
          var i = 0;
          function next() {
            if (i >= b.keys.length) return Promise.reject(new Error('BADPW'));
            var k = b.keys[i++];
            return crypto.subtle.decrypt({ name: 'AES-GCM', iv: lb64(k.iv) }, kek, lb64(k.blob))
              .then(function (p) { return JSON.parse(new TextDecoder().decode(p)); }, next);
          }
          return next();
        });
    })
    .then(function (info) {
      var today = lIso(new Date()), e;
      if (info.nbf && today < info.nbf) { e = new Error('NOTYET'); e.when = info.nbf; throw e; }
      if (info.exp && today >= info.exp) { e = new Error('EXPIRED'); e.when = info.exp; throw e; }
      LOCK_INFO = info;
      try {
        localStorage.setItem(LOCK_KEY, pw);
        if (!info.exp) localStorage.setItem(SHARED_KEY, pw);   // 만료되는 학생 코드는 공용 칸에 넣지 않는다
        else if (info.role === 'teacher' && info.sem) localStorage.setItem(SEM_KEY, pw);   // 학기 교사 코드는 따로 — 한 번 넣으면 그 학기 동안 모든 도구가 교사로
      } catch (_) {}
      ['lockPw', 'tchPw'].forEach(function (id) { if ($(id)) $(id).value = ''; });
      lockPaint();
      var go = LOCK_PENDING; LOCK_PENDING = null;
      if (go && !quiet) { go(); return true; }        // 누르려던 시험을 바로 연다
      if (window.CBTHome && CBTHome.isOpen()) renderStart();
      if (!quiet) say('✅ 시험이 열렸어요!', 'ok');
      return true;
    })
    .catch(function (e) {
      var m = e && e.message;
      if (m === 'EXPIRED') say('사용 기간이 끝난 코드예요(' + e.when + '까지). 선생님께 이번 주 코드를 받으세요.', 'bad');
      else if (m === 'NOTYET') say('아직 쓸 수 없는 코드예요. ' + e.when + '부터 쓸 수 있어요.', 'bad');
      else say('코드가 맞지 않아요. 선생님께 받은 이번 주 코드(8자리)를 확인해 주세요.', 'bad');
      try { if (localStorage.getItem(LOCK_KEY) === pw) localStorage.removeItem(LOCK_KEY); } catch (_) {}   // 공용 키는 건드리지 않는다
      try { if (m === 'EXPIRED' && localStorage.getItem(SEM_KEY) === pw) localStorage.removeItem(SEM_KEY); } catch (_) {}   // 끝난 학기 교사 코드는 어느 도구에서나 끝난 것
      return false;
    });
}

/* 예전 첫 화면(틀을 못 불러왔을 때)의 교사 칸 — 교사로 열렸으면 숨긴다. 시험지 PDF 단추도 다시 그린다 */
function lockPaint() {
  var box = $('tchBox');
  if (box) box.classList.toggle('hidden', isTeacherNow());
  if (window.PrintExam) PrintExam.refresh();
}

/* =========================================================
   교사용 시험지 PDF (links/print-exam.js)
   ─────────────────────────────────────────────────────────
   교사 암호로 열었을 때만 단추가 보인다(위 잠금의 role teacher).
   시험지 묶음: 모의고사 1~4회(문제 은행을 겹치지 않게 넷으로) + 과목 전체 + 단원별.
   원본 정답이 ①·②에 몰려 있어(①97 ②94 ③37 ④18) 인쇄할 때만 보기 순서를
   문항마다 고정된 규칙으로 섞는다 — 같은 문항은 언제 뽑아도 같은 순서.
   해설에는 보기 번호가 없어 섞어도 어긋나지 않는다.
   ========================================================= */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* 같은 문항은 늘 같은 순서 — 문항 글로 만든 수로 정답 자리를 정한다 */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function item(x) {
    var t = hash(x.q) % 4, rest = x.o.filter(function (_, i) { return i !== x.a; }), o = [];
    for (var i = 0, r = 0; i < 4; i++) o.push(i === t ? x.o[x.a] : rest[r++]);
    var fig = window.EXFIG ? EXFIG.html({ subj: x.subj, q: x.q, a: x.o[x.a], ex: x.ex }) : '';
    return { q: esc(x.q), o: o.map(esc), a: t, e: esc(x.ex) + fig };
  }

  if (window.PrintExam) PrintExam.attach({
    tool: '컴퓨터활용능력 1급 필기', mount: '#pePrint',
    isTeacher: function () { return isTeacherNow(); },
    sets: function () {
      var out = [], pools = SUBJECTS.map(function (s) { return poolOf(s.key); });
      for (var k = 0; k < 4; k++) {
        var items = [], cnt = [];
        pools.forEach(function (p, si) {
          var part = p.filter(function (_, i) { return i % 4 === k; });
          cnt.push(SUBJECTS[si].label + ' ' + part.length);
          items = items.concat(part.map(item));
        });
        out.push({ id: 'mock' + (k + 1), title: '모의고사 ' + (k + 1) + '회', sub: cnt.join(' · ') + '문항',
          group: '📝 모의고사 (문제 은행을 겹치지 않게 넷으로)', items: items });
      }
      SUBJECTS.forEach(function (s, si) {
        var g = '📚 ' + s.label + ' ' + s.name;
        out.push({ id: s.key + ':all', title: s.label + ' ' + s.name + ' — 전체', group: g, items: pools[si].map(item) });
        ((DATA[s.key] && DATA[s.key].units) || []).forEach(function (u, ui) {
          var list = pools[si].filter(function (x) { return x.unit === u.name; });
          if (list.length) out.push({ id: s.key + ':' + ui, title: s.label + ' ' + u.name, group: g, items: list.map(item) });
        });
      });
      return out;
    }
  });

  /* 예전 교사 칸(#tchBox)도 같은 잠금으로 연다 + 전에 열었으면 조용히 다시 연다(이 도구 것 → 공용 것) */
  function boot() {
    var open = $('tchOpen'), form = $('tchForm'), inp = $('tchPw'), go = $('tchGo');
    if (open) open.onclick = function () { form.classList.toggle('hidden'); if (!form.classList.contains('hidden')) inp.focus(); };
    if (go) go.onclick = function () {
      var pw = inp.value.replace(/\s+/g, '');
      if (!pw) { inp.focus(); return; }
      $('tchMsg').textContent = '확인하는 중…';
      unlockLock(pw, true).then(function (ok) {
        $('tchMsg').textContent = !ok ? '암호가 맞지 않아요.' : isTeacherNow() ? '' : '학생 코드로 열렸어요 — 시험지 PDF 는 선생님 암호로만 만들 수 있어요.';
      });
    };
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) go.click(); });
    lockPaint();
    var t = [];
    try { [LOCK_KEY, SHARED_KEY, SEM_KEY].forEach(function (k) { var v = localStorage.getItem(k); if (v && t.indexOf(v) < 0) t.push(v); }); } catch (e) {}
    (function next(i) { if (i < t.length) unlockLock(t[i], true).then(function (ok) { if (!ok) next(i + 1); }); })(0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
