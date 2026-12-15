#!/usr/bin/env bash
# 배포 스크립트 — GitHub 저장소 생성 → 푸시 → Pages 활성화 → 라이브 확인
# 사용법: ./deploy.sh [owner/repo]   (기본값: looda0608-art/ssalmuk-calc)
# 전제: gh 가 쓰기 권한(contents:write, pages:write, repo 생성 권한)으로 로그인되어 있어야 합니다.
set -uo pipefail
REPO="${1:-looda0608-art/ssalmuk-calc}"
OWNER="${REPO%%/*}"; NAME="${REPO##*/}"
URL="https://${OWNER}.github.io/${NAME}/"

echo "▶ 대상: ${REPO}"

# 1) 저장소 (없으면 생성)
if gh repo view "$REPO" >/dev/null 2>&1; then
  echo "• 저장소가 이미 있습니다."
else
  echo "• 저장소 생성 중…"
  gh repo create "$REPO" --public \
    --description "모바일 MMORPG 통합 쌀먹 순수익 계산기 — 게임 수수료·중개 수수료·한전 누진 전기세까지 반영한 월 실수령/손익분기 계산 웹툴" \
    || { echo "✗ 저장소 생성 실패 (권한 부족). GitHub에서 빈 저장소를 먼저 만들어 주세요."; exit 1; }
fi

# 2) 푸시
echo "• 커밋 확인/푸시…"
git add -A
git -c user.name="${OWNER}" -c user.email="${OWNER}@users.noreply.github.com" \
  commit -q -m "chore: deploy" 2>/dev/null || true
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${REPO}.git"
git branch -M main
git push -u origin main || { echo "✗ 푸시 실패 (코드 쓰기 권한 필요)"; exit 1; }

# 3) Pages 활성화
echo "• Pages 활성화…"
gh api --method POST "repos/${REPO}/pages" \
  -f 'source[branch]=main' -f 'source[path]=/' >/dev/null 2>&1 \
  || gh api --method PUT "repos/${REPO}/pages" \
       -f 'source[branch]=main' -f 'source[path]=/' >/dev/null 2>&1 \
  || echo "  (API 권한 없음 — GitHub 저장소 Settings → Pages → Branch: main / (root) → Save 로 한 번 켜 주세요)"

# 4) 확인
echo "• 배포 확인 중…"
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$URL")
  if [ "$code" = "200" ]; then
    echo "✓ 라이브: $URL  (HTTP $code)"
    curl -s "$URL" | grep -q '쌀먹' && echo "  · 페이지 내용 확인: 쌀먹 계산기 마크업 있음"
    exit 0
  fi
  sleep 10
done
echo "△ 아직 응답 없음(최초 배포는 1~2분). 나중에 다시 확인: $URL"
