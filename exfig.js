/* ══════════════════════════════════════════════════════════════
   컴활 1급 필기 CBT — 해설 그림 (해설04 · 2026-10-01)
   공용 그리기 도우미 links/fig.js 를 쓴다. index.html 이 fig.js → figs.js → 이 파일 순서로 부른다.

   무엇에 쓰나
     모의고사를 제출한 뒤 여는 「오답노트」의 해설 아래에 그 문제에 맞는 그림을 붙인다.
     그림은 채점이 끝난 뒤에만 그려진다 — 문제 화면에는 넣지 않는다(정답 유출 3원칙).
     보기 번호(A~D)는 그림에 쓰지 않는다 — 보기 순서가 풀 때마다 섞이기 때문.

   그림은 어디서 오나
     figs.js — 컴활1급 필기 개념게임(comhwal)의 그림을 그대로 복사한 것. 문제 은행이 같으므로 그림도 같다.
     아래 NEW — 이 CBT 해설에만 필요한 그림(개념게임에 없는 주제).

   규칙 한 줄의 모양
     [그림 키, 찾는 말(정규식), { s:'과목', not:빼는 말 }]
       찾는 말 — 문제 · 정답 보기 · 해설 글자를 이어 붙인 것에서 찾는다.
       s       — comp(1과목) · excel(2과목) · access(3과목). 같은 말이 과목마다 뜻이 다를 때
                 (엑셀의 「유효성 검사」 · 액세스의 「유효성 검사 규칙」 등)
     순서 = 우선순위. 해설 하나에 그림은 최대 2장(앞에 있는 것부터).
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── 이 CBT 에서 새로 그린 그림 ───────────────────── */
  var NEW = {};
  (function () {
    var F = window.FIG;
    if (!F) return;
    var C = F.C, t = F.t, box = F.box, line = F.line, arrow = F.arrow;

    /* 페이지 나누기 미리 보기 — 자동은 점선, 직접 넣은 것은 실선. 파란 선을 끌어 옮긴다 */
    NEW.pagebreak = {
      cap: '페이지 나누기 미리 보기 — 파란 선이 쪽의 경계. 저절로 생긴 선은 점선, 직접 넣거나 옮긴 선은 실선',
      draw: function () {
        var s = '';
        /* 시트 눈금 */
        var x0 = 40, y0 = 42, cw = 50, rh = 22, cols = 8, rows = 9;
        for (var r = 0; r <= rows; r++) s += line(x0, y0 + r * rh, x0 + cols * cw, y0 + r * rh, { c: C.grayM, w: 0.8 });
        for (var c = 0; c <= cols; c++) s += line(x0 + c * cw, y0, x0 + c * cw, y0 + rows * rh, { c: C.grayM, w: 0.8 });
        /* 1쪽 · 2쪽 워터마크 */
        s += t(x0 + 2.5 * cw, y0 + 2.6 * rh, '1 페이지', { size: 22, b: 1, c: C.grayM, halo: false });
        s += t(x0 + 6.5 * cw, y0 + 2.6 * rh, '2 페이지', { size: 22, b: 1, c: C.grayM, halo: false });
        s += t(x0 + 2.5 * cw, y0 + 7.4 * rh, '3 페이지', { size: 22, b: 1, c: C.grayM, halo: false });
        /* 인쇄 영역 바깥 테두리 */
        s += box(x0, y0, cols * cw, rows * rh, { fill: 'none', c: C.blue, w: 3, r: 0 });
        /* 자동 페이지 나누기(점선, 세로) */
        s += line(x0 + 5 * cw, y0, x0 + 5 * cw, y0 + rows * rh, { c: C.blue, w: 3, dash: '7 5' });
        /* 수동 페이지 나누기(실선, 가로) */
        s += line(x0, y0 + 5 * rh, x0 + cols * cw, y0 + 5 * rh, { c: C.blue, w: 3 });
        /* 설명 */
        s += arrow(x0 + 5 * cw + 40, y0 - 18, x0 + 5 * cw + 4, y0 - 2, { c: C.ink, w: 1.2, head: 7 });
        s += t(x0 + 5 * cw + 44, y0 - 22, '자동 — 점선', { size: 15, b: 1, a: 's' });
        /* 「2 페이지」 글자와 겹쳐 빈 4쪽 자리로 옮김 (12-08 검수) */
        s += arrow(x0 + 6.5 * cw, y0 + 5 * rh + 16, x0 + 6.5 * cw, y0 + 5 * rh + 4, { c: C.ink, w: 1.2, head: 7 });
        s += t(x0 + 6.5 * cw, y0 + 5 * rh + 34, '수동 — 실선', { size: 15, b: 1, a: 'm' });
        s += t(240, y0 + rows * rh + 26, '선을 끌어 옮기면 쪽이 바뀐다 · 이 보기에서도 입력 · 편집이 된다', { size: 14, c: C.sub, a: 'm' });
        return F.svg(480, 290, s);
      }
    };
  })();

  /* ── 해설 ↔ 그림 연결 규칙 ─────────────────────────── */
  var R = [
    /* ── 1과목 컴퓨터 일반 ── */
    ['stored', /프로그램 내장|ENIAC|EDSAC|폰 ?노이만/, { s: 'comp' }],
    ['gen', /세대|집적도|SSI|VLSI|집적회로/, { s: 'comp', not: /DRAM|SRAM/ }],
    ['digana', /아날로그 컴퓨터|디지털 컴퓨터|하이브리드/, { s: 'comp' }],
    ['datahier', /구성 단위|니블/, { s: 'comp' }],
    ['bits', /워드\(Word\)|한 번에 처리/, { s: 'comp' }],
    ['codes', /BCD|ASCII|EBCDIC|유니코드/, { s: 'comp' }],
    ['hamming', /해밍/, { s: 'comp' }],
    ['parity', /패리티/, { s: 'comp' }],
    ['crc', /CRC|순환 ?중복/, { s: 'comp' }],
    ['fixfloat', /부동 ?소수점|고정 ?소수점/, { s: 'comp' }],
    ['hier', /빠른 순|가장 빠른|속도가 빠른 것/, { s: 'comp' }],
    ['acc', /누산기/, { s: 'comp' }],
    ['fetch', /MAR|MBR|명령어? 레지스터|번지를 기억|주소를 기억/, { s: 'comp' }],
    ['cpu', /제어장치|연산장치|레지스터|ALU/, { s: 'comp' }],
    ['clock', /MIPS|클럭/, { s: 'comp' }],
    ['cache', /캐시/, { s: 'comp' }],
    ['virtual', /가상 ?(메모리|기억)/, { s: 'comp' }],
    ['assoc', /연상|연관 ?메모리/, { s: 'comp' }],
    ['swlayer', /펌웨어/, { s: 'comp' }],
    ['memtree', /ROM|RAM|휘발|재충전|Refresh/, { s: 'comp', not: /부족/ }],
    ['disk', /접근 ?시간|Access Time|Seek/, { s: 'comp' }],
    ['interrupt', /인터럽트/, { s: 'comp' }],
    ['channel', /채널/, { s: 'comp', not: /다채널/ }],
    ['translate', /번역 순서|링커|로더|로드 ?모듈/, { s: 'comp' }],
    ['compint', /컴파일러|인터프리터/, { s: 'comp' }],
    ['swlayer', /시스템 소프트웨어|응용 소프트웨어|펌웨어/, { s: 'comp' }],
    ['ipaddr', /IPv[46]/, { s: 'comp' }],
    ['phish', /피싱|파밍/, { s: 'comp' }],
    ['dns', /DNS|도메인 ?네임/, { s: 'comp' }],
    ['tcpip', /TCP/, { s: 'comp' }],
    ['mail', /SMTP|POP3|IMAP/, { s: 'comp' }],
    ['gateway', /게이트웨이|라우터/, { s: 'comp' }],
    ['osi', /OSI/, { s: 'comp' }],
    ['lanwan', /\bLAN\b|\bWAN\b|\bMAN\b/, { s: 'comp' }],
    ['url', /URL/, { s: 'comp' }],
    ['shortcut', /바로 ?가기 아이콘|\.lnk/, { s: 'comp' }],
    ['recycle', /휴지통/, { s: 'comp' }],
    ['preempt', /선점형/, { s: 'comp' }],
    ['registry', /레지스트리/, { s: 'comp' }],
    ['bitvec', /벡터|비트맵|래스터/, { s: 'comp' }],
    ['gfxtech', /앨리어싱|모핑/, { s: 'comp' }],
    ['sound', /MIDI|WAV|MP3/, { s: 'comp' }],
    ['stream', /스트리밍/, { s: 'comp' }],
    ['codec', /코덱/, { s: 'comp' }],
    ['cia', /기밀성/, { s: 'comp' }],
    ['malware', /트로이|웜\(|웜은|바이러스|스파이웨어|랜섬웨어/, { s: 'comp' }],
    ['firewall', /방화벽/, { s: 'comp' }],
    ['sniff', /스니핑|스푸핑/, { s: 'comp' }],
    ['ddos', /DDoS|서비스 거부/, { s: 'comp' }],
    ['crypto', /공개키|비밀키|대칭|RSA|DES\b|전자 ?서명/, { s: 'comp' }],
    ['defrag', /조각 ?모음|디스크 정리/, { s: 'comp' }],
    ['restore', /시스템 복원/, { s: 'comp' }],
    ['boot', /BIOS|POST|CMOS/, { s: 'comp' }],
    ['ocr3', /OCR|OMR|MICR/, { s: 'comp' }],
    ['dpi', /DPI/, { s: 'comp' }],

    /* ── 2과목 스프레드시트 ── */
    ['enter', /Alt\+Enter|Ctrl\+Enter/, { s: 'excel' }],
    ['fill', /채우기 핸들/, { s: 'excel' }],
    ['align', /작은따옴표|문자로 처리|왼쪽 정렬|오른쪽 정렬/, { s: 'excel' }],
    ['ctrlmove', /Ctrl\+Home|Ctrl\+End/, { s: 'excel' }],
    ['numfmt', /사용자 지정 (서식|표시 형식)|#,##0|유효하지 않은 0/, { s: 'excel' }],
    ['memo', /메모/, { s: 'excel' }],
    ['array', /배열 수식/, { s: 'excel' }],
    ['ref4', /절대 참조|상대 참조|혼합 참조|\$A\$1|F4/, { s: 'excel', not: /매크로/ }],
    ['names', /이름 정의|정의된 이름|이름 규칙|이름에는/, { s: 'excel', not: /매크로/ }],
    ['prec', /우선순위/, { s: 'excel' }],
    ['errA', /#DIV\/0|#REF|#NAME/, { s: 'excel' }],
    ['errB', /#VALUE|#NUM|#N\/A/, { s: 'excel' }],
    ['count', /COUNTA|COUNTBLANK|COUNT\(/, { s: 'excel' }],
    ['sumif', /SUMIF|COUNTIF|AVERAGEIF/, { s: 'excel' }],
    ['vlookup', /VLOOKUP|HLOOKUP/, { s: 'excel' }],
    ['rank', /RANK/, { s: 'excel' }],
    ['round', /ROUND|INT\(|TRUNC|MOD\b|나머지/, { s: 'excel' }],
    ['strfn', /LEFT|RIGHT|MID\(|LEN\(/, { s: 'excel' }],
    ['iffig', /\bIF\(/, { s: 'excel' }],
    ['andor', /AND\(|OR\(|NOT\(/, { s: 'excel' }],
    ['dsum', /DSUM|DAVERAGE|DCOUNT|DMAX|DMIN/, { s: 'excel' }],
    ['advfilter', /고급 필터/, { s: 'excel' }],
    ['autofilter', /자동 필터/, { s: 'excel' }],
    ['subtotal', /부분합|윤곽/, { s: 'excel' }],
    ['sortorder', /정렬/, { s: 'excel', not: /피벗/ }],
    ['textsplit', /텍스트 나누기/, { s: 'excel' }],
    ['dupremove', /중복된 항목/, { s: 'excel' }],
    ['validation', /유효성 검사/, { s: 'excel' }],
    ['pivchart', /슬라이서|피벗 차트/, { s: 'excel' }],
    ['pivot', /피벗/, { s: 'excel' }],
    ['goalseek', /목표값/, { s: 'excel' }],
    ['scenario', /시나리오/, { s: 'excel' }],
    ['datatable', /데이터 표/, { s: 'excel' }],
    ['consol', /통합\(|데이터 통합|여러 (시트|범위).*요약|요약하는 기능은\?/, { s: 'excel', not: /통합 문서/ }],
    ['trend', /추세선/, { s: 'excel' }],
    ['chartkey', /F11|Alt\+F1\b/, { s: 'excel', not: /Alt\+F11/ }],
    ['charttypes', /원형|분산형|꺾은선|막대형|방사형|도넛/, { s: 'excel' }],
    ['chartparts', /차트 (구성|요소)|범례|데이터 레이블/, { s: 'excel' }],
    ['pagebreak', /페이지 나누기/, { s: 'excel' }],
    ['printpage', /인쇄 제목|반복할 행|머리글|바닥글|페이지 설정|눈금선/, { s: 'excel' }],
    ['macro', /매크로|VBE|Visual Basic|VBA/, { s: 'excel' }],

    /* ── 3과목 데이터베이스 ── */
    ['schema3', /스키마|독립성/, { s: 'access', not: /DBA|관리자/ }],
    ['sqlkind', /DDL|DML|DCL|GRANT|REVOKE|ROLLBACK|COMMIT|DROP/, { s: 'access' }],
    ['dbmodels', /관계형|계층형|네트워크형/, { s: 'access' }],
    ['dbshare', /DBMS|데이터베이스의 특징|중복/, { s: 'access', not: /중복 값|중복을 제거|중복된 레코드|DISTINCT|Null과 중복|Null·중복|정규화/ }],
    ['keys', /후보 키|슈퍼 키|대체 키/, { s: 'access' }],
    ['fk', /외래 키|참조 무결성|개체 무결성|연쇄 업데이트/, { s: 'access' }],
    ['tableparts', /기본 키/, { s: 'access' }],
    ['relterms', /카디널리티|차수|도메인|튜플/, { s: 'access', not: /원자값|정규형/ }],
    ['rel3', /다대다|M:N|1:N|관계의 종류/, { s: 'access' }],
    ['normalize', /정규화|이상 현상|원자값|1NF/, { s: 'access' }],
    ['autonum', /일련 ?번호/, { s: 'access' }],
    ['index', /인덱스/, { s: 'access' }],
    ['inputctrl', /입력 마스크|유효성 검사 규칙/, { s: 'access' }],
    ['nullfig', /Null/, { s: 'access' }],
    ['crosstab', /크로스탭/, { s: 'access' }],
    ['qtypes', /매개 ?변수 쿼리|실행 ?\(?액션\)? ?쿼리|선택 쿼리/, { s: 'access' }],
    ['join', /JOIN|조인/, { s: 'access' }],
    ['distinct', /DISTINCT|LIKE|와일드카드/, { s: 'access' }],
    ['sqlorder', /WHERE|HAVING|GROUP BY|ORDER BY|DESC\b/, { s: 'access' }],
    ['subform', /하위 폼/, { s: 'access' }],
    ['controls', /바운드|계산 컨트롤|컨트롤 원본/, { s: 'access' }],
    ['formviews', /연속 폼|단일 폼|폼의 보기/, { s: 'access' }],
    ['taborder', /탭 순서|Tab 키/, { s: 'access' }],
    ['formsec', /폼 머리글|폼의 구역/, { s: 'access' }],
    ['runsum', /누적 합계/, { s: 'access' }],
    ['pagenum', /\[Pages?\]|페이지 번호/, { s: 'access' }],
    ['rptsec', /보고서|그룹 (머리글|바닥글)|페이지 (머리글|바닥글)/, { s: 'access', not: /폼의 보기/ }]
  ];

  function plain(s) { return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&'); }

  /* q = { subj, q, a(정답 글자), ex } → 그림 키 최대 2개 */
  function pick(q) {
    var txt = plain(q.q) + ' ' + plain(q.a) + ' ' + plain(q.ex);
    var out = [], has = window.FIG && FIG.has;
    for (var i = 0; i < R.length && out.length < 2; i++) {
      var r = R[i], o = r[2] || {};
      if (o.s && o.s !== q.subj) continue;
      if (!r[1].test(txt) || (o.not && o.not.test(txt))) continue;
      if (out.indexOf(r[0]) < 0 && (!has || FIG.has(r[0]))) out.push(r[0]);
    }
    return out;
  }

  /* 해설 칸 아래에 붙일 HTML */
  function html(q) {
    if (!window.FIG) return '';
    var k = pick(q);
    return k.length ? '<div class="exfig">' + k.map(function (x) { return FIG.figure(x); }).join('') + '</div>' : '';
  }

  if (window.FIGS) for (var k in NEW) if (!window.FIGS[k]) window.FIGS[k] = NEW[k];
  window.EXFIG = { rules: R, pick: pick, html: html };
})();
