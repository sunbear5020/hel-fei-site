# FEI · HEL — 인간환경연구실 (Human & Environmental Lab)

경상국립대학교 환경산림과학부 산림환경자원학과 인간환경연구실의 공식 홈페이지입니다.
**Formula for Environmental Intelligence (FEI) · Human & Environmental Lab (HEL)**

- 산림치유 & 건강영향 · 산림환경·미기상·임상도 공간분석 · 가명정보 기반 맞춤 처방 · 대국민 산림복지 서비스

## 사이트

정적 사이트입니다. 빌드 과정이 없으며, `index.html`을 열면 바로 동작합니다.

```
index.html            페이지 마크업
style.css             디자인 시스템과 반응형 레이아웃
app.js                내비게이션, 스크롤 리빌, 논문·연구과제 검색(키워드·저자·연도)과 과제 상태 필터,
                      논문 APA 인용 복사, 스크롤 진행바·현재 섹션 표시·맨 위로 버튼,
                      구성원 카드, 소개글 작성기, 사진첩과 라이트박스 (의존성 없음)
data/members.js       구성원 소개 데이터 (아래 '내 소개글 고치기')
gallery.json          사진첩 목록 (아래 '사진 추가하기')
assets/               로고, 첫 화면 배너(hero-banner.webp · jpg 원본 · hero-silhouette.jpg), 구성원 사진(members/),
                      사진첩(gallery/thumb · gallery/full, WebP)
data/publications-status.json  월간 논문 갱신 결과와 검토 후보
tools/                첫 화면 배너·다국어·사진첩·논문 갱신 스크립트
```

### 첫 화면 배너 (원본 그림 + 움직임)

첫 화면 아래쪽 배너는 연구실이 받은 원래 실루엣 그림(`assets/hero-silhouette.jpg`)을 **그대로** 씁니다.
등대, 배낭 멘 하이커, 새와 나비, 사진가, 자전거, 나무 심는 아이, 물가의 작은 곰과 오리 —
그림 자체는 다시 그리지 않았고, 물가의 곰 왼쪽에 **여우와 순록**만 같은 화이트 실루엣으로 더했습니다
(`assets/hero-banner.jpg`).

움직임은 그림 위에 얹은 투명한 빛·안개 레이어입니다(`style.css`의 `.hero-*`, `index.html`의 `hero-art` 마커).

- 그림 자체: 아주 느린 호흡(1.002 → 1.027, 42초)과 미세한 이동
- 등대: 램프에서 번지는 따뜻한 빛의 명멸(9.5초)과 부드러운 빔 스윕(24초)
- 숲·물가: 안개 세 겹이 66~94초 주기로 흐르고, 물빛 잔물결이 천천히 흔들립니다
- 하늘: 작은 빛 입자 18개가 천천히 떠다니고, 아주 옅은 빛결이 지나갑니다
- 마우스·스크롤: 층마다 깊이(0.4~3.2)를 달리해 은은하게 반응합니다(패럴랙스, `app.js`)
- `prefers-reduced-motion: reduce`: 모든 움직임이 멈춘 정지 그림으로 보입니다

```bash
python3 tools/make_hero_banner.py     # 원본 + 여우·순록 → assets/hero-banner.jpg
```

`tools/make_hero_banner.py`는 원본 JPG를 열어 `tools/hero-animals/`의 실루엣 두 장을 물가에 얹기만 합니다
(위치·크기는 스크립트의 `PLACEMENTS`에서 조정). 원본 `assets/hero-silhouette.jpg`는 손대지 않으므로
언제든 다시 만들 수 있고, 그림 속 등대·사람·곰은 픽셀 단위로 그대로 남습니다.
모바일에서도 사진 비율(3200:1185)을 유지해 여우·순록·등대가 잘리지 않습니다.

## 학생용 홈페이지 직접 수정 가이드

연구실 구성원이 홈페이지를 직접 고칠 때 보는 안내입니다.
저장소는 <https://github.com/sunbear5020/hel-fei-site> 이고, **`main` 브랜치에 push하면 1~2분 안에
GitHub Pages(<https://sunbear5020.github.io/hel-fei-site/>)에 자동으로 반영**됩니다.
별도의 빌드 명령 없이 커밋된 파일이 그대로 배포됩니다.

### 1. 수정 권한 받기

1. GitHub 계정으로 로그인한 뒤, 교수님께 GitHub 아이디를 알려 드립니다.
2. 교수님이 저장소의 **Settings → Collaborators → Add people**에서 초대합니다.
3. 메일이나 GitHub 알림으로 온 초대를 **Accept invitation**으로 수락하면 편집 권한을 받습니다.

### 2. 권장 작업 방식 — 새 브랜치 → Pull Request(PR)

`main`에 바로 커밋하면 다른 사람이 동시에 고치던 내용과 충돌하거나 덮어써질 수 있습니다.
아래 순서로 **새 브랜치에 작업해 PR로 검토 후 Merge**하는 것을 권장합니다.

1. 저장소에서 브랜치 버튼(`main`)을 눌러 **새 브랜치**를 만듭니다(예: `edit/kwon-intro`).
2. 그 브랜치에서 내용을 고치고 커밋합니다.
3. **Contribute → Open pull request**(또는 Pull requests 탭의 *New pull request*)로 PR을 올리고, 바뀐 내용(Diff)을 확인합니다.
4. 교수님이나 다른 구성원이 확인한 뒤 **Merge pull request**를 누르면 `main`에 합쳐지고 사이트에 반영됩니다.

### 3. 수정 방법

**① 웹에서 바로 수정 (가장 간단)**
저장소에서 고칠 파일을 클릭 → 오른쪽 위 연필 아이콘(Edit this file) → 내용을 고친 뒤 아래 **Commit changes**
(브랜치 작업 중이면 그 브랜치에 커밋). 파일 하나를 한두 줄 고칠 때 가장 빠릅니다.

**② 여러 파일을 한 번에 — github.dev (웹 VS Code)**
저장소 첫 화면에서 키보드의 `.`(마침표) 키를 누르면 브라우저에서 VS Code 편집기(github.dev)가 열립니다.
여러 파일을 오가며 고치고 Source Control 탭에서 한꺼번에 커밋할 수 있습니다.

**③ 내 PC에서 작업 — git clone**

```bash
git clone https://github.com/sunbear5020/hel-fei-site.git
cd hel-fei-site
```

VS Code · Cursor · Claude Code 같은 편집기로 수정한 뒤 커밋·push합니다.
작업 브랜치를 만들어 push하고 GitHub에서 PR을 올리는 방법이 안전합니다.

```bash
git checkout -b edit/내이름-intro
# 파일 수정 후
git add data/members.js
git commit -m "docs: 내 소개글 수정"
git push -u origin edit/내이름-intro
```

### 4. 주요 파일 안내

| 경로 | 역할 |
| --- | --- |
| `index.html` | 페이지 본문 전체 — 교수 소개, 연구 섹션, 연구과제, 논문 목록, 사진첩 틀 등 |
| `style.css` | 디자인(색·글꼴)과 반응형 레이아웃 |
| `app.js` | 내비게이션, 논문·과제 검색, 구성원 카드, 사진첩 라이트박스 등 동작 |
| `data/members.js` | 구성원 소개 데이터 — **자기 소개글은 여기만 고치면 됩니다** (아래 「내 소개글 고치기」 참고) |
| `data/members-i18n.js` | 구성원 소개글의 영·일·중 번역 (한국어 원문은 `data/members.js`) |
| `gallery.json` | 사진첩 사진 목록(파일 경로·설명·태그) |
| `i18n-data.js` | 사이트 문구의 영·일·중 번역 사전 — **생성물이므로 직접 고치지 말 것.** `tools/i18n_*.py`를 고친 뒤 `python3 tools/build_i18n.py`로 다시 만듭니다 |
| `assets/intro/` | 첫 화면 인트로 (사진 `photos/`, `intro.css`, `intro.js`, 배경음악 `bgm*.mp3`) |
| `assets/members/` | 구성원 사진 (정사각형 JPG) |
| `assets/gallery/` | 사진첩 이미지 — `full/`(크게 보기용 원본), `thumb/`(그리드용 썸네일) |

사진첩 사진은 `python3 tools/add-gallery-photo.py`로 넣으면 리사이즈와 `gallery.json` 추가를 한 번에 합니다(아래 「사진 추가하기」 참고).

### 5. 수정 후 확인 팁

- 반영까지 **1~2분**쯤 걸립니다. 바로 안 보이면 잠시 뒤 다시 새로고침하세요.
- 브라우저가 예전 파일을 캐시해 두었을 수 있습니다. **시크릿(비공개) 창**에서 열어 보거나
  **강력 새로고침**(Windows `Ctrl+Shift+R`, Mac `Cmd+Shift+R`)을 해 보세요.
- CSS·JS를 바꿨는데 계속 예전 화면이라면 `index.html`에서 그 파일을 불러오는 주소 끝의
  캐시 버스팅 값(`style.css?v=20261205a`처럼 `?v=` 뒤의 글자)을 새 날짜·문자로 바꿔 주면 캐시가 확실히 새로워집니다.
- 주소에 `?lang=en`, `?lang=ja`, `?lang=zh`를 붙이면 다른 언어 화면을 바로 확인할 수 있습니다.

## 내 소개글 고치기 (구성원용)

소개글은 `data/members.js` 한 파일에 모여 있습니다. **자기 객체 하나만** 고치면 됩니다.

1. `data/members.js`를 열고 자기 이름이 있는 객체를 찾습니다.

   ```js
   {
     "id": "seoyeong-cho",
     "name": "조서영",
     "nameEn": "Cho Seoyeong",
     "photo": "assets/members/seoyeong-cho.jpg",
     "program": "phd",
     "tag": "박사과정",
     "headline": "도시숲의 구조와 열환경을 공간 데이터로 분석합니다",
     "bioKo": "i-Tree와 CFD, GIS를 …",
     "bioEn": "",
     "interests": ["도시숲 구조 분석", "GIS 공간분석"],
     "keywords": ["i-Tree", "CFD", "GIS"],
     "email": "whtjdud010@gnu.ac.kr",
     "links": []
   },
   ```

2. 고칠 수 있는 항목
   - `headline` — 카드에 보이는 한 줄 소개 (비우면 `bioKo` 앞부분이 나옵니다)
   - `bioKo` — 국문 소개글. 2~4문장이면 충분하고, 빈 줄로 문단을 나눌 수 있습니다.
   - `bioEn` — 영문 소개 (선택)
   - `interests` — 연구 관심사 목록, `keywords` — 키워드 목록 (큰따옴표로 감싼 목록)
   - `email` — 공개할 메일 주소
   - `links` — `[{ "label": "ORCID", "href": "https://orcid.org/…" }]`
   - `photo` — 사진을 넣으려면 `assets/members/`에 정사각형 이미지를 넣고
     `"photo": "assets/members/내이름.jpg"` 한 줄을 추가합니다.

3. `id` / `name` / `program` / `tag`는 명단 관리용이므로 바꾸지 마세요.
   아직 소개글을 받지 않은 구성원은 `"pending": true`로 두면 이름과 과정만 표시됩니다.

4. 저장한 뒤 커밋합니다.

   ```bash
   git add data/members.js
   git commit -m "docs: 조서영 소개글 수정"
   git push
   ```

**코드를 만지지 않고 하려면** 사이트의 구성원 섹션에서 「내 소개글 작성하기」를 누르세요.
입력한 내용이 카드 미리보기와 `members.js`에 그대로 붙일 수 있는 형식으로 만들어지고,
JSON을 복사하거나, 화면의 「GitHub Issue로 제출」 버튼으로 미리 채운 Issue를 열거나,
메일로 보낼 수 있습니다. Issue는 GitHub 계정으로 로그인해 제출하며, 연구실에서 확인 후
`data/members.js`에 반영합니다.

## 논문·과제 검색

논문(50편)과 연구과제(19건) 목록 위에 검색창이 있습니다.

- 제목·저자·저널(과제는 과제명·발주처)을 실시간으로 찾고, 연도 버튼과 함께 좁힐 수 있습니다.
- 결과 수가 `50편 중 3편`처럼 표시되고, 없으면 초기화 버튼이 있는 안내가 나옵니다.
- `BVOC`↔`NVOC`↔`피톤치드`, `VR`↔`가상현실`, `열환경`↔`thermal`, `가명정보`↔`pseudonymized`,
  구성원 이름↔영문 저자 표기(`김건우`↔`Kim G.`)처럼 동의어를 함께 찾습니다.
  동의어 목록은 `app.js`의 `SEARCH_SYNONYMS`에서 고칩니다.
- 빠른 검색 칩(BVOC·열환경·VR·가명정보 등)을 누르면 바로 검색됩니다.

## 사진 추가하기 (사진첩)

사진첩은 `gallery.json` 목록으로 그려집니다. 사진을 넣는 방법은 두 가지입니다.

**1) 스크립트로 한 번에 (권장)** — 리사이즈와 목록 추가를 같이 합니다.

```bash
python3 tools/add-gallery-photo.py ~/Desktop/photo.jpg \
    --slug table-mountain \
    --caption "테이블마운틴에서" \
    --tag "케이프타운"
```

**2) 직접 넣기**

1. 원본을 `assets/gallery/full/<이름>.webp` (긴 변 1500px 정도), 그리드용 정사각형을
   `assets/gallery/thumb/<이름>.webp` (720×720)로 저장합니다.
2. `gallery.json`의 `photos` 배열 끝에 한 줄을 추가합니다.

   ```json
   {
     "src": "assets/gallery/full/table-mountain.webp",
     "thumb": "assets/gallery/thumb/table-mountain.webp",
     "alt": "테이블마운틴에서 바라본 시내",
     "caption": "테이블마운틴에서",
     "tag": "케이프타운"
   }
   ```

`tag`가 같으면 사진첩 위의 필터 버튼 하나로 묶입니다. 새 `tag`를 쓰면 버튼이 자동으로 생깁니다.
사진은 그리드에서 3열 정사각형으로 보이고, 누르면 크게 보기(라이트박스)가 열립니다.
그리드 이미지는 `loading="lazy"`로 화면에 가까워질 때만 읽고, 첫 네 장만 먼저 읽습니다.
JPG 사진을 WebP로 한꺼번에 바꾸려면:

```bash
python3 tools/convert_gallery_images.py --backup ~/gallery-jpg-backup --remove-jpg
```

## 배포 (GitHub Pages)

1. 저장소 `Settings → Pages`에서 Source를 **Deploy from a branch**로 선택합니다.
2. Branch를 **main**, 폴더를 **/(root)** 로 지정하고 저장합니다.
3. 잠시 후 `https://sunbear5020.github.io/hel-fei-site/` 에서 확인할 수 있습니다.

## 다국어 (KR · EN · JP · ZH)

헤더 오른쪽의 `KR EN JP ZH` 버튼으로 전환합니다. 선택은 `localStorage`(`fei-hel-lang`)에 남고,
`?lang=ko|en|ja|zh` 로 바로 열 수도 있습니다. 언어를 바꾸면 주소의 `?lang=`도 함께 바뀌어
그 상태 그대로 공유할 수 있고, `<head>`의 `hreflang` 대체 링크도 언어별 주소를 가리킵니다.
`<html lang>`도 함께 바뀝니다.

| 파일 | 역할 |
| --- | --- |
| `i18n.js` | 언어 전환 엔진(문자열·속성·블록 번역, 국문 복원) |
| `i18n-data.js` | 번역 사전 — **직접 고치지 말고** 아래 원본을 고친 뒤 다시 생성 |
| `tools/i18n_1.py` ~ `i18n_4.py` | 번역 원본(국문 원문 + EN/JA/ZH) |
| `tools/build_i18n.py` | `i18n-data.js` 생성 · 번역 누락 점검 |
| `data/members-i18n.js` | 구성원 소개글(국문은 `data/members.js`)의 EN/JA/ZH |

문구를 고칠 때:

```bash
python3 tools/build_i18n.py --check   # 번역 없는 국문 문자열 확인 후 i18n-data.js 재생성
```

`index.html`의 국문을 고치면 같은 문장을 `tools/i18n_*.py`에서도 찾아 고쳐 주세요
(`--check`가 누락된 문장을 알려 줍니다). 일본어·중국어는 `word-break: normal`로
글자 단위 줄바꿈을 쓰고, 국문은 기존 `keep-all`을 유지합니다.

## 논문 목록·피인용 수 자동 갱신 (월 1회)

워크플로 정의는 `.github/update-publications.yml.template`에 있습니다. GitHub App의
`workflows` 권한 제한으로 `.github/workflows/`에 바로 푸시할 수 없어 템플릿으로 두었습니다.
GitHub 웹에서 이 파일을 `.github/workflows/update-publications.yml`로 옮기면(또는 같은 내용으로
새 파일을 만들면) 매월 1일 06:00 KST에 `tools/update_publications.py`가 자동 실행됩니다.

- OpenAlex(저자 ORCID `0000-0002-7099-2223`)에서 논문과 피인용 수를 받고, OpenAlex에 없는
  DOI는 Crossref에서 피인용 수를 보완합니다.
- 각 항목의 `피인용 N` 배지와 `#pubUpdated` 날짜, 연도 필터 건수를 고쳐 커밋합니다.
- 새 논문은 **자동으로 넣지 않고** `data/publications-status.json`에 후보로 남깁니다.
  `--add-new`를 주면 연구실 소속이 확인되고 산림·환경·건강 분야인 영어 논문만 자동 추가합니다
  (동명이인·다른 분야 유입 방지). 한글 제목 논문은 4개 언어 번역이 필요해 후보로만 둡니다.
- Actions 탭에서 `Run workflow`로 직접 실행할 수 있습니다.

```bash
python3 tools/update_publications.py --check   # 파일을 고치지 않고 결과만 보기
python3 tools/update_publications.py --add-new # 갱신 + 조건 통과 논문 추가
```

## 프로젝트

- **숲결 (Soopgyeol)** — 대국민 산림치유 맞춤 추천 프로토타입
  https://sunbear5020.github.io/forest-healing-prototype/

## 연락처

- 경상국립대학교 농업생명과학대학 2호관(452동) 237호
- bkim5020@gnu.ac.kr · 055-772-1852

---

© FEI · HEL, Gyeongsang National University.
