import { createBrowserRouter } from "react-router";

// 라우트별 코드 스플리팅(lazy) — 초기 번들을 줄여 첫 로딩 속도를 개선한다.
export const router = createBrowserRouter([
  {
    path: "/",
    lazy: async () => ({ Component: (await import("./pages/MainPage")).MainPage }),
  },
  {
    path: "/team/:teamId",
    lazy: async () => ({ Component: (await import("./components/DashboardLayout")).DashboardLayout }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import("./pages/Dashboard")).Dashboard }) },
      { path: "announcements", lazy: async () => ({ Component: (await import("./pages/Announcements")).Announcements }) },
      { path: "schedule", lazy: async () => ({ Component: (await import("./pages/Schedule")).Schedule }) },
      { path: "tasks", lazy: async () => ({ Component: (await import("./pages/Tasks")).Tasks }) },
      { path: "files", lazy: async () => ({ Component: (await import("./pages/FileStorage")).FileStorage }) },
      { path: "chat", lazy: async () => ({ Component: (await import("./pages/Chat")).Chat }) },
      { path: "evaluation", lazy: async () => ({ Component: (await import("./pages/Evaluation")).Evaluation }) },
    ],
  },
  {
    path: "/profile",
    lazy: async () => ({ Component: (await import("./pages/Profile")).Profile }),
  },
]);
