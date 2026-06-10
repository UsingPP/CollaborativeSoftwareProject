import { useEffect, useState } from "react";
import { Outlet, Link, useLocation, useNavigate, useParams } from "react-router";
import { Home, Bell, Calendar, ListTodo, FolderOpen, MessageCircle, Star, ChevronDown, Check, Palette } from "lucide-react";
import { useTheme, themes } from "../contexts/ThemeContext";
import { RootState } from "../store";
import { Team } from "../types/tpyes";
import { useSelector } from "react-redux";
import { fetchMyteams } from "../pages/MainPage";
import api from "../store/api";
import { prefetch } from "../store/dataCache";
import {
  cacheKeys, fetchNotices, fetchTasks, fetchMeetings, fetchMemberNames,
  fetchReferences, fetchChatRooms, fetchEvalStatus, fetchMyEvals,
} from "../store/resources";

const THEME_COLORS: Record<string, string> = {
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  dark: "bg-slate-600",
};

export function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { teamId } = useParams();

  const { theme, setThemeName } = useTheme();

  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);

  const [myTeams, setMyteams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userName, setUserName] = useState("");

  const [showTeamDropdown, setShowTeamDropdown] = useState(false);


  const menuItems = [
    { path: `/team/${teamId}`, icon: Home, label: "홈" },
    { path: `/team/${teamId}/announcements`, icon: Bell, label: "공지사항" },
    { path: `/team/${teamId}/tasks`, icon: ListTodo, label: "업무 관리" },
    { path: `/team/${teamId}/schedule`, icon: Calendar, label: "일정" },
    { path: `/team/${teamId}/files`, icon: FolderOpen, label: "자료실" },
    { path: `/team/${teamId}/chat`, icon: MessageCircle, label: "채팅" },
    { path: `/team/${teamId}/evaluation`, icon: Star, label: "상호 평가" },
  ];

  // 비로그인 상태로 대시보드에 직접 접근하면 메인으로 돌려보낸다.
  useEffect(() => {
    if (!isLoggedIn) {
      navigate("/");
    }
  }, [isLoggedIn, navigate]);

  // 프리페치: 팀 진입 시 사이드바 다른 탭 데이터를 백그라운드로 미리 캐시에 채운다.
  // (사용자가 현재 화면을 보는 동안 선로딩 → 탭 클릭 시 즉시 표시. 이미 캐시 있으면 건너뜀)
  useEffect(() => {
    if (!teamId || !isLoggedIn) return;
    const id = teamId;
    // 약간 지연시켜 현재 페이지의 본 요청과 네트워크 경합을 줄인다.
    const t = setTimeout(() => {
      prefetch(cacheKeys.notices(id), () => fetchNotices(id));
      prefetch(cacheKeys.tasks(id), () => fetchTasks(id));
      prefetch(cacheKeys.meetings(id), () => fetchMeetings(id));
      prefetch(cacheKeys.memberNames(id), () => fetchMemberNames(id));
      prefetch(cacheKeys.references(id), () => fetchReferences(id));
      prefetch(cacheKeys.chatRooms(id), () => fetchChatRooms(id));
      prefetch(cacheKeys.evalStatus(id), () => fetchEvalStatus(id));
      prefetch(cacheKeys.myEvals(id), () => fetchMyEvals(id));
    }, 400);
    return () => clearTimeout(t);
  }, [teamId, isLoggedIn]);

  // 사이드바 프로필에 표시할 내 이름을 서버에서 가져온다.
  useEffect(() => {
    let cancelled = false;
    const loadUser = async () => {
      try {
        const res = await api.get("/api/users/me");
        if (!cancelled) setUserName(res.data?.name ?? "");
      } catch {
        if (!cancelled) setUserName("");
      }
    };
    loadUser();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadTeams = async () => {
      setIsLoading(true);
      try {
        const teams = await fetchMyteams();
        if (cancelled) return;
        setMyteams(teams);
        const currentTeam = teams.find(team => String(team.id) === String(teamId)) ?? null;
        setSelectedTeam(currentTeam);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    loadTeams();
    return () => { cancelled = true; };
  }, [teamId]);


  if (isLoading) {
    return <div className="p-8 text-center text-slate-500">데이터를 불러오는 중입니다...</div>;
  }

  // 참여 중인 팀이 없을 때: 더미 데이터로 채우지 않고 안내 UI를 보여준다.
  if (myTeams.length === 0) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 text-center px-6">
        <div className="text-5xl mb-4">🐻</div>
        <h2 className="text-xl font-semibold text-slate-800 mb-2">참여 중인 팀이 없습니다</h2>
        <p className="text-sm text-slate-500 mb-6">메인 페이지에서 팀을 만들거나 초대 코드로 참여해보세요.</p>
        <Link to="/" className="px-5 py-2.5 bg-blue-600 text-white rounded-full text-sm font-medium hover:bg-blue-700 transition-colors">
          메인으로 이동
        </Link>
      </div>
    );
  }

  // URL의 teamId가 내 팀 목록에 없을 때(존재하지 않거나 권한 없음).
  if (!selectedTeam) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 text-center px-6">
        <div className="text-5xl mb-4">🐻</div>
        <h2 className="text-xl font-semibold text-slate-800 mb-2">팀을 찾을 수 없습니다</h2>
        <p className="text-sm text-slate-500 mb-6">존재하지 않거나 접근 권한이 없는 팀입니다.</p>
        <Link to="/" className="px-5 py-2.5 bg-blue-600 text-white rounded-full text-sm font-medium hover:bg-blue-700 transition-colors">
          메인으로 이동
        </Link>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-50 flex overflow-hidden">
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col shadow-sm shrink-0">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-slate-100">
          <Link to="/" className="flex items-center gap-2.5">
            <div className={`w-8 h-8 ${theme.gradientBg} rounded-xl flex items-center justify-center text-white text-sm shadow-sm`}>
              🐻
            </div>
            <span className={`text-lg font-bold bg-gradient-to-r ${theme.logoText} bg-clip-text text-transparent`}>
              TeamTeam
            </span>
          </Link>
        </div>

        {/* Team Switcher */}
        <div className="px-5 py-3 border-b border-slate-100 relative">
          <p className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-1">현재 팀</p>
          <button
            type="button"
            onClick={() => setShowTeamDropdown(!showTeamDropdown)}
            className="w-full flex items-center justify-between gap-1 text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors"
          >
            <span className="truncate">{selectedTeam.subject_name}</span>
            <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform ${showTeamDropdown ? "rotate-180" : ""}`} />
          </button>
          {showTeamDropdown && (
            <div className="absolute left-3 right-3 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1">
              {
                myTeams.map(team => (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => { setSelectedTeam(team); setShowTeamDropdown(false); navigate(`/team/${team.id}`) }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${selectedTeam.id === team.id
                        ? `${theme.bgLight} ${theme.textDark} font-medium`
                        : "text-slate-600 hover:bg-slate-50"
                      }`}
                  >
                    {selectedTeam.id === team.id
                      ? <Check className={`w-3.5 h-3.5 shrink-0 ${theme.textAccent}`} />
                      : <span className="w-3.5 shrink-0" />
                    }
                    <span>{team.subject_name}</span>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto">
          <ul className="space-y-0.5">
            {menuItems.map(item => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm ${isActive ? theme.navActive : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? theme.navActiveIcon : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Theme Picker */}
        <div className="px-5 py-3 border-t border-slate-100">
          <div className="flex items-center gap-2 mb-2">
            <Palette className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">테마</span>
          </div>
          <div className="flex gap-2">
            {Object.entries(THEME_COLORS).map(([name, colorClass]) => (
              <button
                key={name}
                type="button"
                onClick={() => setThemeName(name)}
                title={themes[name].label}
                className={`w-5 h-5 rounded-full ${colorClass} transition-all ${theme.name === name
                    ? "ring-2 ring-offset-2 ring-slate-400 scale-110"
                    : "opacity-60 hover:opacity-100 hover:scale-110"
                  }`}
              />
            ))}
          </div>
        </div>

        {/* Profile */}
        <div className="px-3 pb-4 border-t border-slate-100 pt-3">
          <Link
            to="/profile"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors"
          >
            <div className={`w-8 h-8 ${theme.gradientBg} rounded-full flex items-center justify-center text-white text-xs shadow-sm shrink-0`}>
              🐻
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-700 truncate">{userName || "내 프로필"}</p>
              <p className="text-xs text-slate-400 truncate">내 프로필</p>
            </div>
          </Link>
        </div>
      </aside>
      

      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
