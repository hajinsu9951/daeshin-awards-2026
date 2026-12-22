/**
 * 2026 대신고×대전과학고 학생 수상작 사례 수집 → GitHub 웹페이지 자동 게시
 *
 * 흐름
 *   학생이 구글 설문 제출 → 응답 시트에 한 줄 추가(게시 상태: 대기)
 *   → 교사가 시트의 「게시」 칸을 체크 → 파일과 내용이 GitHub 저장소로 올라감
 *     (대표 이미지 → PDF 첫 쪽 → PPT 첫 장 순으로 카드 썸네일을 자동으로 만듦,
 *      미리 넣어 둔 같은 작품의 기본 카드가 있으면 그 카드를 대신함)
 *   → GitHub Pages 웹페이지(data/cases.json)를 읽어 1~2분 뒤 화면에 뜸
 *   → 체크를 끄면 웹페이지에서 내려감
 *
 * 처음 한 번 할 일 (README.md 참고)
 *   1) 이 코드를 script.google.com 새 프로젝트에 붙여 넣고 setup() 실행 → 권한 허용
 *   2) 만들어진 설문지 편집 화면에서 「파일 업로드」 문항 3개를 직접 추가
 *      (구글 Apps Script로는 파일 업로드 문항을 만들 수 없음)
 *   3) 프로젝트 설정 > 스크립트 속성에 GITHUB_TOKEN 추가 (선생님이 직접 입력)
 *   4) testConnection() 실행 → 웹페이지에 설문 링크가 걸리면 준비 끝
 */

const CFG = {
  REPO: 'hajinsu9951/daeshin-awards-2026',
  BRANCH: 'main',
  DATA_PATH: 'data/cases.json',
  FILE_DIR: 'cases',
  MAX_FILE_MB: 20,
  TZ: 'Asia/Seoul',
};

// 설문 문항 제목 = 응답 시트 열 이름
const Q = {
  SCHOOL: '학교',
  AREA: '영역',
  CONTEST: '대회명',
  RESULT: '결과(상 이름)',
  DATE: '수상일',
  HOST: '주관 기관',
  TEAM: '팀명(동아리명)',
  TITLE: '작품 제목',
  SUMMARY: '작품 소개',
  PROCESS: '탐구 과정',
  TEACHER: '지도교사',
  VIDEO: '영상·시연 링크',
  IMAGE: '대표 이미지',        // 파일 업로드(직접 추가)
  PDF: '보고서·포스터 PDF',     // 파일 업로드(직접 추가)
  PPT: '발표 자료(PPT)',        // 파일 업로드(직접 추가)
  AGREE: '공개 동의',
};
const COL = { PUBLISH: '게시(교사 체크)', STATUS: '게시 상태', ID: '사례 ID' };

const AREAS = [
  'A. AI·SW·데이터',
  'B. 과학·수학 탐구',
  'C. 로봇·메이커·공학',
  'D. 환경·에너지·생태',
  'E. 창업·발명',
  'F. 인문·사회·예술',
];

/* ───────────────────────── 1. 설치 ───────────────────────── */

function setup() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('FORM_ID')) {
    throw new Error('이미 설치되어 있습니다. 다시 만들려면 스크립트 속성의 FORM_ID, SHEET_ID를 지우고 실행하세요.');
  }

  const form = FormApp.create('2026 대신고×대전과학고 수상작 사례 제출');
  form.setDescription(
    '2027. 2. 16.(화) 수상작 발표회와 수상작 웹페이지에 실을 사례를 받습니다.\n' +
    '· 학생 이름과 학번은 적지 말고 팀명(동아리명)만 적어 주세요.\n' +
    '· 제출한 내용은 지도교사가 확인한 뒤 웹페이지에 공개됩니다.\n' +
    '· 파일을 올리려면 구글 계정 로그인이 필요합니다.'
  );
  form.setProgressBar(false);
  form.setConfirmationMessage('제출되었습니다. 지도교사 확인 후 수상작 웹페이지에 올라갑니다.');

  form.addMultipleChoiceItem().setTitle(Q.SCHOOL).setRequired(true)
    .setChoiceValues(['대전대신고등학교', '대전과학고등학교']);
  form.addMultipleChoiceItem().setTitle(Q.AREA).setRequired(true).setChoiceValues(AREAS);
  form.addTextItem().setTitle(Q.CONTEST).setRequired(true).setHelpText('예: 제39회 대한민국 발명전시회');
  form.addTextItem().setTitle(Q.RESULT).setRequired(true).setHelpText('예: 금상, 결선 진출, 1위');
  form.addDateItem().setTitle(Q.DATE).setRequired(true);
  form.addTextItem().setTitle(Q.HOST).setHelpText('예: 한국과학창의재단');
  form.addTextItem().setTitle(Q.TEAM).setRequired(true).setHelpText('학생 이름 대신 팀명이나 동아리명을 적어 주세요.');
  form.addTextItem().setTitle(Q.TITLE).setRequired(true);
  form.addParagraphTextItem().setTitle(Q.SUMMARY).setRequired(true)
    .setHelpText('무엇을 만들었고 무엇이 새로운지 3~5문장으로 적어 주세요.');
  form.addParagraphTextItem().setTitle(Q.PROCESS)
    .setHelpText('문제 발견 → 설계·실험 → 결과·배운 점 순서로 적어 주세요.');
  form.addTextItem().setTitle(Q.TEACHER).setHelpText('지도교사 성함 (선택)');
  form.addTextItem().setTitle(Q.VIDEO).setHelpText('유튜브 등 영상·시연 링크 (선택)')
    .setValidation(FormApp.createTextValidation().requireTextIsUrl()
      .setHelpText('https://로 시작하는 주소를 넣어 주세요.').build());
  form.addCheckboxItem().setTitle(Q.AGREE).setRequired(true)
    .setChoiceValues(['팀원 모두 작품 내용·사진·파일을 수상작 웹페이지에 공개하는 데 동의했습니다.']);

  const ss = SpreadsheetApp.create('2026 수상작 사례 응답(웹 게시 관리)');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  props.setProperties({
    FORM_ID: form.getId(),
    FORM_URL: form.getPublishedUrl(),
    SHEET_ID: ss.getId(),
  });

  ScriptApp.newTrigger('onFormSubmitHandler').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('onEditHandler').forSpreadsheet(ss).onEdit().create();

  Logger.log('설문 편집: ' + form.getEditUrl());
  Logger.log('설문 응답 주소(학생용): ' + form.getPublishedUrl());
  Logger.log('응답 시트: ' + ss.getUrl());
  Logger.log('▶ 이제 설문 편집 화면에서 「파일 업로드」 문항 3개를 추가하세요: ' +
    [Q.IMAGE, Q.PDF, Q.PPT].join(' / '));
}

/** 토큰·저장소 연결을 확인하고, 웹페이지에 설문 링크를 걸어 둔다. */
function testConnection() {
  const data = readCases_();
  data.formUrl = prop_('FORM_URL') || data.formUrl || '';
  writeCases_(data, '설문 링크 연결');
  Logger.log('연결 성공. 현재 게시 사례 ' + data.cases.length + '건, 설문 링크: ' + data.formUrl);
}

/* ───────────────────────── 2. 트리거 ───────────────────────── */

function onFormSubmitHandler(e) {
  const sheet = e.range.getSheet();
  const row = e.range.getRow();
  ensureControlCols_(sheet);
  const h = headers_(sheet);
  const id = 'c' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMddHHmmss') + row;
  sheet.getRange(row, h[COL.ID]).setValue(id);
  sheet.getRange(row, h[COL.PUBLISH]).insertCheckboxes().setValue(false);
  sheet.getRange(row, h[COL.STATUS]).setValue('대기 (교사 확인 전)');
}

function onEditHandler(e) {
  const sheet = e.range.getSheet();
  if (e.range.getNumRows() !== 1 || e.range.getNumColumns() !== 1) return;
  const h = headers_(sheet);
  if (!h[COL.PUBLISH] || e.range.getColumn() !== h[COL.PUBLISH] || e.range.getRow() < 2) return;
  const row = e.range.getRow();
  if (e.range.getValue() === true) publishRow_(sheet, row);
  else unpublishRow_(sheet, row);
}

/** 체크된 줄을 모두 다시 올린다 (내용을 고친 뒤 실행). */
function republishAllChecked() {
  const sheet = responseSheet_();
  const h = headers_(sheet);
  const last = sheet.getLastRow();
  for (let r = 2; r <= last; r++) {
    if (sheet.getRange(r, h[COL.PUBLISH]).getValue() === true) publishRow_(sheet, r);
  }
}

/* ───────────────────────── 3. 게시·내리기 ───────────────────────── */

function publishRow_(sheet, row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  const h = headers_(sheet);
  const status = sheet.getRange(row, h[COL.STATUS]);
  try {
    status.setValue('올리는 중…');
    const v = rowValues_(sheet, row);
    let id = v[COL.ID];
    if (!id) {
      id = 'c' + Utilities.formatDate(new Date(), CFG.TZ, 'yyMMddHHmmss') + row;
      sheet.getRange(row, h[COL.ID]).setValue(id);
    }
    const c = {
      id: id,
      school: str_(v[Q.SCHOOL]),
      area: str_(v[Q.AREA]),
      contest: str_(v[Q.CONTEST]),
      result: str_(v[Q.RESULT]),
      date: v[Q.DATE] instanceof Date ? Utilities.formatDate(v[Q.DATE], CFG.TZ, 'yyyy. M. d.') : str_(v[Q.DATE]),
      host: str_(v[Q.HOST]),
      team: str_(v[Q.TEAM]),
      title: str_(v[Q.TITLE]),
      summary: str_(v[Q.SUMMARY]),
      process: str_(v[Q.PROCESS]),
      teacher: str_(v[Q.TEACHER]),
      video: /^https?:\/\//.test(str_(v[Q.VIDEO])) ? str_(v[Q.VIDEO]) : '',
      image: '', thumb: '', pdf: '', ppt: '',
    };
    const cells = { image: findVal_(v, Q.IMAGE), pdf: findVal_(v, Q.PDF), ppt: findVal_(v, Q.PPT) };
    c.image = uploadFromCell_(cells.image, id, 'image');
    c.pdf = uploadFromCell_(cells.pdf, id, 'report');
    c.ppt = uploadFromCell_(cells.ppt, id, 'slides');
    // 썸네일: 대표 이미지 → 보고서 PDF 첫 쪽 → 발표 자료 첫 장 순서로 자동 생성
    c.thumb = makeThumb_([cells.image, cells.pdf, cells.ppt], id);

    const data = readCases_();
    // 미리 넣어 둔 기본 사례(예: FINDER 수상 실적)와 같은 작품이면 그 자리를 대신한다
    const seed = matchSeed_(data.cases, c);
    if (seed) c.replaces = seed.id;
    data.cases = data.cases.filter(x => x.id !== id).concat([c]);
    data.formUrl = prop_('FORM_URL') || data.formUrl || '';
    writeCases_(data, '사례 게시: ' + c.title);
    status.setValue('게시됨 ' + Utilities.formatDate(new Date(), CFG.TZ, 'M/d HH:mm') + ' (1~2분 뒤 웹에 반영)');
  } catch (err) {
    status.setValue('오류: ' + err.message);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function unpublishRow_(sheet, row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  const h = headers_(sheet);
  const status = sheet.getRange(row, h[COL.STATUS]);
  try {
    const id = sheet.getRange(row, h[COL.ID]).getValue();
    if (!id) return;
    const data = readCases_();
    const before = data.cases.length;
    data.cases = data.cases.filter(x => x.id !== id);
    if (data.cases.length !== before) writeCases_(data, '사례 내림: ' + id);
    deleteDir_(CFG.FILE_DIR + '/' + id);
    status.setValue('내림 ' + Utilities.formatDate(new Date(), CFG.TZ, 'M/d HH:mm'));
  } catch (err) {
    status.setValue('오류: ' + err.message);
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function fileId_(cell) {
  const m = String(cell || '').match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

/** 응답 칸의 드라이브 링크(첫 파일)를 GitHub에 올리고 웹 경로를 돌려준다. */
function uploadFromCell_(cell, id, base) {
  const fid = fileId_(cell);
  if (!fid) return '';
  const file = DriveApp.getFileById(fid);
  if (file.getSize() > CFG.MAX_FILE_MB * 1024 * 1024) {
    throw new Error(file.getName() + ' 파일이 ' + CFG.MAX_FILE_MB + 'MB보다 큽니다.');
  }
  const ext = (file.getName().match(/\.([A-Za-z0-9]+)$/) || [, 'bin'])[1].toLowerCase();
  const path = CFG.FILE_DIR + '/' + id + '/' + base + '.' + ext;
  putFile_(path, Utilities.base64Encode(file.getBlob().getBytes()), '파일: ' + path);
  return path;
}

/**
 * 올라온 파일 가운데 처음으로 썸네일을 얻을 수 있는 것으로 카드용 썸네일(가로 800px)을 만든다.
 * 구글 드라이브가 이미지·PDF·PPT의 첫 화면을 그려 둔 미리보기를 쓰므로 따로 설정할 것이 없다.
 */
function makeThumb_(cells, id) {
  for (let i = 0; i < cells.length; i++) {
    const fid = fileId_(cells[i]);
    if (!fid) continue;
    const blob = driveThumb_(fid);
    if (!blob || !blob.getBytes().length) continue;
    const ext = /png/i.test(blob.getContentType() || '') ? 'png' : 'jpg';
    const path = CFG.FILE_DIR + '/' + id + '/thumb.' + ext;
    putFile_(path, Utilities.base64Encode(blob.getBytes()), '썸네일: ' + path);
    return path;
  }
  return '';
}

function driveThumb_(fid) {
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  try {
    const meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + fid +
      '?fields=thumbnailLink&supportsAllDrives=true', { headers: auth, muteHttpExceptions: true });
    const link = meta.getResponseCode() === 200 ? JSON.parse(meta.getContentText()).thumbnailLink : '';
    if (link) {
      const res = UrlFetchApp.fetch(link.replace(/=s\d+$/, '=w800'), { headers: auth, muteHttpExceptions: true });
      if (res.getResponseCode() === 200) return res.getBlob();
    }
  } catch (err) { /* 아래 방법으로 다시 시도 */ }
  try { return DriveApp.getFileById(fid).getThumbnail(); } catch (err) { return null; }
}

/** 학교·팀·대회(·상)가 같은 기본 사례를 찾는다. 대회명은 학생마다 조금씩 다르게 적으므로 느슨하게 비교한다. */
function matchSeed_(cases, c) {
  const norm = s => String(s || '').toLowerCase()
    .replace(/20\d\d(학년도)?/g, '').replace(/제\s*\d+\s*회/g, '')
    .replace(/[\s·()\[\],.\-_'"\/]/g, '');
  const near = (a, b) => { a = norm(a); b = norm(b); return !!a && !!b && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0); };
  const cand = cases.filter(x => x.seed && x.school === c.school && near(x.team, c.team) && near(x.contest, c.contest));
  const same = cand.filter(x => norm(x.result).slice(0, 2) === norm(c.result).slice(0, 2));
  return same[0] || (cand.length === 1 ? cand[0] : null);
}

/* ───────────────────────── 4. GitHub ───────────────────────── */

function gh_(method, path, body) {
  const token = prop_('GITHUB_TOKEN');
  if (!token) throw new Error('스크립트 속성에 GITHUB_TOKEN이 없습니다.');
  let url = 'https://api.github.com/repos/' + CFG.REPO + '/contents/' +
    path.split('/').map(encodeURIComponent).join('/');
  if (method === 'get') url += '?ref=' + CFG.BRANCH;
  const opt = {
    method: method,
    muteHttpExceptions: true,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  };
  if (body) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
  const res = UrlFetchApp.fetch(url, opt);
  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code === 404 && method === 'get') return null;
  if (code >= 300) throw new Error('GitHub ' + code + ': ' + text.slice(0, 200));
  return text ? JSON.parse(text) : {};
}

function putFile_(path, base64, message) {
  const cur = gh_('get', path);
  const body = { message: message, content: base64, branch: CFG.BRANCH };
  if (cur && cur.sha) body.sha = cur.sha;
  return gh_('put', path, body);
}

function deleteDir_(dir) {
  const list = gh_('get', dir);
  if (!list || !Array.isArray(list)) return;
  list.forEach(f => gh_('delete', f.path, { message: '파일 삭제: ' + f.path, sha: f.sha, branch: CFG.BRANCH }));
}

function readCases_() {
  const cur = gh_('get', CFG.DATA_PATH);
  if (!cur) return { updated: '', formUrl: '', cases: [] };
  const json = Utilities.newBlob(Utilities.base64Decode(cur.content.replace(/\n/g, ''))).getDataAsString('UTF-8');
  const data = JSON.parse(json);
  data.cases = data.cases || [];
  return data;
}

function writeCases_(data, message) {
  data.updated = Utilities.formatDate(new Date(), CFG.TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
  data.cases.sort((a, b) => (a.area || '').localeCompare(b.area || '') || (a.school || '').localeCompare(b.school || ''));
  const json = JSON.stringify(data, null, 2);
  putFile_(CFG.DATA_PATH, Utilities.base64Encode(json, Utilities.Charset.UTF_8), message);
}

/* ───────────────────────── 5. 시트 도우미 ───────────────────────── */

function responseSheet_() {
  const ss = SpreadsheetApp.openById(prop_('SHEET_ID'));
  return ss.getSheets().filter(s => s.getFormUrl())[0] || ss.getSheets()[0];
}

function ensureControlCols_(sheet) {
  const h = headers_(sheet);
  [COL.PUBLISH, COL.STATUS, COL.ID].forEach(name => {
    if (!h[name]) {
      const col = sheet.getLastColumn() + 1;
      sheet.getRange(1, col).setValue(name).setBackground('#fff2cc').setFontWeight('bold');
      h[name] = col;
    }
  });
}

function headers_(sheet) {
  const vals = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0];
  const h = {};
  vals.forEach((v, i) => { if (v) h[String(v).trim()] = i + 1; });
  return h;
}

function rowValues_(sheet, row) {
  const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const vals = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];
  const o = {};
  head.forEach((k, i) => { if (k) o[String(k).trim()] = vals[i]; });
  return o;
}

/** 파일 업로드 문항 제목을 조금 다르게 적어도 찾도록 앞부분으로 찾는다. */
function findVal_(v, title) {
  if (v[title] !== undefined) return v[title];
  const key = Object.keys(v).filter(k => k.indexOf(title.slice(0, 4)) === 0)[0];
  return key ? v[key] : '';
}

function str_(x) { return x === undefined || x === null ? '' : String(x).trim(); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
