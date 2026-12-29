# 포켓몬 카드 시세 도감 — 공개 웹앱

포켓몬 카드의 **글로벌 시세(TCGplayer USD · Cardmarket EUR)** 를 원화로 환산해 **한글판 참고 시세**와 함께 보여 주는 **정적 웹앱**입니다.
서버가 필요 없어 GitHub Pages 같은 무료 정적 호스팅에 폴더째 올리면 그대로 동작합니다.
(피클 미니앱 「포켓몬 카드 시세 도감」의 데이터·디자인을 계승해 독립 웹앱으로 다시 만든 버전입니다.)

## 바로 쓰기 (로컬 확인)

```bash
cd work/pokemon-card-webapp
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/ 열기
```

`index.html` 을 파일로 직접 열지 말고 반드시 **http(s) 로** 열어 주세요(`fetch('data/...')` 가 파일 프로토콜에서는 막힙니다).

## GitHub Pages 배포 (약 1분)

1. GitHub에서 새 저장소를 만듭니다. 이름 예: **`pokemon-card-price`** · 공개(Public) · README/라이선스 추가 없이 생성.
2. 이 폴더(`work/pokemon-card-webapp/`) **안의 내용 전체**를 저장소 루트에 올립니다.
   - git 을 쓰는 경우: `git remote add origin https://github.com/<계정>/pokemon-card-price.git && git push -u origin main`
   - 웹에서 올리는 경우: 저장소 페이지 → **Add file → Upload files** → `index.html`, `app.js`, `styles.css`, `README.md`, `update_data.py`, `data/`, `assets/`, `.nojekyll`, `.github/` 를 드래그해서 Commit.
3. 저장소 **Settings → Pages** → Build and deployment 에서
   **Source: Deploy from a branch**, **Branch: `main` / `/ (root)`** → **Save**.
4. 1~2분 뒤 공개 주소가 열립니다:
   `https://<계정>.github.io/pokemon-card-price/`

모든 경로가 상대 경로(`data/...`, `assets/...`)라서 저장소 이름이 달라도 그대로 동작합니다.

## 화면과 기능

| 탭 | 내용 |
|---|---|
| **인기 TOP** | 대표 카드 136장을 인기순/시세 높은순·낮은순/한글판 가격순/이름순으로 정렬. 카드 타일에 USD(또는 EUR) 시세와 원화 환산, 한글판 참고가를 함께 표시. 하단에 래피드 엑셀 키트 배너와 쿠팡 파트너스 추천 용품 4종. |
| **세트 도감** | 221개 세트 · 21개 시리즈. 시리즈 필터(메가/스칼렛&바이올렛/소드&실드/…) · 세트명 검색 · 최신순/오래된순/이름순. **카드 구성** 표시가 있는 주요 11개 세트는 전체 카드 목록·수집률·레어도 분포·번호순/등급 높은순/낮은순·미보유/보유 필터를 제공. |
| **시세 랭킹** | 글로벌 시세 원화 환산 상위 카드(순위 배지). |
| **한글판 시세** | 한글판 참고 시세 71장을 원화 높은 순으로. 확인일·출처·대안 시세·글로벌 대비 괴리율 표시. |
| **카드 검색** | 이름(한글→영문 변환 포함)·카드 번호(`199`, `199/165`)·카드 id(`sv03-223`) 검색. 포켓몬/트레이너/에너지 · 속성 · 레어도 · 세트 필터와 정렬. 검색 범위는 주요 11개 세트 + 대표 카드, 총 2,082장. |
| **관심 / 보유** | 카드의 관심(♥)·보유(✓) 버튼. 보유는 수량 조절과 추정 가치 합계, 세트별 수집률에 반영. `localStorage` 에 카드별 키(`fav:<id>`, `own:<id>`)로 저장돼 이 브라우저에만 남습니다. |

- **카드 상세 시트**: 글로벌 시세(TCGplayer 시장가·최저·중간·최고, Cardmarket 추세가·1/7/30일 평균), 한글판 참고 시세(가격·종류·출처·확인일·관측일·대안 시세·괴리율), 관심·보유 버튼, 래피드 키트 링크, 쿠팡 파트너스 보관용품 4종.
- **한글판 참고가 폴백**: 대표 카드 목록(시드) 밖이지만 한글판 참고가가 보강된 카드(`me04-119` 치라치노 ex, `me06-140` 피아나의 신뢰, `sv10-233` 로켓단의 니드킹 ex)도 카드 데이터에 포함하고, 화면에서는 `id` 기준 `kr` 색인을 먼저 찾아 상세·타일 어디서든 빠짐없이 표시합니다.
- **사진 찾기 제외**: 정적 호스팅에는 Python/OpenCV 비교 백엔드가 없으므로 「사진 찾기」 탭은 넣지 않았고, 카드 **번호·이름 검색**으로 대신합니다.
- **하단 면책·출처**: 비공식 팬 제작 시세 참고 페이지, TCGdex·TCGplayer·Cardmarket·open.er-api.com·스냅홀로·포케폴리오·TCG뉴스 출처 표기, 최종 업데이트 시각·카드 수 표시.

## 폴더 구조

```
pokemon-card-webapp/
├─ index.html                 # 화면 골격
├─ styles.css                 # 모바일 퍼스트 + 다크 모드 스타일
├─ app.js                     # 데이터 로딩·탭·검색·세트 도감·상세 시트·localStorage·링크
├─ update_data.py             # 매일 시세 갱신 스크립트 (TCGdex + 환율)
├─ .nojekyll                  # GitHub Pages Jekyll 처리 생략
├─ .github/workflows/update-prices.yml   # 매일 09:00 KST 자동 갱신 (GitHub Actions)
├─ assets/
│  ├─ cp-box.jpg cp-toploader.jpg cp-sleeve.jpg cp-binder.jpg   # 쿠팡 파트너스 상품 썸네일
│  ├─ kit-thumb.jpg           # 래피드 5호 엑셀 키트 썸네일
│  └─ favicon.svg
└─ data/
   ├─ cards.json              # 대표 카드 136장 + 시세·한글판 참고 시세 71장 + 환율·updated_at
   ├─ sets.json               # 세트 221개 · 시리즈 21개 · 카드 구성 보유 세트 목록(11개)
   ├─ set_cards/<setId>.json  # 주요 11개 세트 카드 구성(번호순·레어도 분포) — 2,029장
   └─ search_index.json       # 검색용 경량 카드 색인 2,082장 + 한글→영문 키워드 105개
```

## 데이터

기준 스냅샷: **2026-12-22 09:11 KST** (피클 미니앱 정기 갱신 직후 값)

| 파일 | 내용 |
|---|---|
| `data/cards.json` | `updated_at`(KST ISO), `rates`(USD/KRW·EUR/KRW·기준일·출처), `total` 136, `korean_count` 71, `cards[]` |
| `cards[]` | `id · name · ko · setId · setName · setKo · num · rarity · rarityKo · rarityCode · rarityRank · cat · types · typeKo · hp · ill · img · usd{market,low,mid,high,variant,updated} · eur{trend,avg,low,avg1,avg7,avg30,updated} · kr{price,kind,source,url,checked,observed,ko,num,set,note,alts[]}` |
| 대표 카드 | 인기 카드 133장 + 한글판 참고가 보강 카드 3장(`me04-119`, `me06-140`, `sv10-233`) = **136장** |
| 한글판 참고가 | **71장** (기존 67장 + 2026-12-22 보강 4장: 보유 카드 `me04-119`·`me06-140`·`sv10-213`·`sv10-233`, `sv03-223` 값은 TCG뉴스 ₩114,000(2026-12-22)으로 교체) |
| `data/sets.json` | 세트 221개 / 시리즈 21개, `has_detail`(카드 구성이 담긴 11개 세트: `30th-c, 30th, base1, me06, sv03.5, sv03, sv04.5, sv08.5, sv08, sv10, swsh7`) |
| `data/set_cards/<id>.json` | 세트 정보 + 카드 목록(번호순) + `rarity_counts`(레어도 분포) — 11개 파일 총 2,029장 |
| `data/search_index.json` | 검색용 2,082장(주요 세트 11개 2,029장 + 세트 밖 대표 카드 53장) + `keywords`(한글→영문 105개) |

- **환율**: `open.er-api.com` (2026-12-22 기준 US$1 = ₩1,333.0764 · €1 = ₩1,426.3115).
- **카드 이미지**: `assets.tcgdex.net` 의 TCGdex 카드 CDN 주소를 그대로 씁니다(`<img base>/low.webp` → 실패 시 `low.png` → `high.webp` → `high.png` 순으로 자동 폴백, 모두 실패하면 카드 이름 플레이스홀더). 세트 로고도 `.webp` → `.png` 폴백.
- **미감정 참고값 주의**: 한글판 참고가는 스냅홀로·포케폴리오·TCG뉴스·포카트레이드 등 공개 자료에서 확인한 **미감정 대표/실거래 참고값**이며 실제 거래가와 다를 수 있습니다. 한글판 세트 구성·번호는 같은 그림의 영문판과 다를 수 있습니다.

## 데이터 갱신 (매일)

```bash
python3 update_data.py            # TCGdex 136장 + 환율 갱신 → data/cards.json 저장
python3 update_data.py --dry-run  # 저장 없이 결과만 확인
```

- 표준 라이브러리만 사용합니다(`requests` 불필요).
- 카드별 실패는 이전 값을 유지하고, 환율·전 카드가 모두 실패하면 파일을 건드리지 않고 종료 코드 2 로 끝납니다.
- 한글판 참고가(`kr`)와 카드 목록은 수정하지 않습니다. 참고가 보강은 별도로 `cards.json` 의 해당 카드 `kr` 필드를 직접 고치거나 빌드 스크립트(`work/pokemon-card-market-src/build_webapp_data.py`)를 확장해 반영합니다.
- **자동 갱신 두 가지 방법**
  1. **GitHub Actions** — 이 폴더의 `.github/workflows/update-prices.yml` 이 매일 00:00 UTC(09:00 KST)에 `update_data.py` 를 돌려 `data/cards.json` 변경을 자동 커밋·푸시합니다. 저장소 Actions 가 켜져 있어야 하며, 처음 한 번 **Actions 탭 → Update card prices → Run workflow** 로 수동 실행해 권한(Workflow permissions: Read and write)을 확인하세요.
  2. **피클 기존 매일 09:00 스케줄 연동** — `scheduled-actions/🃏-포켓몬카드-시세-매일-업데이트` 가 미니앱 `prices.json` 을 갱신한 뒤 이 패키지의 `data/cards.json` 에 반영하고 push 하도록 안내해도 됩니다.

## 수익화 링크 (유지보수 시 주의)

- **쿠팡 파트너스**(파트너 ID `AF6274004`) 정식 단축 링크 4종 — 모두 `target="_blank" rel="noopener noreferrer sponsored"` 로 열리고, 대가성 문구를 링크 바로 아래에 표시합니다.
  - 메가브레이브 1박스(30팩) — `https://link.coupang.com/a/jE2pvIiCVU` · 52,900원
  - PITTO LIFE 35PT 탑로더+슬리브 세트(100개) — `https://link.coupang.com/a/jE2PyvwMkC` · 11,920원
  - 마스픽 슬림핏 슬리브(300매) — `https://link.coupang.com/a/jE2yqtsc7o` · 8,900원
  - 와이앤코 9포켓 양면 카드앨범(20매) — `https://link.coupang.com/a/jE2uEt1sd2` · 9,890원
  - 대가성 문구: **「이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.」** (인기 TOP 하단, 카드 상세 시트, 세트 상세 시트, 푸터에 노출)
  - 표시 가격은 2026-12-21 쿠팡 파트너스 확인 기준입니다. 가격이 바뀌면 `app.js` 의 `CP_ITEMS_HTML`·`CP_PILLS_HTML` 문구를 고치세요.
- **5호 「포켓몬 카드 시세 비교·수집 체크리스트 엑셀 키트」** — 18,000원. 인기 TOP 하단 CTA 배너(`kitBanner`)와 카드 상세 시트의 링크 블록(`kitCtaBlock`)에 병행 연결.
  - 래피드: `https://www.latpeed.com/products/zVjfd` (주 버튼)
  - 크몽: `https://kmong.com/gig/965259` (2026-12-29 승인·판매 중 · 병행 버튼 `kit-btn-alt`·`kit-cta-alt`)
- 링크·가격·문구는 `app.js` 상단 `CP_URL`, `KIT_URL`, `KMONG_KIT_URL`, `CP_DISC` 또는 아래 HTML 템플릿에 모여 있습니다.

## 검증 기록 (이 패키지 기준)

- **DOM 스텁(QuickJS) 자동 테스트** — `python3 work/pokemon-card-market-src/test_webapp_dom.py` : 101개 검사 통과(부팅·헤더·정렬·더 보기·쿠팡 4종 href/rel/target/썸네일·대가성 문구·래피드 링크·랭킹·한글판·세트 도감 221/시리즈 21·세트 상세 207장·레어도 필터/등급순 정렬·카드 상세·비시드 kr 폴백(`me04-119`·`me06-140`·`sv10-233`)·번호 검색 `199/165`·한→영 검색·필터·찜/보유 localStorage).
- **실제 Chromium 헤드리스(Playwright)** — `work/pokemon-card-market-src/verify_webapp_browser.py` : 로컬 HTTP 로 띄워 데스크톱(1280×900)·모바일(390×844) 렌더링, 콘솔/페이지 오류 0, 가로 넘침 없음, TCGdex 이미지 24/24 로드, 모바일 2열(카드)·3열(세트 카드) 그리드, 수익화 링크 도달 확인. 스크린샷은 `work/pokemon-card-market-src/preview/` 에 있습니다.
- 생성 스크립트: `work/pokemon-card-market-src/build_webapp_data.py` (피클 미니앱 시드·캐시 → `data/*.json`).

## 출처와 면책

- 카드 정보·이미지·세트 목록: [TCGdex](https://tcgdex.dev/) (공개 API·CDN)
- 글로벌 시세: TCGplayer(USD 시장가), Cardmarket(EUR 추세가·기간 평균)
- 환율: [open.er-api.com](https://open.er-api.com/)
- 한글판 참고 시세: 스냅홀로 · 포케폴리오 · TCG뉴스 · 포카트레이드 등 공개 자료(확인일·관측일 명시)
- 본 사이트는 포켓몬 카드 팬이 만든 **비공식 시세 참고 페이지**로, Nintendo · Creatures · GAME FREAK · The Pokémon Company 와 제휴하거나 후원받지 않았습니다. 카드 명칭·이미지의 권리는 각 권리자에게 있습니다.
