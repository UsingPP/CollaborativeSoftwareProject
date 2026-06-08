# CollaborativeSoftwareProject (TeamTeam Frontend)

26-1 클라우드 컴퓨팅 수업 프로젝트의 프론트엔드(React SPA)입니다.
백엔드 레포: `TeamTeam_backend` (FastAPI).

## 기술스택

- **Build**: Vite
- **UI**: React + TypeScript, MUI, Radix UI, Tailwind
- **State**: Redux Toolkit (`src/app/store`)
- **HTTP**: axios (`src/app/store/api.ts`) — 401 시 `/api/auth/refresh` 자동 재시도
- **Deploy**: S3 정적 호스팅 (`teamteam-frontend-bucket`)

## 핵심 URL

| 환경 | URL |
|------|-----|
| 프론트 (S3) | `http://teamteam-frontend-bucket.s3-website-us-east-1.amazonaws.com` |
| 백엔드 (ALB) | `http://team-alb-1271871703.us-east-1.elb.amazonaws.com` |

## 로컬 실행

```bash
npm install
npm run dev        # http://localhost:5173
```

## 빌드 & 배포 (S3)

```bash
npm run build      # → dist/
aws s3 sync dist/ s3://teamteam-frontend-bucket --delete
```

> AWS Academy 임시 자격증명(`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`)이 필요합니다.

## 환경변수 (.env)

| 변수명 | 값 | 사용 파일 |
|--------|-----|----------|
| `VITE_SERVER_URL` | ALB DNS | `api.ts`, `MainPage.tsx`, `Chat.tsx` |
| `VITE_API_BASE_URL` | ALB DNS | `Tasks.tsx`, `Schedule.tsx` |
| `VITE_SUPABASE_URL` | Supabase 프로젝트 URL | (현재 직접 미사용) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key | (현재 직접 미사용) |

> Vite는 빌드 시점에 env 값을 번들에 하드코딩합니다. **.env 수정 후 반드시 `npm run build` 재실행** 필요.

## status 값 규약 (백엔드와 일치 필수)

| 도메인 | 허용 값 |
|--------|---------|
| Task status | `To do` / `In progress` / `Done` |
| Team status | `진행중` / `종료` |

## 주요 기능/페이지

| 페이지 | 설명 |
|--------|------|
| 일정 (`Schedule.tsx`) | 회의 일정 생성/조회(`/meetings` API 영속) + AI 스케줄 추천 |
| 자료실 (`FileStorage.tsx`) | 파일 직접 업로드(Storage) / 링크 등록 |
| 채팅 (`Chat.tsx`) | 실시간 채팅(WS) + AI 프롬프트 생성 |
| 대시보드/공지/업무/평가 | 팀 대시보드, 공지(팀장만 작성), 업무 칸반, 상호평가 |

- **테마**: `ThemeContext` — 5색 테마, localStorage 저장(새로고침 유지), 전 페이지 적용
- **라우팅**: `routes.tsx` lazy 코드 스플리팅 (초기 번들 축소)

## 알려진 버그 — ✅ 전부 해결 (2026-06-08)

2026-06-05 기준의 로그인 CORS/422/비밀번호 노출, 대시보드 인증 가드, 빈 팀 더미 데이터,
디버그 로그, 팀원 '알 수 없음', 사이드바 이름 등은 **모두 수정·배포 완료**.

자세한 연동 현황은 [docs/backend_frontend_gap_analysis.md](docs/backend_frontend_gap_analysis.md) (v6) 참고.
