# 2026 대신고×대전과학고 학생 수상작 웹페이지

- 게시 주소: https://hajinsu9951.github.io/daeshin-awards-2026/
- 학생이 구글 설문으로 사례를 내면 응답 시트에 쌓이고, 교사가 시트의 **「게시(교사 체크)」** 칸을 체크하면 이 저장소에 올라가 1~2분 뒤 웹페이지에 뜹니다. 체크를 끄면 내려갑니다.

## 구조

```
daeshin-awards-2026/
├── index.html          웹페이지 (data/cases.json을 읽어 카드로 보여 줌)
├── data/cases.json     게시된 사례 목록 (Apps Script가 자동으로 고침)
├── cases/<사례ID>/     대표 이미지·PDF·PPT (Apps Script가 자동으로 올림)
├── assets/emblem.jpg   교표
├── apps-script/Code.gs 구글 설문·시트 자동화 코드
└── .nojekyll
```

## 처음 한 번 설치 (약 10분)

1. **설문·시트 만들기**
   1. https://script.google.com 에서 「새 프로젝트」를 만든다.
   2. `apps-script/Code.gs` 내용을 통째로 붙여 넣고 저장한다.
   3. 위쪽 함수 목록에서 `setup`을 골라 실행하고 권한을 허용한다.
   4. 실행 로그에 나온 **설문 편집 주소**와 **응답 시트 주소**를 열어 둔다.
2. **파일 업로드 문항 3개 추가** (구글 정책상 스크립트로는 만들 수 없음)
   - 설문 편집 화면에서 「영상·시연 링크」 아래에 문항을 추가하고, 유형을 「파일 업로드」로 바꾼다.
   - 제목은 아래와 똑같이 쓴다.

     | 제목 | 허용 파일 | 최대 개수 | 최대 크기 |
     |---|---|---|---|
     | 대표 이미지 | 이미지 | 1 | 10MB |
     | 보고서·포스터 PDF | PDF | 1 | 10MB |
     | 발표 자료(PPT) | 프레젠테이션 | 1 | 10MB |
   - 파일 업로드 문항이 있으면 응답자는 구글 계정에 로그인해야 한다(아무 구글 계정이나 가능).
3. **GitHub 토큰 넣기** (선생님이 직접)
   1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token
   2. Repository access: `daeshin-awards-2026`만 고른다. Permissions: **Contents: Read and write**
   3. Apps Script 프로젝트 → 왼쪽 톱니바퀴(프로젝트 설정) → 스크립트 속성 → `GITHUB_TOKEN` 이름으로 붙여 넣는다.
   - 토큰은 코드나 시트, 메신저에 적지 않는다.
4. **연결 확인**: 함수 목록에서 `testConnection`을 실행한다. 웹페이지 상단에 「사례 제출하기」 버튼이 생기면 준비 끝.

## 쓰는 법

- 학생: 웹페이지의 「사례 제출하기」나 설문 주소로 제출한다. 학생 이름은 적지 않고 팀명만 쓴다.
- 교사: 응답 시트 오른쪽의 「게시(교사 체크)」를 체크 → 「게시 상태」가 `게시됨`으로 바뀐다.
- 내용을 고쳤을 때: 시트에서 고친 뒤 Apps Script에서 `republishAllChecked`를 실행한다.
- 내릴 때: 체크를 끈다(파일도 저장소에서 지운다).
- 오류가 나면 「게시 상태」 칸에 이유가 적힌다(토큰 없음, 파일 20MB 초과 등).
