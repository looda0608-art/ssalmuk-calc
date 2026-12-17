# 쌀먹 계산기 (ssalmuk-calc)

모바일 MMORPG **통합 쌀먹 순수익 계산기** — 게임머니 시세에서 인게임 거래소 수수료, 중개 플랫폼 수수료, 출금 수수료, PC 전기세(한전 주택용 누진)까지 모두 차감해 **월 실수령 순수익**과 **손익분기 다이아**를 계산하는 무료 웹툴입니다.

- 배포 주소: https://loodatools.com/ssalmuk-calc/
- 순수 정적 페이지(HTML + CSS + JS, 외부 라이브러리·CDN·추적 스크립트 0개)
- 입력값은 브라우저 `localStorage`에만 저장되며 서버로 전송되지 않습니다.

## 기능

| 구분 | 내용 |
| --- | --- |
| 게임 프리셋 | 오딘: 발할라 라이징 · 오딘Q: 발키리스콜 · 리니지M · 리니지W · 리니지2M · 나이트 크로우 · 로드나인 · 직접 입력 |
| 수익 입력 | 계정당 일일 획득량, 운영 계정 수(1~10), 시세(1,000개당 / 100개당 토글), 인게임 거래소 수수료 |
| 중개 수수료 | 바로템 · 아이템베이 · 매니아(5% + 출금 1,000원/회), 직거래(0%), 월 출금 횟수 |
| 전기세 | 기기 프리셋(250W / 150W / 90W / 40W / 직접 입력), PC 대수, 일일 가동시간, 한전 누진 1~3구간, 가구 사용량 입력 시 누진 전체 계산 |
| 결과 | 월 실수령 순수익 · 일 순수익 · 가동 1시간당 · 2026 최저임금 대비 · 총매출→수수료→전기세 브레이크다운 · 전기세 본전/전체 손익분기 다이아 · 요약 복사 |

## 계산식

```
일일 획득 = 계정당 일일 획득량 × 계정 수
월 총매출 = 일일 획득 × 30 ÷ 시세 단위 × 시세(원)
게임 수수료 = 월 총매출 × 거래소 수수료%
중개 수수료 = (월 총매출 − 게임 수수료) × 중개 수수료%
출금 수수료 = 월 출금 횟수 × 회당 수수료
월 전기세  = 소비전력(W) × 가동시간 × 30 × PC 대수 ÷ 1000 (kWh)
             × (구간 단가 + 기후환경 9원 + 연료비조정 5원) × 1.137
순수익     = 총매출 − 게임 수수료 − 중개 수수료 − 출금 수수료 − 전기세
```

- 한전 주택용 전력(저압) 기타계절 요율: 기본요금 910 / 1,600 / 7,300원, 전력량요금 120.0 / 214.6 / 307.3원(1kWh당, 2025.1.1 시행 요금표·2026년 개정판 동일)
- 부가가치세 10% + 전력산업기반기금 3.7% 반영, 청구액 10원 미만 절사
- 2026년 최저임금 10,320원/시간 (고용노동부 고시 제2025-47호)

## 파일 구조

```
index.html          # 페이지 본문 + SEO 메타 + JSON-LD(WebApplication, FAQPage)
assets/style.css    # 다크 대시보드 UI (모바일 우선)
assets/app.js       # 계산 로직 + 상태 저장
robots.txt          # 크롤링 허용 + sitemap 위치
sitemap.xml         # 검색엔진 등록용 사이트맵
```

## 검색엔진 등록 (배포 후 1회)

1. **Google Search Console** — <https://search.google.com/search-console>
   - `URL 접두어` 방식으로 `https://loodatools.com/ssalmuk-calc/` 추가
   - 소유확인은 `HTML 태그` 방식이 가장 간단: 받은 `<meta name="google-site-verification" ...>` 값을 `index.html`의 주석 처리된 자리에 넣고 커밋 → 다시 확인
   - 등록 후 `Sitemaps`에 `sitemap.xml` 제출, `URL 검사` → `색인 생성 요청`
2. **네이버 서치어드바이저** — <https://searchadvisor.naver.com>
   - 사이트 등록 후 `HTML 태그` 방식으로 `<meta name="naver-site-verification" ...>` 삽입
   - `요청 > 사이트맵 제출`에 `sitemap.xml`, `웹페이지 수집` 요청
3. **다음 검색등록** — <https://register.search.daum.net> 에서 수집 요청(신규 사이트는 1~2주 소요)

## 커뮤니티 공유용 문구(복붙)

> 다계정 쌀먹할 때 전기세까지 빼면 얼마 남는지 계산하는 툴 만들어놨어요.
> 게임 고르고 시세·계정 수만 넣으면 게임 수수료 5%, 바로템 5%+출금비, 한전 누진 전기세까지 다 빼서 월 실수령이랑 손익분기 다이아 나옵니다.
> https://loodatools.com/ssalmuk-calc/

## 주의

계산 결과는 입력값에 따른 참고용 추정치입니다. 실제 전기요금은 계절(7~8월 하계 완화 구간), 복지할인, 에너지캐시백, 아파트 공용 전기 등에 따라 달라지고, 게임머니 시세와 플랫폼 수수료는 수시로 변동합니다. 대부분의 게임은 계정 양도·현금 거래·다클라이언트를 약관에서 금지하며, 이 도구는 수익 구조 파악용입니다.

---

## 라이브 링크 · 허브

**https://loodatools.com/ssalmuk-calc/** — 무가입·무료. 시세·계정 수·전기 사용량은 브라우저 안에서만 계산하고 서버로 보내지 않습니다(입력값은 `localStorage`에만 저장).

[LoodaTools](https://loodatools.com/)의 일부입니다. [한국어 허브](https://loodatools.com/) · [English hub](https://loodatools.com/en/) · [소개](https://loodatools.com/about.html) · [개인정보처리방침](https://loodatools.com/privacy.html)

## 함께 쓰는 계산기

| 계산기 | 라이브 | 함께 보면 좋은 이유 |
|---|---|---|
| 디아2R 계산기 | https://loodatools.com/d2r-calc/ | 룬·아이템 시세와 거래 수수료 차감 실수령 |
| 와우 골팟·스펙 캡 계산기 | https://loodatools.com/wow-calc/ | 골드 분배·현금 환산 |
| 와우 본섭 계산기 | https://loodatools.com/wow-retail-calc/ | 손님팟 분배·경매장 수수료 |
| 시급제·잔업 실수령액 | https://loodatools.com/life-calc/pay/ | 쌀먹 시간당 순수익을 시급·특근수당과 직접 비교 |

## 검색 키워드

**한국어:** 쌀먹 계산기, 게임머니 현금화 수익 계산, MMORPG 부업 수익, 오딘 쌀먹, 리니지M 쌀먹, 나이트크로우 쌀먹, 로드나인 쌀먹, 바로템 수수료, 아이템베이 수수료, 매니아 수수료, 한전 주택용 누진 전기세, 전기세 포함 순수익, 손익분기 다이아, 시간당 수익, 무가입 계산기

**English:** MMORPG gold farming profit calculator, game money to cash net profit, Korean electricity bill tier calculator, broker fee net payout, gold farming side income, break-even diamonds, mobile game farming calculator, free no sign-up
