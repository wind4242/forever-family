# 🌿 Pi Family Memorial — **FOREVER FAMILY**

> **“파이네트워크에서 세계 각국에 맞춘 가족들 사진이나 동영상을 올리면
> 거기에 맞는 추모관도 만들고 가족들과 함께한 추억을 되새기는 나만의 공간”**
>
> 그 안에서 **FOREVER MOMENTS** — 지금 함께하고 싶은 취미·운동을 계절(봄·여름·가을·겨울)에 담아
> 사진과 동영상으로 다시 시청하는 계절 영상 기능입니다.

Pi Browser 안에서 동작하는 **가족 추억 · 추모관 웹앱**입니다.
사진과 동영상을 올리면 문화권에 맞는 테마의 추모관과 사진첩이 만들어지고,
헌화·촛불·분향·별 띄우기 같은 추모 의식과 방명록으로 가족과 마음을 나눌 수 있습니다.

| 항목 | 내용 |
|---|---|
| 프론트엔드 | 순수 HTML/CSS/JavaScript (빌드 도구 불필요) |
| 백엔드 | Node.js + Express 4 + Multer 2 |
| 저장 | JSON 파일(`data/db.json`) + 업로드 파일(`data/uploads/`) — DB 설치 불필요 |
| Pi 연동 | Pi SDK **v2.0** (`sdk.minepi.com/pi-sdk.js`), Platform API `/v2/*` 서버 검증 |
| 언어 | 한국어 · English · 日本語 · 中文 · Español (5개) |
| 테마 | 국화·한지 / 촛불·로즈 / 선향·사쿠라 / 등불·청자 / 마리골드 / 별빛·숲 (6종) |
| 계절 영상 | **FOREVER MOMENTS** — 활동 5종(산책·낚시·등산·골프·수영)+직접 입력, 반려동물 프리셋, AI 상상 모드, 1·2·5분, 배경음악 3종 |
| AI 영상 | **외부 AI 사이트로 영상 만들기** — ① 계절·활동 → ② 추천 프롬프트(한/영 · 🔄 다른 장면 · 복사) → ③ Canva · PixVerse · Vidu **「프롬프트 복사 + 열기」**·**「공유」**, **내 AI 사이트 추가**(기기 저장) — 외부 서비스, 5개 언어 |
| 터치 안내 | 주요 버튼을 터치하면 꼬리(화살표)가 달린 **요약 말풍선** — 5개 언어, 위/아래 자동 배치, 화면 밖 클램핑, 2.6초 뒤 사라짐 |
| 개인정보 | 앱 하단·설정 모달 + **`GET /privacy`** 웹 페이지 (5개 언어: ko·en·ja·zh·es) |

---

## 1. 폴더 구조

```
pi-family-memorial/
├── server.js                    # Express 서버 (정적 서빙 + API + Pi Platform API 검증)
├── package.json
├── .env.example                 # 환경 변수 예시 (복사해서 .env 로)
├── README.md
├── HACKATHON_SUBMISSION.md      # Pi Next 해커톤 제출 가이드(요건·영문 설명·데모 영상·PiNet)
├── public/                      # 프론트엔드
│   ├── index.html
│   ├── styles.css               # 문화권 테마 · 모바일 우선 UI
│   ├── i18n.js                  # 5개 언어 문자열 + 테마·계절 + AI 사이트 + 개인정보처리방침
│   └── app.js                   # 화면·업로드·Pi 인증·로컬 폴백·방침 모달
├── pi-app-studio-single.html    # Pi App Studio 업로드용 단일 파일 번들 (자동 생성)
├── scripts/
│   ├── build-single.mjs         # 단일 번들 생성기 (npm run build:single)
│   ├── smoke-test.mjs           # 서버 API 흐름 검증 (npm run smoke)
│   └── dom-test.mjs             # jsdom 브라우저 화면·시청 플레이어 검증 (npm run dom)
└── data/                        # 실행 후 자동 생성 (db.json, uploads/)
```

---

## 2. 로컬에서 5분 만에 실행하기

### 준비물
- **Node.js 18 이상** (권장 20/22) — `node -v` 로 확인

### 실행

```bash
cd pi-family-memorial
npm install
cp .env.example .env      # (Windows: copy .env.example .env)
npm start
```

브라우저에서 **http://localhost:3000** 을 엽니다.

- 처음에는 **데모/로컬 모드**로 동작합니다. 서버가 안 떠 있어도(파일을 그냥 열어도)
  브라우저 저장소(IndexedDB)에 데이터를 보관하며 앱의 모든 기능을 그대로 써볼 수 있습니다.
- 서버가 떠 있으면 자동으로 **서버 저장 모드**로 전환되고, 사진·동영상이 `data/uploads/` 에 저장됩니다.
- **예시 추모관 둘러보기** 버튼을 누르면 사진 3장·방명록이 채워진 샘플이 만들어집니다.

### 검증 명령

```bash
npm test          # = 문법 검사 + 서버 API 스모크 + jsdom 화면 테스트 (API 61 + 화면 98 항목)
npm run build:single   # pi-app-studio-single.html 다시 만들기
npm run smoke     # 서버 API 만 확인
npm run dom       # 브라우저 화면(단일 번들)만 확인 — 개발 의존성 jsdom 사용
```

### `.env` 설정

| 변수 | 기본값 | 설명 |
|---|---|---|
| `PORT` | `3000` | 서버 포트 |
| `PI_API_KEY` | (없음) | Pi 개발자 포털의 **Server API Key**. 없으면 Pi 로그인 검증·결제 API 비활성(503) |
| `PI_SANDBOX` | `true` | `true`=Testnet/Test-Pi, `false`=Mainnet/실제 Pi |
| `PI_DEMO_ALLOW` | `true` | 일반 브라우저에서 데모 사용자로 API 사용 허용. **실서비스에서는 `false`** |
| `MAX_UPLOAD_MB` | `100` | 파일 1개 최대 용량 |
| `DATA_DIR` | `./data` | 데이터 저장 위치 (배포 시 영구 볼륨 경로 권장) |
| `PREMIUM_PRICE_PI` | `1` | 기존 결제 API 응답용 금액. 앱은 결제하지 않으며 **모든 테마·기능 무료** |
| `PRIVACY_CONTACT` | (없음) | `/privacy` 문의처(이메일 등). 없으면 "Pi 개발자 콘솔에 등록된 앱 담당자"로 표시 |
| `PRIVACY_CONTROLLER` | `FOREVER FAMILY` | `/privacy` 에 표시되는 운영자 이름 |

> ⚠️ `PI_API_KEY` 는 **절대 브라우저로 보내지 마세요.** 이 앱은 키를 `server.js` 에서만 사용합니다.

---

## 3. Pi 개발자 포털(`develop.pi`) 앱 등록

Pi 앱은 **Pi Browser 안에서** 열려야 Pi 로그인이 동작합니다.

1. Pi Browser(또는 Pi Desktop 앱)에서 `pi://develop.pinet.com` → **Pi Developer Portal** 접속
   (웹 주소: `https://develop.pi` / `https://developers.minepi.com`)
2. **New App** → 3개 필수 항목 입력
   - **App Network**: Testnet(테스트용) / Mainnet(실서비스)
     → 네트워크는 등록 후 **변경할 수 없습니다.** 테스트용 앱과 실서비스용 앱을 따로 만드세요.
   - **App URL**: 이 서버의 HTTPS 주소 (예: `https://my-memorial.example.com`)
   - 앱 이름·설명
3. 앱 상세 → **Checklist** 를 순서대로 진행
   - 호스팅 설정 → 앱 지갑(Wallet) 연결 → **Code Your App** → 나머지 항목
4. **API Key** 를 복사해 `.env` 의 `PI_API_KEY` 에 넣고 서버를 재시작합니다.
   - Testnet 앱 → Testnet 환경, Mainnet 앱 → 실제 환경 (이 앱은 결제 기능을 쓰지 않습니다)
5. 등록한 **App URL** 을 Pi Browser 주소창에 입력해 접속하면 Pi 계정 인증 창이 뜹니다.
   (Testnet 앱은 화면 상단에 검정·노랑 줄무늬가 표시됩니다.)

> 흐름 참고: Pi 측 문서는 `sdk.minepi.com/pi-sdk.js` 로드 → `Pi.init({version:'2.0', sandbox})` →
> `Pi.authenticate(['username','payments'], onIncompletePaymentFound)` → 사용자 검증은
> `GET https://api.minepi.com/v2/me` 에 `Authorization: Bearer <accessToken>`.
> 이 앱은 **결제를 쓰지 않습니다**(6개 테마·모든 기능 무료). 서버의 결제 승인/완료 API는 기존 호환용으로만 남아 있습니다.

---

## 4. Pi App Studio 단일 HTML 업로드

Pi App Studio 는 코드 **다운로드/업로드** 기능을 지원합니다(2025-11 업데이트).

1. Pi Browser → **Pi App Studio** 접속 → 앱 열기
2. **Customize App With Pi AI → Settings** 로 이동
3. **Upload App Code** 를 눌러 `pi-app-studio-single.html` 을 올립니다.
   (먼저 **Download App Code** 로 기본 코드를 받아 구조를 확인하면 이해가 빠릅니다.)
4. **Refresh** 하면 업로드한 화면이 반영됩니다. 이후에도 같은 방식으로 반복 수정·업로드할 수 있습니다.

`pi-app-studio-single.html` 은 CSS·JS·다국어·테마가 **모두 한 파일에 인라인**된 버전입니다.
백엔드가 없으므로 그 안에서는 자동으로 **로컬 저장 모드(IndexedDB)** 로 동작하고,
Pi 로그인은 Pi Browser 안에서 그대로 동작합니다.
앱은 6개 테마와 모든 기능을 **무료로 개방**해 결제가 필요 없습니다. 서버는 추모관 저장·사진 업로드·방명록에
쓰이므로, 서버 저장까지 쓰려면 3번의 서버 배포 후 `public/index.html` 버전을 앱 URL로 등록하는 구성을 권장합니다.

> 단일 파일을 수정할 때는 `public/` 원본을 고친 뒤 `npm run build:single` 로 다시 만드세요.
> (직접 고치면 다음 생성 때 덮어써집니다.)

---

## 5. 화면과 기능

### 5-1. 시작
- **Pi 계정으로 시작하기** → Pi Browser 안에서 `Pi.authenticate` 실행, `accessToken` 을 서버에서 `/v2/me` 로 재검증
- **데모로 둘러보기** → 일반 브라우저에서도 모든 기능 체험 (Pi 로그인 없이 바로 시작)

### 5-2. 추모관 만들기
- **대상 유형**: 사람(가족) / 반려동물 — 반려동물을 고르면 이름·관계 안내와 계절 프리셋이 반려동물용으로 바뀝니다.
- 고인·가족(또는 반려동물) 이름, 추모관 이름, 관계, 생년월일·별세일, **추모사**
- **테마 6종** 선택 — 문화권별 분위기
  | 테마 | 문화권 | 분위기 |
  |---|---|---|
  | 국화 · 한지 정원 | 한국 | 한지 아이보리, 국화, 먹색 |
  | 촛불 · 로즈 가든 | 서양 | 크림·버건디, 촛불 |
  | 선향 · 사쿠라 | 일본 | 연분홍, 선향 연기 |
  | 등불 · 청자 | 중국 | 청자 녹청, 등불 주황 |
  | 마리골드 · 촛불 | 라틴 | 테라코타, 마리골드 |
  | 별빛 · 평온한 숲 | 글로벌 | 미드나잇 블루, 별빛 |
- **공개 범위**: 나만 보기 / 가족과 함께(링크 공유, 방명록 허용)

### 5-3. 추억 올리기
- 사진·동영상 **다중 업로드**, 미리보기, 업로드 진행률
- 설명, 촬영 날짜, 장소, 태그 → **「사진」** 탭에 연도별로 자동 정렬
- 첫 사진이 추모관 **표지**가 되고, 홈의 **오늘의 추억** 카드로 무작위 회상

### 5-4. 추모 의식 · 방명록
- 헌화 🌼(테마별 꽃: 장미/국화/사쿠라/마리골드) · 촛불 🕯️ · 분향 🪔 · 별 띄우기 ✨
  — 테마에 따라 순서와 꽃이 바뀝니다.
- 방명록 글 남기기(가족 공개 시 누구나), 만든 사람은 방명록·추억·추모관 삭제 가능

### 5-5. **FOREVER MOMENTS** — 계절별 함께하는 취미·운동 시청
- 추모관 상세의 **「동영상」** 탭에서 **FOREVER MOMENTS** 섹션을 열 수 있음
- 탭 구성: **사진**(올린 추억) · **동영상**(FOREVER MOMENTS 추억 동영상 + 외부 AI 사이트로 영상 만들기) · **방명록**
- **대상 유형**: 추모관을 만들 때 **사람(가족)** / **반려동물**을 고름 — 반려동물을 고르면 이름·관계 안내와 계절 프리셋이 반려동물용으로 바뀝니다.
- **활동(사람)**: 계절과 상관없이 같은 6개 — **산책 · 낚시 · 등산 · 골프 · 수영 · 직접 입력**(공용, `ACTIVITIES`)
  | 구분 | 활동 |
  |---|---|
  | 사람(가족) | 산책 · 낚시 · 등산 · 골프 · 수영 · ✏️ 직접 입력 (모든 계절 공통) |
  | 반려동물 | 계절별 프리셋 유지 — 봄: 공원 산책·공놀이·꽃밭 냄새 맡기·햇살 아래 낮잠 / 여름: 바닷가 달리기·물놀이·그늘에서 쉬기·밤 산책 / 가을: 낙엽 쫓기·공 물어오기·산책로 걷기·담요 낮잠 / 겨울: 눈밭 놀이·따뜻한 담요·집 안 공놀이·짧은 산책 (**✏️ 직접 입력** 공통) |
  *(예전 계절별 프리셋으로 만든 기록은 그때의 활동 이름 그대로 계속 보입니다.)*
- 추모관에 올린 사진·동영상을 **전체 자동 포함**(나중에 올린 것도 포함)하거나 직접 골라 장면 구성
- **제작 방식**: 「실제 추억 재구성 영상」 / 「AI 상상 추억 영상」
  — AI 상상 모드는 사진 사이에 **AI가 상상한 계절 장면**을 넣고, 카드와 플레이어에
  **「AI 창작 장면 포함」 배지**를 항상 표시해 실제 기록과 구분합니다.
  *(이 배지가 붙은 장면은 외부 AI 서비스 호출 없이 앱이 절차적으로 그린 장면입니다.)*
- **영상 길이**: 1분 / 2분 / 5분 — 플레이어가 고른 길이만큼 장면을 순환 재생하고, 시간 표시(0:12 / 2:00)로 확인
- **장면 분위기·자막 문구**: 시트에 **「장면 분위기·자막 문구」** 칸이 있습니다. 계절·활동을 고르면 그 계절에 어울리는 장면 문구가 자동으로 채워지고,
  **「🔄 다른 문구」** 로 같은 계절·활동의 다른 장면(3가지 분위기)으로 바꾸거나 직접 고칠 수 있습니다.
  고른 문구는 기록에 저장되어 **영상 자막과 엔딩 카드에 그대로** 나옵니다(중복을 뺀 외부 AI 프롬프트 허브와는 별개).
- **배경음악 분위기**: 잔잔하고 따뜻한 / 밝고 행복한 / 웅장하고 감동적인 — Web Audio 앰비언트 톤이 분위기에 맞춰 바뀜
- **외부 AI 사이트로 영상 만들기**: 동영상 탭 아래 카드에서 **① 계절·활동 고르기 → ② 프롬프트 확인 → ③ 사이트 열기** 3단계로 한눈에 씁니다.
  **Canva(`www.canva.com`) · PixVerse(`app.pixverse.ai`) · Vidu(`www.vidu.com`)** 3곳 카드는 이름·설명 한 줄과 **「프롬프트 복사 + 열기」**(주) · **「공유」**(보조) 두 줄로만 되어 있습니다.
  주 버튼을 누르면 지금 화면의 추천 프롬프트가 클립보드에 복사되고 그 사이트가 새 창으로 열립니다(주소로 덮어쓰지 않음). 팝업이 막히면 프롬프트는 복사된 채로 "브라우저에서 열어 붙여넣기" 안내가 나옵니다.
  **「공유」** 는 `navigator.share`(Web Share API)로 프롬프트와 주소를 한 번에 카톡·메모·브라우저로 넘기고, 공유를 지원하지 않는 환경에서는 둘을 한 번에 복사합니다.
  **파이오니어 각자가 자기 개인 계정·개인 결제로** 이 사이트들에서 영상을 만든 뒤 추모관에 올려 함께 봅니다.
  앱 안 **「＋ 추억 동영상 만들기」** 는 무료로 바로 만들고 저장할 수 있어, 두 가지 역할이 분명합니다.
  외부 사이트에서 만든 영상을 내려받아 추모관에 올리면 계절 영상에 함께 담깁니다.
  *(앱은 이 사이트들로 사진을 보내지 않습니다. 각 사이트의 약관·개인정보처리방침을 따릅니다.)*
- **추천 프롬프트 자동 생성 · 복사**: 고른 계절과 활동(또는 직접 입력한 이름)과 추모 대상 이름으로 AI 영상용 프롬프트를 만들고,
  **한국어 / 영어(영문 AI 사이트용)** 를 골라 쓸 수 있습니다. 문구는 그 자리에서 고칠 수 있고 **「📋 복사」** 한 번으로 클립보드에 담겨
  버튼이 **「복사됨!」** 으로 바뀝니다. `동영상` 탭의 **외부 AI 사이트 허브에만** 있습니다(앱 안에서 만드는 **「＋ 추억 동영상 만들기」 시트**와 역할을 나눠, 같은 프롬프트가 두 번 나오지 않습니다).
- **내 AI 사이트 추가**: 사이트 3곳 아래 **「＋ 내 AI 사이트 추가」** 를 눌러야 입력칸이 펼쳐집니다(평소엔 접혀 있어 화면이 짧습니다).
  사이트 이름(선택)과 주소(`https://…`)를 넣어 저장하면 기기(`localStorage`, `pfm.aisites.v1`)에 최대 5곳까지 보관되고, 기본 사이트와 같은 **「프롬프트 복사 + 열기」·「공유」·「✕ 삭제」** 형식으로 표시됩니다.
  `https` 주소만 받고, 이미 있는 주소·기본 사이트와 겹치면 저장하지 않고 안내합니다.

### 5-6. 시청(Watch) 플레이어 — 시네마틱 추억 동영상
- 카드의 **「시청하기」**를 누르면 **`<canvas>` 로 매 프레임을 그리는 시네마틱 플레이어**가 전체 화면으로 열립니다.
- **Ken Burns 모션**: 장면마다 줌인 → 오른쪽 패닝 → 줌아웃 → 왼쪽 패닝이 번갈아 움직이고, 장면 사이는 **크로스페이드(약 0.9초)** 로 이어집니다.
- **계절 효과(캔버스 입자)**: 봄 흩날리는 벚꽃잎 + 봄 햇살 글로우 · 여름 반짝이는 햇살 보케와 물결 빛 ·
  가을 천천히 떨어지는 단풍잎과 노을빛 · 겨울 부드러운 눈송이와 포근한 비네트. 입자는 시간에 대해 결정적으로 움직여 미리보기와 저장 영상이 같습니다.
- **오프닝/엔딩 타이틀 카드**: 오프닝에는 추모 대상 이름과 계절·활동, 엔딩에는 「함께한 시간」·계절·활동·**시트에서 고른 장면 문구**·마지막 인사가 나옵니다.
- 장면 위 자막: 장면 문구(첫 문장)와 사진 설명·장소·날짜, 아래에 계절·활동이 겹쳐 표시됩니다.
- **재생/일시정지 · 이전/다음 장면 · 진행 바 · 장면 번호 · 재생 시간 · 음소거 토글**
- 키보드: `Space` 재생/일시정지, `←/→` 장면 이동, `Esc` 닫기
- **「💾 영상 파일로 저장」**(5개 언어): 보이는 그대로를 `canvas.captureStream(30)` + `MediaRecorder` 로 녹화해
  **MP4(H.264, 지원 시) 우선 · 미지원 시 WebM** 파일로 내려받습니다. 파일 이름은 `{추모관}_{계절}_{활동}.mp4`(예: `김순자_여름_산책.mp4`),
  앰비언트 배경음악도 함께 담기고, 진행률·「중지하고 저장」·화면 유지 안내가 표시됩니다.
  MediaRecorder/canvas 를 못 쓰는 브라우저에서는 버튼은 그대로 있고 누르면 안내 문구가 나옵니다.
- 캔버스 2D 를 쓸 수 없는 브라우저(구형·일부 WebView)는 예전처럼 `<img>/<video>` + CSS 입자로 같은 흐름을 재생합니다.

### 5-7. 설정
- 5개 언어 전환 (언어 선택은 기기에 저장)
- 계정 상태, 저장 방식(서버 / 이 기기) 표시
- **모두 무료**: 한국 한지·서양 로즈·일본 벚꽃·중국 연등·라틴 마리골드·글로벌 별빛 **6개 테마와 모든 기능을 Pi 결제 없이** 이용 — 설정 화면에 5개 언어 무료 개방 안내 배지를 표시하고, 유료 결제 버튼은 없습니다
- **내 기록 내려받기(JSON)**, 이 기기의 데모 데이터 지우기
- **개인정보처리방침** 바로가기(정보 영역)

### 5-8. 개인정보처리방침 (필수 요건)
- **앱 어디서나**: 화면 하단의 **「개인정보처리방침 · Privacy Policy」** 버튼 → 모달로 열림
- 모달 안에서 **KO / EN / JA / ZH / ES** 를 바로 전환할 수 있고, 각 언어의 시행일이 함께 표시됩니다
- **웹 페이지**: `GET /privacy` (`?lang=ko|en|ja|zh|es`, 없으면 브라우저 `Accept-Language` → 기본 영문)
  → 해커톤 제출 폼의 **Privacy Policy URL** 로 그대로 쓰면 됩니다
- 문구는 `public/i18n.js` 의 `PRIVACY` 한 곳에만 있고 앱 모달과 `/privacy` 페이지가 같은 내용을 씁니다
- 담긴 내용: 수집 항목(Pi uid·username, 올린 추모 데이터, 결제 식별자) · 이용 목적(비공개 가족 공간 제공만) · **제3자 판매/공유 없음** · 보관 위치·기간 · 이용자의 열람·수정·삭제 권리 · 공개 범위 · AI 기능과 외부 사이트 · 아동 · 변경 · 문의

---

## 6. API 목록

| Method | 경로 | 인증 | 설명 |
|---|---|---|---|
| GET | `/api/health` | — | 서버 상태, sandbox 여부, 데모 인증 허용 여부 |
| GET | `/api/config` | — | 프론트 설정값(테마·업로드 한도, 가격은 호환용) |
| POST | `/api/auth/verify` | body `accessToken` | Pi `/v2/me` 로 토큰 검증 후 사용자 등록 |
| GET | `/api/pi/me` | Bearer / X-Demo-Uid | 내 Pi 사용자 정보(기존 `premium` 필드도 그대로 반환) |
| POST | `/api/pi/approve` | Bearer / X-Demo-Uid | 기존 결제 API 호환용 — 앱은 결제를 호출하지 않음 |
| POST | `/api/pi/complete` | Bearer / X-Demo-Uid | 기존 결제 API 호환용 — 과거 결제 검증 시에만 premium 기록 |
| GET | `/api/memorials?scope=mine\|public` | 선택 | 추모관 목록 |
| POST | `/api/memorials` | 필요 | 추모관 생성 |
| GET | `/api/memorials/:id` | 선택 | 상세 + 방명록 (비공개는 403) |
| PATCH | `/api/memorials/:id` | 소유자 | 테마·공개범위·문구 수정 |
| DELETE | `/api/memorials/:id` | 소유자 | 추모관 + 파일까지 삭제 |
| POST | `/api/memorials/:id/tributes` | 선택 | `{type: flower\|candle\|incense\|star}` |
| POST | `/api/memorials/:id/guestbook` | 선택 | `{name, message}` |
| DELETE | `/api/memorials/:id/guestbook/:entryId` | 소유자 | 방명록 삭제 |
| GET | `/api/memories?memorialId=` | 선택 | 추억 목록 |
| POST | `/api/memories` | 소유자(multipart) | `file` + `memorialId,caption,takenAt,place,tags` |
| DELETE | `/api/memories/:id` | 소유자 | 추억 + 파일 삭제 (계절 기록 장면에서도 제거) |
| GET | `/api/memorials/:id/seasonal-activities` | 선택 | 계절 기록 목록 (장면 URL 포함) |
| GET | `/api/memorials/:id/seasonal-activities/:activityId` | 선택 | 계절 기록 단건 |
| POST | `/api/memorials/:id/seasonal-activities` | 소유자 | `{season,activityId,activityLabel,title,note,useAll,memoryIds,mode,durationSec,music}` |
| PATCH | `/api/memorials/:id/seasonal-activities/:activityId` | 소유자 | 같은 필드 부분 수정 |
| DELETE | `/api/memorials/:id/seasonal-activities/:activityId` | 소유자 | 계절 기록 삭제 |
| GET | `/uploads/<file>` | — | 업로드 파일 (Range 지원, 동영상 재생) |
| GET | `/privacy?lang=ko\|en\|ja\|zh\|es` | — | **개인정보처리방침 웹 페이지** (해커톤 제출용 URL) |

인증은 Pi Browser 에서는 `Authorization: Bearer <accessToken>`, 데모에서는 `X-Demo-Uid: <id>` 헤더를 사용합니다.
`PI_DEMO_ALLOW=false` 로 두면 데모 헤더는 무시됩니다.

---

## 7. 데이터 보관

```
data/
├── db.json          # 추모관 · 추억 메타데이터 · 방명록 · 결제 기록 · 사용자
└── uploads/         # 실제 사진/동영상 파일
```

- 백업: `data/` 폴더를 통째로 복사하면 됩니다.
- 초기화: 서버를 멈추고 `data/` 를 지우면 됩니다.
- 파일명은 충돌·경로 탈출을 막기 위해 서버가 무작위로 생성합니다.
- 배포 시 `DATA_DIR` 을 영구 볼륨(예: `/var/data`)으로 지정하세요. 컨테이너 재배포 시 데이터가 사라지는 걸 막습니다.

### 기기 자동 백업 · 백업 내보내기/불러오기
- **서버 모드에서도 자동 미러링**: 추모관, 추억(사진·동영상 파일은 IndexedDB Blob), 헌화, 방명록, 추억 동영상을 이 기기(`localStorage` 의 `mirror` + IndexedDB)에도 함께 저장합니다.
- **서버 초기화 후 자동 복원**: Render 무료 플랜처럼 재시작·재배포 시 서버 디스크가 비어도, 앱에 다시 들어오면 기기에 남은 백업으로 화면을 복원하고 `POST /api/memorials` · `POST /api/memories` · 방명록 · 헌화 · 계절 기록을 서버에 다시 올립니다.
- **명시적 저장/불러오기**: `설정 → 기기 백업` 또는 추모관의 `💾 기기에 저장` 에서 「내 기기에 저장 (백업 내보내기)」(JSON 파일 `forever-family-backup-YYYY-MM-DD.json` + 기기 미러 갱신)과 「백업 불러오기」(JSON 파일 선택 후 복원)를 쓸 수 있습니다. 5개 언어(ko/en/ja/zh/es) 지원.
- **삭제 보호**: 추모관을 명시적으로 삭제하거나 기기 데이터를 초기화하면 기기 미러와 IndexedDB 파일에서도 함께 지워져 삭제한 추모관이 다시 살아나지 않습니다.

---

## 8. 커스터마이즈

- **테마 추가**: `public/i18n.js` 의 `THEMES` 에 항목 추가 → `public/styles.css` 에 `body[data-theme="새id"] { --bg … }` 변수 세트 추가 → `app.js` 의 `themeSwatchStyle()` 에 미리보기 그라데이션 추가
- **언어 추가**: `public/i18n.js` 의 `LANGS` 와 `STRINGS` 에 같은 키 세트 추가
- **결제 금액**: `.env` 의 `PREMIUM_PRICE_PI` (기존 API 호환용 — 앱은 결제하지 않음)
- **추모 의식 추가**: `server.js` 의 `TRIBUTE_TYPES` + `app.js` 의 `icons`/`riteButtonsHtml`
- **계절·취미 프리셋 추가**: `public/i18n.js` 의 `ACTIVITIES`(사람 공용 활동 id) 와 `SEASONS[].petPresets`(반려동물) 추가
  + 같은 파일 `STRINGS` 의 `act.<id>` / `actpet.<계절>.<id>` 문구 추가 (5개 언어 모두)
  — 예전 `SEASONS[].presets` 는 이미 저장된 기록의 이름 표시용으로 남겨 둡니다(`act.<계절>.<id>`)
- **영상 길이·음악 분위기 추가**: `public/i18n.js` 의 `VIDEO_LENGTHS` / `MUSIC_MOODS` + `app.js` 의 `MOOD_TONES`
  + `server.js` 의 `VIDEO_LENGTHS` / `MUSIC_MOODS`
- **AI 영상 사이트 바꾸기·추가**: `public/i18n.js` 의 `AI_SITES`(이름·주소·표시 도메인) + 같은 파일 `STRINGS` 의 `ai.site.<id>` (5개 언어)
  — 사용자가 직접 저장하는 사이트는 `app.js` 의 `customSites()` / `AI_SITES_KEY`(`pfm.aisites.v1`)
- **추천 프롬프트 문구 바꾸기**: `app.js` 의 `PROMPT_BANK`/`PROMPT_BANK_PET`/`PROMPT_CUSTOM`(계절·활동 장면) · `buildAiPrompt()`(문장 틀) + `STRINGS` 의 `ai.prompt.*` (5개 언어)
- **개인정보처리방침 문구**: `public/i18n.js` 의 `PRIVACY`(5개 언어 10개 항목) + `PRIVACY_DATE`
  — 앱 모달과 `GET /privacy` 페이지가 **같은 문구**를 쓰므로 한 곳만 고치면 됩니다
- 수정 후 `npm run build:single` 을 잊지 마세요.

---

## 9. 보안 체크리스트 (실서비스 전)

- [ ] `PI_API_KEY` 를 `.env`(서버)에만 두고, 저장소에 커밋하지 않기 (`.gitignore` 포함됨)
- [ ] `PI_DEMO_ALLOW=false` 로 변경 → Pi 로그인 토큰 없이는 API 사용 불가
- [ ] HTTPS 로 배포 (Pi Browser 앱 URL 은 HTTPS 필수)
- [ ] `PI_SANDBOX=false` + Mainnet 앱 등록 + 앱 지갑 연결
- [ ] 업로드 파일은 `/uploads` 에서 `nosniff` + CSP `sandbox` 헤더로 서빙 (기본 적용됨)
- [ ] 결제는 반드시 `onReadyForServerCompletion` → 서버 `complete` 성공 후에만 기능 부여 (구현됨)
- [ ] 필요 시 방명록 스팸 방지(현재 추모관당 500건 제한)와 레이트 리밋 추가
- [ ] `PRIVACY_CONTACT` 를 실제 문의처로 설정하고, `/privacy` 가 배포 도메인에서 열리는지 확인

---

## 10. 배포 예시 (Render / Railway / Fly.io / VPS)

1. 이 폴더를 GitHub 에 올립니다.
2. Node 웹 서비스로 생성 → Build: `npm install` / Start: `npm start`
3. 환경 변수에 `.env` 값 등록(`PI_API_KEY`, `PI_SANDBOX`, `PI_DEMO_ALLOW`, `DATA_DIR=/var/data`)
4. 영구 디스크(볼륨)를 `DATA_DIR` 에 마운트
5. 발급된 HTTPS 주소를 Pi 개발자 포털의 **App URL** 로 등록
6. Pi Browser 로 접속 → Pi 로그인 → 추모관 생성/업로드/결제 확인

---

## 11. 검증 결과 (이 폴더에서 실제 실행한 내용)

`npm test` (= `node --check` 문법 검사 + `scripts/smoke-test.mjs` + `scripts/dom-test.mjs`):
```
서버 API 스모크 — 77개 항목 전부 성공
  계절 영상: 생성/목록/단건/수정/삭제, 인증·타인·없는 계절·장면 없음·길이 오류 차단,
            전체 장면 자동 포함, 장면 선택(타인 id 무시), 비공개 열람 차단,
            제작 방식(AI)·길이·음악 저장, 추억 삭제 시 장면 정리, 추모관 삭제 시 함께 삭제,
            상세 seasonalCount · /api/health counts 반영, 대상 유형(person → pet),
            무료 개방(이전 유료 테마 3종 결제 없이 생성) · 기존 /api/config 결제 응답 호환
  개인정보처리방침: GET /privacy(영문 기본) · ?lang=ko · ?lang=ja · Accept-Language 자동 선택 ·
            알 수 없는 언어 → 영문, HTML·nosniff·Vary 헤더, index.html 로 대체되지 않음,
            방침 핵심 3요소(수집·목적·미판매)·uid/username 명시, 앱 하단 바로가기 존재,
            /api/config·/api/health 의 privacy 메타, AI 영상 사이트 3곳
브라우저 화면(jsdom) — 240개 항목 전부 성공
  로컬 모드(단일 번들): 웰컴 → 데모 로그인 → **하단 개인정보처리방침 모달(KO→EN→JA→KO, 10개 항목)** →
  설정 정보 영역 바로가기 → 예시 추모관 → **주요 버튼 터치 요약 말풍선(문구 5개 언어·위/아래 배치·
  꼬리 중앙 정렬·화면 밖 클램핑·다른 버튼으로 이동·2.6초 자동 숨김·시트 열면 정리·탭/필터 동작 유지)**
  → **탭 이름 사진·동영상(5개 언어)** → 계절 필터 바로 아래 추억 동영상 만들기 버튼 → 동영상 탭 →
  **허브 제목·①②③ 3단계** → **AI 영상 사이트 3곳(주소·새 창·noopener·「프롬프트 복사 + 열기」·「공유」·팝업 차단 안내·공유/복사 대체·토스트)** → **추천 프롬프트(계절·활동 반영·한/영 전환·수정·작은 「📋 복사」·「복사됨!」)** →
  **내 AI 사이트(기본 접힘·펼치기·https 검증·중복 차단·저장하면 다시 접힘·localStorage·재실행 유지·삭제)** →
  **스크롤 위치 보존(계절 필터 5·탭 3·프롬프트 칩 3·헌화·언어 전환·시트 칩·화면 전환 시 맨 위)** →
  계절/취미 선택 → **시트에 추천 프롬프트 없음(중복 제거)** → 장면 문구 자동 채움·「🔄 다른 문구」 → 장면 2장 선택 → 계절 기록 생성·저장 → 시청 플레이어(캔버스·오프닝/엔딩·자막·파티클·
  장면 전환·순환·일시정지·음소거) → FOREVER MOMENTS 병기 → AI 상상 모드(카드·플레이어 배지,
  AI 장면 삽입) → 길이 2분·음악 밝은 톤 반영 → 언어 전환(5개 언어 키 누락 없음, AI 허브도 영어) →
  다시 열어도 유지(localStorage) → 삭제 → 반려동물 추모관 생성·🐾 표시·프리셋·시청·직접 입력 취미
  서버 모드(같은 화면 + 실제 Express): 서버 감지 → 추모관·사진 2장 → **/privacy 웹 링크 + 실서버 GET /privacy**
  → 계절 기록(가을·5분·웅장한 음악) → 서버 저장 확인 → 시청(/uploads 이미지) → 서버에서 삭제
```

- 단일 번들(`pi-app-studio-single.html`, 로컬 저장 모드)은 위 흐름을 jsdom 에서 실제 클릭으로 확인했습니다.
- 서버 모드(`public/index.html` + Express)는 jsdom 의 `fetch` 를 실제 서버로 연결해 같은 흐름으로 확인했고,
  저장된 계절 기록을 API 로 다시 읽어 서버 쪽 값(계절·길이·음악·장면 수)까지 대조했습니다.
- 서버 API 77개는 실제 Express 서버를 임시 데이터 폴더로 띄워 검증합니다.
- 5개 언어(`ko`,`en`,`ja`,`zh`,`es`)의 **키 세트가 모두 동일**한지(341개 키)와, 개인정보처리방침 10개 항목이
  5개 언어 모두 채워졌는지, 무료 개방 안내 문구가 5개 언어에 있는지 테스트에서 검사합니다.

> Pi Browser · 실제 Pi 로그인은 이 환경에서 실행할 수 없어 **미검증**입니다(앱은 결제 기능을 쓰지 않습니다).
> WebM 저장(MediaRecorder)도 헤드리스 환경에는 없어 버튼이 숨겨지는지만 확인했고, 실제 녹화는 **미검증**입니다.
> 외부 AI 영상 생성 서비스는 호출하지 않으므로, AI 상상 모드의 장면은 앱이 절차적으로 그린 이미지입니다.
> Canva·PixVerse·Vidu 는 **링크·프롬프트 복사·공유**만 제공하며, 실제 영상 생성은 그 사이트에서 이용자가 합니다(**미확인**).
> Pi Browser 안의 `window.open`·Web Share 동작은 이 환경에서 실제 기기로 확인하지 못했습니다(**미확인**) — 막힐 때를 위한 안내와 복사 대체를 함께 넣었습니다.
> PiNet 서브도메인 발급과 외부 서버 배포도 **미확인**입니다(절차는 `HACKATHON_SUBMISSION.md` 참고).

---

## 12. 참고한 공식 문서

- Pi SDK 문서(홈·Core·Platform API·Developer Portal): https://pi-apps.github.io/pi-sdk-docs/
  - `Pi.init({version:'2.0', sandbox})`, `Pi.authenticate([...], onIncompletePaymentFound)`,
    `Pi.createPayment(paymentData, {onReadyForServerApproval, onReadyForServerCompletion, onCancel, onError})`
  - Platform API: `GET /v2/me`, `POST /v2/payments/{paymentId}/approve`, `POST /v2/payments/{paymentId}/complete`
- Pi App Studio 코드 다운로드/업로드 발표: https://minepi.com/blog/app-studio-code/
- Pi 데모 앱(참고 구현): https://github.com/pi-apps/demo
- **Pi Next 해커톤(200,000 USDT)**: https://minepi.com/pi-next/ · 등록 https://developers.minepi.com/hackathon/register
  - 마감: 2027-01-05 23:59 PST = **2027-01-06 16:59 KST**
- PiNet 안내: https://pi-apps.github.io/community-developer-guide/docs/importantTopics/piNet/

---

## 13. Pi Next 해커톤 제출 준비

**`HACKATHON_SUBMISSION.md`** 에 제출용 내용을 모아 두었습니다.

- 공식 요건 체크리스트(영문 앱 이름·로고·영문 설명·미리보기 이미지·**PiNet 연동**·**개인정보처리방침**·3분 데모 영상)
- 제출 폼에 바로 붙여넣을 **영문 이름·짧은 설명·긴 설명**
- **Privacy Policy URL** — `https://<배포 도메인>/privacy` (앱 하단·설정에서도 열림, 5개 언어)
- **PiNet 연동** 절차(디렉터리 등록 → Checklist 의 PiNet Subdomain → `*.pinet.com`)
- 서버 배포·환경변수(`PI_API_KEY`, `PI_SANDBOX=false`, `PI_DEMO_ALLOW=false`, `PRIVACY_CONTACT`)
- **3분 데모 영상 체크리스트 + 스토리보드**(촬영 순서·화면·내레이션)
- 제출 직전 최종 점검 명령(`npm test` → `npm run build:single`)과 **미확인 항목 표**

즐거운 기억을 오래 간직하는 정원이 되길 바랍니다. 🌿
