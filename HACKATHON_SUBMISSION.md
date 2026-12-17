# 🏆 Pi Next 해커톤 제출 가이드 — **FOREVER FAMILY**

> 이 문서는 `pi-family-memorial/` 코드를 **Pi Next 해커톤** 공식 요건에 맞춰 제출하기 위한 실무 체크리스트입니다.
> 공식 요건은 2026-12-16에 [minepi.com/pi-next](https://minepi.com/pi-next/) 에서 확인했습니다.
> 주최 측이 일정·규칙을 바꿀 수 있으니 **제출 직전에 공식 페이지를 한 번 더 확인**하세요.

---

## 0. 한눈에 보기

| 항목 | 내용 |
|---|---|
| 해커톤 | **Pi Next** — Build Apps on Pi With AI Agents (상금 200,000 USDT + 최대 20M Pi 마케팅 지원) |
| 등록 | Developer Web Console → **Hackathon 탭** → [developers.minepi.com/hackathon/register](https://developers.minepi.com/hackathon/register) (팀원 전원 각자 등록) |
| 최종 제출 | Developer Web Console 의 제출 폼 (앱 1개당 팀원 1명만 제출) |
| 마감 | **2027-01-05(화) 23:59 PST** = **2027-01-06(수) 07:59 UTC** = **2027-01-06(수) 16:59 KST** |
| 제출물 | 앱(Mainnet Pi App 또는 SoloHost App) + 3분 이내 공개 데모 영상 + 팀원 목록 |
| 앱 필수 요건 | 영문 앱 이름 · Pi 트레이드마크 가이드를 지킨 로고 · 정확한 영문 설명 · 앱 화면 미리보기 이미지 · **PiNet 연동** · **개인정보처리방침** |
| 참가 자격 | 만 18세 이상, 계정 1개, 팀당 최대 3개 앱 제출 |

---

## 1. 요건 체크리스트

| # | 공식 요건 | 이 저장소의 상태 | 남은 일 |
|---|---|---|---|
| 1 | 영문 앱 이름 | ✅ `FOREVER FAMILY` (앱 표기 `FOREVER MOMENTS` 는 계절 영상 기능 이름) | — |
| 2 | 정확한 영문 설명 | ✅ 아래 2장에 초안 수록 | 제출 폼에 붙여넣기 |
| 3 | Pi 트레이드마크를 지킨 로고 | ⚠️ 후보 이미지 있음 — `downloads/forever-family-icon-1024.png` | [트레이드마크 가이드](https://minepi.com/pi-trademark-guidelines/)와 대조 후 확정 |
| 4 | 앱 화면 미리보기 이미지 | ❌ 없음 (배포 후 캡처 필요) | Pi Browser에서 실제 화면 캡처 |
| 5 | **PiNet 연동** | ⚠️ 코드는 준비됨(로그인 없이 둘러보기 가능) | Ecosystem Directory 등록 + PiNet 서브도메인 신청 (4장) |
| 6 | **개인정보처리방침** | ✅ 앱 하단·설정 모달 + **`GET /privacy`** (5개 언어) | 배포 후 URL을 제출 폼에 기입 (3장) |
| 7 | 3분 이내 공개 데모 영상 | ❌ 없음 | 6장 스토리보드로 촬영 → YouTube 공개 |
| 8 | Pi SDK v2.0 · Pi 인증 | ✅ 구현 (서버 검증 포함) | 결제는 사용하지 않음(모든 테마·기능 무료), 배포 후 `PI_API_KEY` 설정 |
| 9 | 팀원 목록 | — | 팀원 전원 Hackathon 탭에서 등록했는지 확인 |

---

## 2. 제출 폼에 넣을 영문 정보 (초안)

**App name (English)**
```
FOREVER FAMILY
```

**Short description (한 줄, 100자 이내)**
```
A private memorial garden where families worldwide turn photos and videos into cultural memorials and seasonal memory films.
```

**Full description (제출 폼 본문용)**
```
FOREVER FAMILY is a private memorial garden for families around the world.

Upload photos and videos of someone you love — a grandparent, a parent, or a pet — and
the app builds a memorial in a theme that fits your culture: Korean hanji and chrysanthemum,
Western candle and rose, Japanese sakura, Chinese lantern, Latin marigold, or a global
starlight garden. A timeline sorts memories by date, a daily "memory of today" brings one
back at random, and guests can leave flowers, candles, incense or stars and write in the
guestbook.

FOREVER MOMENTS, the app's seasonal film section, gathers the hobbies and everyday routines
you shared — a walk along the flower path in spring, swimming in summer, a cup of tea in
autumn, a short walk in winter — into a gentle film that plays with seasonal light, particles
and music. Films can be 1, 2 or 5 minutes long with three music moods, and you can mark a film
as a real reconstruction of your uploads or as an AI-imagined memory; AI-imagined scenes are
always labelled so they are never mistaken for a real photograph. You can also make a video
with an external AI video site (Canva, PixVerse, Vidu — one tap to copy the suggested prompt
and open the site, one tap to send the prompt and the address together through the phone's
share sheet, plus a suggested prompt you can copy or edit) and upload it back into the garden.
You can also save the AI sites you use yourself on this device.

Who it is for: families who want one private place for the memories of the people and pets
they have lost, and who want to keep revisiting the small, ordinary times they shared.

How Pi is part of the experience: Pioneers sign in with Pi (Pi SDK v2.0, verified on the
server), so there is no new username or password and every memorial belongs to a real,
identity-verified person. Every theme — Korean Hanji, Western Rose, Japanese Sakura, Chinese
Lantern, Latin Marigold and Global Starlight — and every feature is free: there is no Pi
payment and no locked theme. The settings screen says so in all five languages.
```

**Category / keywords (폼에 항목이 있으면)**
```
Social · Lifestyle · Family memory archive · Memorial
```

---

## 3. 개인정보처리방침 (Privacy Policy) — 제출 폼의 URL

### 어떻게 동작하나
- **앱 안**: 모든 화면 **하단의 「개인정보처리방침 · Privacy Policy」** 버튼, 그리고 **설정 → 정보** 영역에서 바로 열립니다. 모달 안에서 **KO / EN / JA / ZH / ES** 로 즉시 전환할 수 있습니다.
- **웹 페이지**: Express 서버가 **`GET /privacy`** 를 제공합니다. 해커톤 제출 폼에는 이 주소를 넣으세요.
  - 언어 선택 순서: `?lang=ko|en|ja|zh|es` → 브라우저 `Accept-Language` → 기본 **영문**(심사자 기본값)
  - 문구는 `public/i18n.js` 의 `PRIVACY` 한 곳에만 있고, 앱 모달과 `/privacy` 페이지가 **같은 문구**를 씁니다.

### 제출 폼에 넣을 URL (배포 후)
```
https://<배포한-도메인>/privacy          ← 그대로 (브라우저 언어에 맞춰 표시, 기본 영문)
https://<배포한-도메인>/privacy?lang=en   ← 항상 영문으로 고정하고 싶을 때
```

### 방침에 담긴 내용
1. 수집하는 정보 — Pi 인증(uid, username), 이용자가 직접 올린 추모 데이터(사진·동영상·이름·관계·날짜·추모사·방명록), 결제 식별자(paymentId·txid), 기기 저장 정보
2. 이용 목적 — **비공개 가족 공간(추모관·사진·동영상·추억 동영상·방명록) 제공만**
3. 제3자 제공·판매 없음 — 판매·대여·광고 목적 제공 없음. Pi Platform API(로그인 검증·결제 승인), Google Fonts·Pi SDK 로딩에 따르는 기본 요청 정보만 명시
4. 보관 위치·기간 — 서버 `data/db.json` + `data/uploads/`, 또는 기기 브라우저 저장소. 추모관 삭제 시 파일까지 삭제
5. 이용자 권리 — 언제든 수정·삭제, JSON 내려받기, 전체 삭제 요청
6. 공개 범위 — 나만 보기(기본) / 가족과 함께(링크)
7. AI 기능과 외부 사이트 — AI 장면은 기기에서 그림, 외부 AI 사이트로 사진을 보내지 않음
8. 아동의 개인정보 · 9. 방침 변경 · 10. 문의

### 제출 전에 꼭 할 일
- `.env` 에 **문의처**를 실제 값으로 넣으세요. (넣지 않으면 "Pi 개발자 콘솔에 등록된 앱 담당자"로 표시됩니다.)
  ```
  PRIVACY_CONTACT=you@example.com
  PRIVACY_CONTROLLER=FOREVER FAMILY        # 운영자 표기(개인 이름을 넣어도 됩니다)
  ```
- 방침을 고쳤다면 `public/i18n.js` 의 `PRIVACY_DATE` 와 각 언어의 `date` 를 함께 바꾸세요(앱·페이지에 시행일로 표시됩니다).

---

## 4. PiNet 연동

PiNet 은 Pi 앱을 Pi Browser 밖(Chrome·Safari 등)에서도 열 수 있게 해 주는 주소(`*.pinet.com`)입니다.
해커톤은 **모든 앱에 PiNet 연동**을 요구합니다.

1. 앱을 **Ecosystem App Directory** 에 등록합니다(Developer Portal 의 Mainnet 앱 요건과 체크리스트 완료 후 노출).
   - PiNet 서브도메인은 **디렉터리에 등록된 앱**만 신청할 수 있습니다.
2. Developer Portal → 앱 → **Checklist** → **“PiNet Subdomain”** 단계에서 원하는 서브도메인을 입력합니다.
   - **검증된 앱 도메인의 서브도메인**을 써야 하고, 중복 선점 방지를 위해 4~5자리 숫자가 자동으로 붙습니다.
   - 예: `foreverfamily` → `foreverfamily12345.pinet.com`
3. 발급된 PiNet 주소를 제출 폼·데모 영상·게시물에 사용합니다.

### PiNet 사용자가 막히지 않게 하는 조건 (이 앱의 현재 동작)
- PiNet 방문자는 Pi 계정이 없어도 앱을 **볼 수 있어야** 합니다(첫 화면에서 곧바로 `Pi.authenticate` 를 호출하면 PiNet 사용 불가).
- 이 앱은 첫 화면에 **「Pi 계정으로 시작하기」** 와 **「데모로 둘러보기」** 두 버튼이 있고, `Pi.authenticate` 는 **버튼을 눌렀을 때만** 실행됩니다. 예시 추모관·계절 영상·시청 플레이어까지 로그인 없이 둘러볼 수 있어 이 조건을 만족합니다.
- Pi 로그인이 필요한 지점(내 추모관 저장, 업로드)에서만 Pi Browser 와 Pi 계정이 필요합니다. 테마와 기능은 모두 무료이며 결제 단계가 없습니다.

---

## 5. 서버 배포 · 환경 변수 (Pi SDK v2.0 · `PI_API_KEY`)

```bash
npm install
cp .env.example .env      # 값을 채우세요
npm start                 # https 로 서비스하려면 리버스 프록시(Nginx/Caddy) 뒤에 두세요
```

| 변수 | 제출(심사) 시 권장값 | 설명 |
|---|---|---|
| `PI_API_KEY` | **개발자 포털의 Server API Key** | Pi 로그인 토큰 검증(`/v2/me`)에 사용. 결제 API는 기존 호환용. 브라우저로 내려가지 않음 |
| `PI_SANDBOX` | `false` (Mainnet 앱) | `true` 면 Testnet/Test-Pi |
| `PI_DEMO_ALLOW` | `false` | 실서비스에서 데모 헤더 차단 |
| `DATA_DIR` | 영구 볼륨 경로 (예: `/var/data`) | 재배포 시 데이터 유실 방지 |
| `PRIVACY_CONTACT` | 본인 이메일 | `/privacy` 문의처 |
| `PRIVACY_CONTROLLER` | `FOREVER FAMILY` | `/privacy` 운영자 표기 |
| `MAX_UPLOAD_MB` | `100` | 파일 1개 최대 용량 |
| `PREMIUM_PRICE_PI` | `1` | 기존 결제 API 응답용 금액(앱은 결제하지 않음 — 모든 테마·기능 무료) |

- 앱 URL(HTTPS)을 Pi 개발자 포털의 **App URL** 로 등록하고, 같은 주소를 해커톤 제출 폼의 앱 URL로 넣습니다.
- Pi SDK 는 `https://sdk.minepi.com/pi-sdk.js` (v2.0), 인증은 `Pi.authenticate(['username','payments'], ...)` → 서버가 `GET https://api.minepi.com/v2/me` 로 재검증합니다.
- 결제는 쓰지 않습니다. 서버의 `/api/pi/approve`·`/api/pi/complete` 는 기존 호환용으로만 남아 있으며, 앱 화면에는 결제 버튼이 없습니다.

---

## 6. 3분 데모 영상 체크리스트

공식 요건: **3분 이내**, **공개**(YouTube 등), 링크를 제출 폼에 기입. 영상에서 아래 5가지를 모두 다뤄야 합니다.

- [ ] 앱이 무엇이고 무엇을 하는지
- [ ] 기능과 화면 둘러보기
- [ ] 누구를 위한 앱인지
- [ ] 어떤 문제·필요를 해결하는지
- [ ] **Pi 가 경험의 일부인 방식** (Pi 로그인, Pi 결제가 화면에 보이게)

> 참고: 이 앱은 2026-12-17부터 6개 테마와 모든 기능을 **무료로 개방**해 결제 화면을 두지 않습니다.
> Pi 통합은 **Pi 로그인과 서버 검증**으로 보여 줍니다(설정 화면 무료 이용 배지).

### 추천 스토리보드 (2:50 ~ 3:00)

| 시간 | 화면 | 내레이션(요지) |
|---|---|---|
| 0:00–0:15 | 앱 첫 화면(브랜드: FOREVER FAMILY · 추억의 정원) | "세계 어디서나, 가족의 추억을 지키는 나만의 공간입니다." |
| 0:15–0:40 | 흩어진 가족 사진 이야기(간단한 자막/보조 화면) | "가족 사진과 영상은 휴대폰과 클라우드에 흩어져 있고, 나라마다 추모 방식도 다릅니다." |
| 0:40–1:10 | **Pi 계정으로 시작하기** → 홈 → 새 추모관(사람/반려동물, 테마 6종, 공개 범위) | Pi 로그인 한 번이면 계정이 생기고, 추모관은 만든 사람만 봅니다(기본값 '나만 보기'). |
| 1:10–1:40 | 사진·동영상 업로드 → **사진** 탭 → 오늘의 추억 | 올린 사진이 표지가 되고 날짜순 사진 목록이 자동으로 만들어집니다. |
| 1:40–2:15 | **동영상** 탭 → **추억 동영상 만들기** 시트에서 계절·취미 선택 → **외부 AI 사이트로 영상 만들기**(① 계절·활동 → ② 추천 프롬프트 → ③ Canva·PixVerse·Vidu 「프롬프트 복사 + 열기」·「공유」) → 내 AI 사이트 저장 → **시청 플레이어**(계절 파티클, 배경음악, AI 창작 배지) | 함께했던 취미를 계절 영상으로 다시 봅니다. 길이 1·2·5분, 음악 3종, AI 상상 장면은 항상 배지로 구분합니다. 사이트 카드 하나로 프롬프트를 복사하며 사이트가 열리고, 공유 시트로 프롬프트와 주소를 함께 보냅니다. |
| 2:15–2:35 | **AI 영상 만들기** 카드 → **프롬프트 복사 + 열기** → (만든 영상) 업로드 → 방금 만든 계절 영상에 함께 담김 | 외부 AI 사이트에서 만든 영상도 한 번에 담깁니다. 팝업이 막히면 프롬프트는 복사된 채로 브라우저에서 열라는 안내가 나옵니다. |
| 2:35–2:50 | **앱 하단 「개인정보처리방침」** → 모달(언어 전환) | 가족의 기록은 가족만 봅니다. 방침은 앱 안에서 5개 언어로 바로 볼 수 있습니다. |
| 2:50–3:00 | **설정 → 무료 이용 배지**(모든 테마·기능 무료) → Pi Browser의 PiNet 주소 표시 | 6개 테마와 모든 기능이 무료라 결제 없이 바로 쓸 수 있습니다. Pi 로그인과 데이터 검증은 서버에서 이뤄집니다. Pi Browser 밖에서는 PiNet 주소로도 열립니다. |

**촬영 팁**
- Pi Browser 에서 실제 화면으로 촬영하세요(Testnet 이면 상단 검정·노랑 줄무늬가 함께 보입니다).
- 업로드할 사진은 저작권 문제가 없는 가족 사진을 쓰고, 방명록·추모사에 실제 개인정보(전화번호 등)가 보이지 않게 하세요.
- 세로 화면이 앱의 기본 형태입니다. 자막을 넣으면 소리 없이 봐도 이해됩니다.

---

## 7. 로고 · 미리보기 이미지

| 항목 | 규격·출처 |
|---|---|
| 로고 | [Pi 트레이드마크 가이드](https://minepi.com/pi-trademark-guidelines/) 준수. 후보: `downloads/forever-family-icon-1024.png` (1024×1024) |
| 앱 미리보기 이미지 | 앱 실제 화면 캡처(홈 · 추모관 · 계절 영상 · 시청 플레이어). Pi App Studio 앱 화면 규격을 참고하면 750×1500px 세로 이미지가 무난합니다 |
| 참고(개념 이미지) | `downloads/forever-family-concept-1-korean.png` 등은 **디자인 개념 이미지**입니다. 제출용 '앱 화면 미리보기'로 쓰지 마세요 |

---

## 8. 제출 직전 최종 점검

```bash
cd pi-family-memorial
npm install
npm test                # 문법 검사 + 서버 API 77개 + 화면(jsdom) 240개 = 317개 항목
npm run build:single    # pi-app-studio-single.html 최신화 (public/ 수정 후 필수)
curl -s http://localhost:3000/privacy | head -5     # 방침 페이지 확인
```

- [ ] `public/` 를 고쳤다면 `npm run build:single` 로 단일 번들을 다시 만들었는가
- [ ] `.env` 에 `PI_API_KEY`·`PRIVACY_CONTACT` 를 넣었는가 (키는 저장소에 커밋하지 않기)
- [ ] `/privacy` 가 배포 도메인에서 열리는가 (`?lang=ko`, `?lang=en` 둘 다)
- [ ] Pi Browser 에서 Pi 로그인 → 추모관 생성 → 사진 업로드 → 계절 영상 시청이 되는가
- [ ] 설정 화면에 무료 이용 배지가 5개 언어로 보이고, 테마 6종에 잠금(🔒)·결제 버튼이 없는가
- [ ] PiNet 주소가 발급되어 Pi Browser 밖에서 열리는가
- [ ] 데모 영상이 3분 이내·공개 상태인가
- [ ] 팀원 전원이 Hackathon 탭에 등록했는가

---

## 9. 이 환경에서 확인하지 못한 것 (정직하게 남깁니다)

| 항목 | 상태 |
|---|---|
| Pi Browser 안에서의 실제 로그인(Test-Pi/Mainnet) | **미확인** — Pi Browser·실계정이 필요한 단계 (앱은 결제를 쓰지 않음) |
| PiNet 서브도메인 발급, Ecosystem Directory 등록 | **미확인** — Developer Portal 계정 작업 |
| 외부 서버 배포·HTTPS | **미확인** — 이 저장소에는 배포 설정이 없습니다 |
| 로고의 Pi 트레이드마크 적합성 | **미확인** — 가이드 대조는 사람이 판단해야 합니다 |
| 미리보기 이미지 | **없음** — 배포 후 캡처 필요 |
| 외부 AI 영상 사이트(Canva·PixVerse·Vidu·내가 저장한 사이트)의 가입·요금·영상 생성 | **미확인** — 앱은 링크·프롬프트 복사·공유만 제공하고, 사진을 그 사이트로 보내지 않습니다 |
| WebM 저장(MediaRecorder) | 브라우저 지원 시에만 버튼 표시. 헤드리스 테스트에서는 실제 녹화 **미확인** |

---

## 10. 참고 링크 (2026-12-16 확인)

- Pi Next 공식 페이지(요건·일정·상금): https://minepi.com/pi-next/
- 해커톤 등록: https://developers.minepi.com/hackathon/register
- Pi 개발자 콘솔/문서: https://developers.minepi.com/docs/
- Mainnet 등록 요건: https://developers.minepi.com/docs/build-first-app/MainnetListing
- Pi 인증 문서: https://developers.minepi.com/docs/authenticate-user/Authentication
- PiNet 안내: https://pi-apps.github.io/community-developer-guide/docs/importantTopics/piNet/
- Pi 트레이드마크 가이드: https://minepi.com/pi-trademark-guidelines/
- Pi SDK 문서: https://pi-apps.github.io/pi-sdk-docs/
- Pi 데모 앱(참고 구현): https://github.com/pi-apps/demo
