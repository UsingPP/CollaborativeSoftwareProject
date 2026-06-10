import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useSelector } from "react-redux";
import { Calendar, CheckCircle2, Pin, Users, TrendingUp, PowerOff } from "lucide-react";
import api from "../store/api";
import { RootState } from "../store";
import { useTheme } from "../contexts/ThemeContext";
import { swrLoad } from "../store/dataCache";
import { cacheKeys, fetchDashboard } from "../store/resources";
import { Skeleton } from "../components/Skeleton";

interface TeamDetail {
  id: number;
  team_name: string;
  subject_name: string;
  status: string;
  deadline: string;
  leader_id: number;
}

interface Notice {
  id: number;
  title: string;
  content: string;
  author_name: string;
  is_leader_notice: boolean;
  created_at: string;
}

interface TodayTask {
  id: number;
  task_name: string;
  assignee_name: string;
  due_date: string;
  status: string;
}

interface Member {
  user_id: number;
  user_name: string;
}

export function Dashboard() {
  const { teamId } = useParams<{ teamId: string }>();
  const { theme } = useTheme();
  const myUserId = useSelector((state: RootState) => state.auth.userId);

  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [todayTasks, setTodayTasks] = useState<TodayTask[]>([]);
  const [allTasks, setAllTasks] = useState<TodayTask[]>([]);
  const [meetings, setMeetings] = useState<{ id: number; date: string; time: string; title: string }[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [progress, setProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isEndingProject, setIsEndingProject] = useState(false);

  const todayStr = new Date().toISOString().split("T")[0];

  const isLeader = team ? String(team.leader_id) === String(myUserId) : false;

  const applySnapshot = (snap: any) => {
    setTeam(snap.team);
    setTodayTasks(snap.todayTasks);
    setMembers(snap.members);
    setProgress(snap.progress);
    setAllTasks(snap.allTasks);
    setMeetings(snap.meetings);
    setNotices(snap.notices);
  };

  // SWR: 캐시 있으면 즉시 표시 + 백그라운드 재검증
  const fetchDashboardData = () => {
    if (!teamId) return Promise.resolve(undefined);
    return swrLoad(cacheKeys.dashboard(teamId), () => fetchDashboard(teamId), applySnapshot, setIsLoading);
  };

  useEffect(() => {
    fetchDashboardData();
  }, [teamId]);

  const handleEndProject = async () => {
    if (!teamId || !confirm("팀 프로젝트를 종료 처리하시겠습니까?")) return;
    setIsEndingProject(true);
    try {
      await api.patch(`/api/teams/${teamId}/status`, { status: "종료" });
      await fetchDashboardData();
    } catch (error) {
      console.error("팀 상태 변경 실패:", error);
    } finally {
      setIsEndingProject(false);
    }
  };

  const pinnedNotices = notices.filter(n => n.is_leader_notice);
  const regularNotices = notices.filter(n => !n.is_leader_notice);
  const sortedNotices = [...pinnedNotices, ...regularNotices];

  // 오늘 일정 = 오늘 날짜의 회의 + 오늘 마감 업무 (API의 today_tasks 보강)
  const todayMeetings = meetings.filter(m => m.date === todayStr);
  const tasksDueToday = (allTasks.length > 0
    ? allTasks.filter(t => (t.due_date ?? "").split("T")[0] === todayStr)
    : todayTasks);

  // 업무 현황 = 전체 업무 상태별 집계 + 미완료 업무 목록
  const statusCount = {
    todo: allTasks.filter(t => t.status === "To do").length,
    inProgress: allTasks.filter(t => t.status === "In progress").length,
    done: allTasks.filter(t => t.status === "Done").length,
  };
  const activeTasks = [...allTasks]
    .filter(t => t.status !== "Done")
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
    .slice(0, 4);

  if (isLoading) {
    return (
      <div className="p-8">
        <Skeleton className="h-9 w-64 mb-3" />
        <Skeleton className="h-4 w-48 mb-8" />
        <Skeleton className="h-20 w-full rounded-2xl mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Skeleton className="h-48 w-full rounded-3xl" />
          <Skeleton className="h-48 w-full rounded-3xl" />
          <Skeleton className="h-48 w-full rounded-3xl" />
        </div>
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">🐻</span>
            <h1 className="text-3xl font-bold text-gray-900">
              {team?.team_name ?? team?.subject_name ?? "팀 대시보드"}
            </h1>
            {team?.status === "종료" && (
              <span className="text-xs px-2 py-1 bg-gray-100 text-gray-500 rounded-full font-medium">종료됨</span>
            )}
          </div>
          <p className="text-slate-500 text-sm">{team?.subject_name} · 마감일: {team?.deadline ?? "-"}</p>
        </div>
        {isLeader && team?.status !== "종료" && (
          <button
            onClick={handleEndProject}
            disabled={isEndingProject}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-xl hover:bg-red-100 transition-colors text-sm font-medium disabled:opacity-50"
          >
            <PowerOff className="w-4 h-4" />
            {isEndingProject ? "처리 중..." : "프로젝트 종료"}
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm mb-8">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <TrendingUp className={`w-4 h-4 ${theme.textAccent}`} />
            <span className="text-sm font-semibold text-gray-700">전체 진행률</span>
          </div>
          <span className={`text-sm font-bold ${theme.textDark}`}>{progress}%</span>
        </div>
        <div className={`w-full ${theme.bgMedium} rounded-full h-3`}>
          <div
            className={`${theme.gradientBg} h-3 rounded-full transition-all duration-500`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Today's Tasks */}
        <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className={`w-5 h-5 ${theme.textAccent}`} />
            <h2 className="text-lg font-semibold text-gray-900">오늘 일정</h2>
            <span className="text-xs text-gray-400 ml-auto">{todayStr}</span>
          </div>
          <div className="space-y-3">
            {todayMeetings.length === 0 && tasksDueToday.length === 0 ? (
              <p className="text-sm text-gray-400">오늘 예정된 일정이 없습니다.</p>
            ) : (
              <>
                {todayMeetings.map(m => (
                  <div key={`m-${m.id}`} className="pb-3 border-b border-slate-100 last:border-0 flex items-start gap-2">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${theme.bgMedium} ${theme.textDark} font-medium shrink-0 mt-0.5`}>회의</span>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{m.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{m.time}</p>
                    </div>
                  </div>
                ))}
                {tasksDueToday.map(task => (
                  <div key={`t-${task.id}`} className="pb-3 border-b border-slate-100 last:border-0 flex items-start gap-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-medium shrink-0 mt-0.5">마감</span>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{task.task_name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{task.assignee_name}</p>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Progress Details */}
        <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className={`w-5 h-5 ${theme.textAccent}`} />
            <h2 className="text-lg font-semibold text-gray-900">업무 현황</h2>
          </div>
          {allTasks.length === 0 ? (
            <p className="text-sm text-gray-400">업무 데이터가 없습니다.</p>
          ) : (
            <>
              {/* 상태별 집계 */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="text-center rounded-xl bg-gray-50 py-2">
                  <p className="text-lg font-bold text-gray-600">{statusCount.todo}</p>
                  <p className="text-[11px] text-gray-500">진행 전</p>
                </div>
                <div className="text-center rounded-xl bg-amber-50 py-2">
                  <p className="text-lg font-bold text-amber-600">{statusCount.inProgress}</p>
                  <p className="text-[11px] text-amber-600">진행 중</p>
                </div>
                <div className="text-center rounded-xl bg-green-50 py-2">
                  <p className="text-lg font-bold text-green-600">{statusCount.done}</p>
                  <p className="text-[11px] text-green-600">완료</p>
                </div>
              </div>
              {/* 미완료 업무 목록 */}
              <div className="space-y-2">
                {activeTasks.length === 0 ? (
                  <p className="text-sm text-green-600 font-medium">🎉 모든 업무를 완료했어요!</p>
                ) : (
                  activeTasks.map(task => (
                    <div key={task.id} className="flex justify-between items-center">
                      <p className="font-medium text-gray-800 text-sm truncate flex-1 mr-2">{task.task_name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                        task.status === "In progress" ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-600"
                      }`}>
                        {task.status === "In progress" ? "진행 중" : "진행 전"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        {/* Team Members */}
        <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
          <div className="flex items-center gap-2 mb-4">
            <Users className={`w-5 h-5 ${theme.textAccent}`} />
            <h2 className="text-lg font-semibold text-gray-900">팀원 ({members.length}명)</h2>
          </div>
          <div className="space-y-2">
            {members.length === 0 ? (
              <p className="text-sm text-gray-400">팀원 정보가 없습니다.</p>
            ) : (
              members.map((member: any) => {
                const name = member.user?.name || member.user_name || member.name || "알 수 없음";
                const id = member.user_id || member.user?.id || member.id;
                const isTeamLeader = team && String(team.leader_id) === String(id);
                return (
                  <div key={id} className="flex items-center gap-3">
                    <div className={`w-8 h-8 ${theme.gradientBg} rounded-full flex items-center justify-center text-white text-sm font-semibold`}>
                      {name.charAt(0)}
                    </div>
                    <span className="text-sm text-gray-700">{name}</span>
                    {isTeamLeader && <span className={`text-xs px-1.5 py-0.5 ${theme.bgMedium} ${theme.textDark} rounded font-medium`}>팀장</span>}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Notices */}
      <div className={`${theme.bgLight} border ${theme.borderAccent} rounded-3xl p-6 shadow-md`}>
        <div className="flex items-center gap-2 mb-4">
          <Pin className={`w-5 h-5 ${theme.textAccent}`} />
          <h3 className="font-semibold text-gray-900">공지사항</h3>
        </div>
        <div className="space-y-3">
          {sortedNotices.length === 0 ? (
            <p className="text-sm text-gray-500">공지사항이 없습니다.</p>
          ) : (
            sortedNotices.slice(0, 3).map(notice => (
              <div key={notice.id} className={`rounded-2xl p-4 border ${notice.is_leader_notice ? `${theme.borderAccent} ${theme.bgLight}` : "border-slate-200 bg-white"} shadow-sm`}>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900">{notice.title}</h4>
                    <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{notice.content}</p>
                  </div>
                  {notice.is_leader_notice && (
                    <span className={`text-xs font-semibold uppercase ${theme.textDark} shrink-0`}>리더 공지</span>
                  )}
                </div>
                <div className="flex justify-between items-center text-xs text-gray-400 mt-2">
                  <span>{notice.author_name}</span>
                  <span>{new Date(notice.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
