# CollaborativeSoftwareProject (TeamTeam Frontend)

26-1 클라우드 컴퓨팅 수업 프로젝트의 프론트엔드(React SPA)입니다.
백엔드 레포: `TeamTeam_backend` (FastAPI).

## 기술스택

- **Build**: Vite
- **UI**: React + TypeScript, MUI, Radix UI, Tailwind
- **State**: Redux Toolkit (`src/app/store`)
- **HTTP**: axios (`src/app/store/api.ts`) — 401 시 `/api/auth/refresh` 자동 재시도
- **Deploy**: S3 정적 호스팅 (+ CloudFront 예정)

## 로컬 실행

```bash
npm install
npm run dev        # http://localhost:8000
```

## 빌드 & 배포 (S3)

```bash
npm run build      # → dist/
aws s3 sync dist/ s3://teamteam-frontend-bucket --delete
```

## 환경변수

| 변수명 | 설명 |
|--------|------|
| `VITE_SERVER_URL` | 백엔드 API 베이스 URL (ALB DNS). `api.ts`의 `baseURL`로 사용 |

> 인증 토큰(access token)은 `localStorage`의 `"token"` 키에 저장되며, refresh token은
> 백엔드가 httpOnly Cookie로 발급합니다.

## status 값 규약 (백엔드와 일치 필수)

| 도메인 | 허용 값 |
|--------|---------|
| Task status | `To do` / `In progress` / `Done` |
| Team status | `진행중` / `종료` |

자세한 연동 현황은 [backend_frontend_gap_analysis.md](backend_frontend_gap_analysis.md) 참고.
