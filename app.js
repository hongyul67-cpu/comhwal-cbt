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
  var pool = reviewPool();
  if (!pool.length) { alert('복습할 오답이 없어요.'); return; }
  var mins = Math.max(5, Math.ceil(pool.length * 0.75));
  exam = { qs: shuffle(pool).map(makeQ), idx: 0, minutes: mins, deadline: 0, timer: null, startTime: Date.now(), isReview: true, title: '오답 다시 풀기' };
  exam.deadline = Date.now() + mins * 60000;
  if (window.CBTExam) return cbtRun();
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
  hide('loading'); hide('exam'); hide('result'); hide('review'); show('start');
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

/* ---------- 시험 진행 ---------- */
function startExam(m) {
  exam = buildExam(m.counts, m.min);
  exam.title = m.nm;                 // 활동 이름(실전/하프/과목별) — 시트의 '활동' 열과 루브릭 판정에 쓰인다
  if (!exam.qs.length) { alert('문제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'); return; }
  exam.deadline = Date.now() + m.min * 60000;
  if (window.CBTExam) return cbtRun();
  hide('start'); hide('result'); hide('review'); show('exam');
  $('totalCnt').textContent = exam.qs.length;
  startTimer();
  renderQ();
}
/* 시험·결과 화면은 공용 cbt-exam.js (11개 CBT 도구가 같은 모양, 실제 시험장 형식).
   채점 뒤 기록(누적 오답·계급·결과 제출)은 이 파일이 그대로 한다. 못 불러오면 아래 예전 화면 */
function cbtRun() {
  var ex = exam, rev = !!ex.isReview;
  hide('start'); hide('result'); hide('review'); hide('exam');
  CBTExam.start({
    tool: '컴퓨터활용능력 1급 필기', title: ex.title || '모의고사',
    items: ex.qs.map(function (q, i) {
      return { q: q.q, o: q.opts.map(function (o) { return o.t; }), a: q.ans, subject: q.subjName, no: i + 1,
        e: q.ex + (window.EXFIG ? EXFIG.html({ subj: q.subj, q: q.q, a: q.opts[q.ans] && q.opts[q.ans].t, ex: q.ex }) : '') };
    }),
    minutes: ex.minutes, calc: true,
    pass: rev ? false : { score: PASS_AVG, subjectMin: FAIL_UNDER, by: 'subjectAvg' },
    subjects: SUBJECTS.map(function (s) { return s.name; }),
    retryText: rev ? '오답 다시 풀기' : '새 문제로 다시',
    onRetry: function () {
      if (rev) { if (loadWrong().length) startReviewExam(); else renderStart(); return; }
      startExam(MODES.filter(function (m) { return m.nm === ex.title; })[0] || MODES[0]);
    },
    onExit: function () { renderStart(); },
    onFinish: function (r) {
      exam = ex;
      ex.qs.forEach(function (q, i) { q.sel = r.answers[i] == null ? null : r.answers[i]; });
      ex.result = grade();
      ex.durationSec = r.sec;
      recordWrongs(ex.qs);          // 누적 오답 갱신(맞힌 건 제거, 틀린 건 추가)
      var res = ex.result;
      if (window.RankKit) RankKit.award(Math.round(res.avg || (res.totalCorrect / res.totalQ * 100)), '컴활 1급 필기');
      return { html: (rev ? '<div style="font-size:14px;margin-bottom:6px">맞힌 문제는 오답 목록에서 빠졌어요 · 남은 오답 <b style="color:#c2410c">' + loadWrong().length + '문항</b></div>' : '') +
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
  var avg = Math.round(scores.reduce(function (a, x) { return a + x.score; }, 0) / scores.length);
  var hasFail = scores.some(function (x) { return x.score < FAIL_UNDER; });
  var pass = !hasFail && avg >= PASS_AVG;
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
          (exam.isReview ? ' (복습)' : (r.pass ? ' (합격)' : ' (불합격)')),
    extra: ['필기 모의고사 응시'],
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
   교사용 시험지 PDF (links/print-exam.js)
   ─────────────────────────────────────────────────────────
   이 도구는 문항이 전부 자작이라 잠금이 없다. 그래서 교사인지 가리는
   작은 표식 파일(teacher.enc, 문항 없음)을 교사 암호로 풀어 본다.
     · 다른 잠금 도구에서 교사 암호로 연 적이 있으면 공용 칸(hong_pw_v1)으로 저절로 확인
     · 아니면 시작 화면의 「🖨️ 시험지 PDF 만들기 (선생님용)」에서 암호를 넣는다
   학생 주간 코드로는 풀리지 않는다(표식 안에 교사용만 있다).
   시험지 묶음: 모의고사 1~4회(문제 은행을 겹치지 않게 넷으로) + 과목 전체 + 단원별.
   원본 정답이 ①·②에 몰려 있어(①97 ②94 ③37 ④18) 인쇄할 때만 보기 순서를
   문항마다 고정된 규칙으로 섞는다 — 같은 문항은 언제 뽑아도 같은 순서.
   해설에는 보기 번호가 없어 섞어도 어긋나지 않는다.
   ========================================================= */
(function () {
  var SHARED_KEY = 'hong_pw_v1';
  var TCH = false;

  function b64(x) { return Uint8Array.from(atob(x), function (c) { return c.charCodeAt(0); }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* teacher.enc 를 이 암호로 풀어 role 이 teacher 인지 본다 */
  function checkPw(pw) {
    return fetch('teacher.enc', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (b) {
        return crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey'])
          .then(function (base) {
            return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(b.kdf.salt), iterations: b.kdf.iter, hash: 'SHA-256' },
              base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
          })
          .then(function (kek) {
            var i = 0;
            function next() {
              if (i >= b.keys.length) return false;
              var k = b.keys[i++];
              return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(k.iv) }, kek, b64(k.blob))
                .then(function (p) { return JSON.parse(new TextDecoder().decode(p)).role === 'teacher'; }, next);
            }
            return next();
          });
      })
      .catch(function () { return false; });
  }

  function paint() {
    var box = $('tchBox');
    if (box) box.classList.toggle('hidden', TCH);
    if (window.PrintExam) PrintExam.refresh();
  }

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
    isTeacher: function () { return TCH; },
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

  function boot() {
    var open = $('tchOpen'), form = $('tchForm'), inp = $('tchPw'), go = $('tchGo'), msg = $('tchMsg');
    if (open) open.onclick = function () { form.classList.toggle('hidden'); if (!form.classList.contains('hidden')) inp.focus(); };
    if (go) go.onclick = function () {
      var pw = inp.value.replace(/\s+/g, '');
      if (!pw) { inp.focus(); return; }
      msg.textContent = '확인하는 중…';
      checkPw(pw).then(function (ok) {
        if (!ok) { msg.textContent = '선생님 암호가 아니에요. (학생 코드로는 시험지를 만들 수 없어요)'; return; }
        TCH = true; inp.value = ''; msg.textContent = '';
        try { localStorage.setItem(SHARED_KEY, pw); } catch (e) {}   // 다른 잠금 도구와 같은 공용 칸
        paint();
      });
    };
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
    var saved = null; try { saved = localStorage.getItem(SHARED_KEY); } catch (e) {}
    paint();
    if (saved) checkPw(saved).then(function (ok) { if (ok) { TCH = true; paint(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
