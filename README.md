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

## 알려진 버그 (2026-06-05)

| 우선순위 | 파일 | 버그 내용 |
|---------|------|----------|
| 🔴 Critical | `MainPage.tsx:54` | `console.log({ email, password })` — 비밀번호 콘솔 노출 |
| 🔴 Critical | `MainPage.tsx:343` | 로그인 placeholder "아이디" → 422 에러 유발. "이메일"로 변경 필요 |
| 🟡 High | `DashboardLayout.tsx` | 비로그인 상태로 `/team/:id` 직접 접근 가능 — 인증 가드 없음 |
| 🟡 High | `DashboardLayout.tsx:58-73` | `teams.length === 0` → 더미 데이터 표시. 신규 유저에게 잘못된 팀 노출 |
| 🟢 Medium | `DashboardLayout.tsx:57,69` | `console.log(teams)`, `console.log(1)` 디버그 코드 잔류 |

자세한 연동 현황은 [docs/backend_frontend_gap_analysis.md](docs/backend_frontend_gap_analysis.md) 참고.
