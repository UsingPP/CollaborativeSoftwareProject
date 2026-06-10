import { useState, useEffect } from "react";
import { useParams } from "react-router";
import api from "../store/api";
import { useTheme } from "../contexts/ThemeContext";
import { swrLoad, invalidateCache } from "../store/dataCache";
import {
  cacheKeys, fetchMeetings as fetchMeetingsApi, fetchMembers, fetchTasks as fetchTasksApi, fetchTeam, MemberLite,
} from "../store/resources";
import {
  Plus, ChevronLeft, ChevronRight, Users, Sparkles, Check, X,
  HelpCircle, ListChecks, CalendarClock, Trash2,
} from "lucide-react";

interface Meeting { id: number; date: string; time: string; title: string; description: string; }
interface Assignment { task_name: string; due_date: string; assignee_id: number | null; assignee_name: string | null; }
type AiPhase = "idle" | "review" | "assign";

export function Schedule() {
  const { teamId } = useParams<{ teamId: string }>();
  const { theme } = useTheme();

  const [currentDate, setCurrentDate] = useState(new Date());

  const [members, setMembers] = useState<MemberLite[]>([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);
  const teamMembers = members.map(m => m.name);

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [teamInfo, setTeamInfo] = useState<any>(null);

  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [availability, setAvailability] = useState<Record<string, boolean>>({});

  const [showAllUpcoming, setShowAllUpcoming] = useState(false);

  // AI 워크플로우 상태
  const [aiPhase, setAiPhase] = useState<AiPhase>("idle");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiGoal, setAiGoal] = useState("");
  const [aiDeadline, setAiDeadline] = useState("");
  const [aiTaskInput, setAiTaskInput] = useState("");
  const [aiTaskList, setAiTaskList] = useState<string[]>([]);
  // 분석·되묻기 결과
  const [suggestedTasks, setSuggestedTasks] = useState<string[]>([]);
  const [questions, setQuestions] = useState<string[]>([]);
  const [selectedSuggested, setSelectedSuggested] = useState<Set<string>>(new Set());
  const [reviewExtra, setReviewExtra] = useState("");
  // 추천·할당 결과
  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const fetchMeetings = () => {
    if (!teamId) return Promise.resolve(undefined);
    return swrLoad(cacheKeys.meetings(teamId), () => fetchMeetingsApi(teamId), setMeetings);
  };
  const fetchTasksList = () => {
    if (!teamId) return Promise.resolve(undefined);
    return swrLoad(cacheKeys.tasks(teamId), () => fetchTasksApi(teamId), setTasks);
  };

  useEffect(() => {
    if (!teamId) return;
    swrLoad(cacheKeys.members(teamId), () => fetchMembers(teamId), setMembers, setIsMembersLoading);
    swrLoad(cacheKeys.team(teamId), () => fetchTeam(teamId), setTeamInfo);
    fetchMeetings();
    fetchTasksList();
  }, [teamId]);

  const daysOfWeek = ["일", "월", "화", "수", "목", "금", "토"];
  const monthNames = ["1월","2월","3월","4월","5월","6월","7월","8월","9월","10월","11월","12월"];

  const pad = (n: number) => String(n).padStart(2, "0");
  const getDateStrFromDay = (day: number) =>
    `${currentDate.getFullYear()}-${pad(currentDate.getMonth() + 1)}-${pad(day)}`;
  const todayStr = (() => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; })();

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const startingDayOfWeek = new Date(year, month, 1).getDay();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const days: (number | null)[] = [];
    for (let i = 0; i < startingDayOfWeek; i++) days.push(null);
    for (let i = 1; i <= lastDay; i++) days.push(i);
    return days;
  };

  const isToday = (day: number | null) => day != null && getDateStrFromDay(day) === todayStr;

  const goToPreviousMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const goToNextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const selectedDateStr = selectedDay != null ? getDateStrFromDay(selectedDay) : null;
  const availableMembers = selectedDateStr != null ? teamMembers.filter(m => availability[`${selectedDateStr}-${m}`]) : [];

  // ── 통합 일정(마일스톤): 회의 + 업무 마감 + 프로젝트 마감 ──
  type Milestone = { id?: number; date: string; label: string; type: "deadline" | "meeting" | "task"; sub?: string };
  const milestones: Milestone[] = (() => {
    const items: Milestone[] = [];
    meetings.forEach(m => items.push({ id: m.id, date: m.date, label: m.title, type: "meeting", sub: m.time }));
    tasks.forEach(t => { if (t.due_date) items.push({ id: t.id, date: String(t.due_date), label: t.task_name, type: "task", sub: t.assignee_name || undefined }); });
    if (teamInfo?.deadline) items.push({ date: String(teamInfo.deadline), label: "프로젝트 마감", type: "deadline" });
    return items;
  })();
  const upcoming = milestones
    .filter(m => m.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcomingShown = showAllUpcoming ? upcoming : upcoming.slice(0, 5);

  const dDay = (dateStr: string) => {
    const d = new Date(dateStr + "T00:00:00");
    const t = new Date(todayStr + "T00:00:00");
    const diff = Math.round((d.getTime() - t.getTime()) / 86400000);
    return diff === 0 ? "D-DAY" : diff > 0 ? `D-${diff}` : `D+${-diff}`;
  };
  const typeStyle = (type: Milestone["type"]) =>
    type === "deadline" ? { dot: "bg-red-500", chip: "bg-red-50 text-red-600", label: "마감" }
    : type === "meeting" ? { dot: theme.badgeBg, chip: `${theme.bgLight} ${theme.textDark}`, label: "회의" }
    : { dot: "bg-amber-500", chip: "bg-amber-50 text-amber-700", label: "업무" };

  // 캘린더 날짜별 일정 종류
  const dayTypes = (dateStr: string) => ({
    deadline: teamInfo?.deadline === dateStr,
    meeting: meetings.some(m => m.date === dateStr),
    task: tasks.some(t => String(t.due_date) === dateStr),
  });
  const hasAnyMilestone = (dateStr: string) => { const d = dayTypes(dateStr); return d.deadline || d.meeting || d.task; };

  // ── AI: ① 분석·되묻기 ──
  const handleAnalyze = async () => {
    if (!teamId) return;
    if (!aiGoal || !aiDeadline || aiTaskList.length === 0) {
      alert("최종 목표, 마감일, 할 일 리스트를 모두 입력해주세요.");
      return;
    }
    setIsAiLoading(true);
    try {
      const res = await api.post(`/api/teams/${teamId}/ai-schedule/analyze`, { goal: aiGoal, deadline: aiDeadline, tasks: aiTaskList });
      const sug: string[] = res.data?.suggested_tasks ?? [];
      setSuggestedTasks(sug);
      setQuestions(res.data?.questions ?? []);
      setSelectedSuggested(new Set(sug)); // 기본 전체 선택
      setReviewExtra("");
      setAiPhase("review");
    } catch {
      alert("AI 분석에 실패했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setIsAiLoading(false);
    }
  };

  // ── AI: ② 추천·할당 ──
  const handlePlan = async () => {
    if (!teamId) return;
    const finalTasks = [...aiTaskList, ...Array.from(selectedSuggested)];
    if (finalTasks.length === 0) { alert("할 일이 하나 이상 필요합니다."); return; }
    setIsAiLoading(true);
    try {
      const res = await api.post(`/api/teams/${teamId}/ai-schedule/plan`, { goal: aiGoal, deadline: aiDeadline, tasks: finalTasks });
      const fallbackMember = members[0] ?? null;
      const arr: Assignment[] = (res.data?.assignments ?? []).map((a: any) => ({
        task_name: a.task_name,
        due_date: a.due_date ?? "",
        // 미배정이 생기지 않도록: 배정이 없으면 첫 번째 팀원에게 기본 배정
        assignee_id: a.assignee_id ?? fallbackMember?.id ?? null,
        assignee_name: a.assignee_name ?? fallbackMember?.name ?? null,
      }));
      setAssignments(arr);
      setAiPhase("assign");
    } catch {
      alert("AI 일정·담당자 배정에 실패했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setIsAiLoading(false);
    }
  };

  // ── AI: ③ 확정 → 업무 관리 + 일정 반영 ──
  const handleConfirm = async () => {
    if (!teamId) return;
    setIsAiLoading(true);
    try {
      await api.post(`/api/teams/${teamId}/ai-schedule/confirm`, {
        assignments: assignments.map(a => ({
          task_name: a.task_name,
          due_date: a.due_date || null,
          assignee_id: a.assignee_id,
          assignee_name: a.assignee_name,
        })),
        // 일정(회의)과 업무가 중복 등록되지 않도록 업무로만 등록한다.
        create_meetings: false,
      });
      // 업무 관리·대시보드·일정이 새 데이터를 받도록 캐시 무효화 후 재조회
      invalidateCache(cacheKeys.tasks(teamId));
      invalidateCache(cacheKeys.dashboard(teamId));
      invalidateCache(cacheKeys.meetings(teamId));
      await Promise.all([fetchMeetings(), fetchTasksList()]);
      setAiPhase("idle");
      setAiGoal(""); setAiTaskList([]); setAssignments([]); setSelectedSuggested(new Set());
      alert("AI 추천 일정이 업무 관리에 반영되었습니다.");
    } catch {
      alert("일정 확정에 실패했습니다. (팀장만 확정할 수 있어요)");
    } finally {
      setIsAiLoading(false);
    }
  };

  // ── 업무/회의 삭제 ──
  const handleDeleteMilestone = async (m: Milestone) => {
    if (!teamId || m.id == null || m.type === "deadline") return;
    const kind = m.type === "meeting" ? "회의" : "업무";
    if (!confirm(`'${m.label}' ${kind}을(를) 삭제할까요?`)) return;
    try {
      if (m.type === "meeting") {
        await api.delete(`/api/meetings/${m.id}`);
        invalidateCache(cacheKeys.meetings(teamId));
        await fetchMeetings();
      } else {
        await api.delete(`/api/tasks/${m.id}`);
        invalidateCache(cacheKeys.tasks(teamId));
        await fetchTasksList();
      }
      invalidateCache(cacheKeys.dashboard(teamId));
    } catch {
      alert(`${kind} 삭제에 실패했습니다. 잠시 후 다시 시도해주세요.`);
    }
  };

  // 기각/닫기 — 입력값은 그대로 유지(재시도 편의)
  const handleRejectAi = () => setAiPhase("idle");

  const handleAddTask = () => {
    if (aiTaskInput.trim()) { setAiTaskList([...aiTaskList, aiTaskInput.trim()]); setAiTaskInput(""); }
  };
  const toggleSuggested = (t: string) => {
    setSelectedSuggested(prev => { const n = new Set(prev); n.has(t) ? n.delete(t) : n.add(t); return n; });
  };
  const addReviewExtra = () => {
    const v = reviewExtra.trim();
    if (v) { setAiTaskList(prev => [...prev, v]); setReviewExtra(""); }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-2xl">📅</span>
          <h1 className="text-3xl font-bold text-gray-900">일정 관리</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 달력 + AI */}
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-md p-6 border border-slate-200">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">
              {currentDate.getFullYear()}년 {monthNames[currentDate.getMonth()]}
            </h2>
            <div className="flex gap-2">
              <button onClick={goToPreviousMonth} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><ChevronLeft className="w-5 h-5" /></button>
              <button onClick={goToNextMonth} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><ChevronRight className="w-5 h-5" /></button>
            </div>
          </div>

          {/* 범례 */}
          <div className="flex flex-wrap gap-3 mb-4 text-xs text-gray-500">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" />마감</span>
            <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${theme.badgeBg}`} />회의</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />업무</span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {daysOfWeek.map(day => (
              <div key={day} className={`text-center font-semibold ${theme.textDark} py-2`}>{day}</div>
            ))}
            {getDaysInMonth(currentDate).map((day, index) => {
              const dateStr = day ? getDateStrFromDay(day) : "";
              const milestone = day ? hasAnyMilestone(dateStr) : false;
              const dt = day ? dayTypes(dateStr) : { deadline: false, meeting: false, task: false };
              const availableCount = day ? teamMembers.filter(m => availability[`${dateStr}-${m}`]).length : 0;
              return (
                <div key={index}
                  onClick={() => day != null && setSelectedDay(day)}
                  className={`aspect-square flex flex-col items-center justify-center rounded-2xl relative transition-all cursor-pointer ${
                    day
                      ? isToday(day) ? `${theme.gradientBg} text-white font-semibold shadow-md`
                        : milestone ? `${theme.bgMedium} ${theme.textDark} font-medium`
                        : `bg-white ${theme.hoverBgLight} text-gray-700 border border-gray-50`
                      : ""
                  } ${day != null && selectedDay === day ? `${theme.ringLight} ring-offset-2 ring-offset-white` : ""}`}
                >
                  <span className={isToday(day) ? "mb-0" : "mb-1"}>{day}</span>
                  {/* 일정 종류 점 */}
                  {day && !isToday(day) && milestone && (
                    <div className="absolute bottom-1.5 flex justify-center gap-0.5">
                      {dt.deadline && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                      {dt.meeting && <span className={`w-1.5 h-1.5 rounded-full ${theme.badgeBg}`} />}
                      {dt.task && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                    </div>
                  )}
                  {day && !isToday(day) && !milestone && availableCount > 0 && (
                    <div className="absolute bottom-1.5 flex justify-center gap-0.5 w-full px-1">
                      {Array.from({ length: Math.min(availableCount, 5) }).map((_, i) => (
                        <div key={i} className="w-1 h-1 bg-slate-300 rounded-full" />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6">
            <button
              disabled={selectedDay == null}
              onClick={async () => {
                if (!selectedDateStr || selectedDay == null || !teamId) return;
                const desc = availableMembers.length > 0 ? `가능자: ${availableMembers.join(", ")}` : "가능자 없음(기본 일정)";
                try {
                  await api.post(`/api/teams/${teamId}/meetings`, { date: selectedDateStr, time: "14:00", title: "회의 일정 생성", description: desc });
                  await fetchMeetings();
                  setSelectedDay(null);
                } catch { alert("회의 일정 저장에 실패했습니다. 잠시 후 다시 시도해주세요."); }
              }}
              className={`w-full px-4 py-3 ${theme.btn} text-white rounded-full transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Plus className="w-4 h-4" />회의 일정 생성
            </button>
          </div>

          {/* AI 추천 요청 폼 */}
          <div className="mt-8 pt-6 border-t border-gray-100">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-500" />
              AI 스마트 스케줄 추천 <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full font-normal">팀장 전용</span>
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">최종 목표</label>
                <input type="text" placeholder="예: 클라우드 컴퓨팅 기말 발표" value={aiGoal}
                  onChange={e => setAiGoal(e.target.value)}
                  className="w-full px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">마감일</label>
                  <input type="date" value={aiDeadline} onChange={e => setAiDeadline(e.target.value)}
                    className="w-full px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">할 일 추가</label>
                  <div className="flex gap-2">
                    <input type="text" placeholder="예: 레포트 작성" value={aiTaskInput}
                      onChange={e => setAiTaskInput(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAddTask()}
                      className="flex-1 px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    <button onClick={handleAddTask} className="px-3 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-100 transition-colors">추가</button>
                  </div>
                </div>
              </div>

              {aiTaskList.length > 0 && (
                <div className="flex flex-wrap gap-2 p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  {aiTaskList.map((todo, idx) => (
                    <span key={idx} className="text-xs bg-white px-3 py-1.5 rounded-xl border border-gray-200 text-gray-700 flex items-center gap-1.5">
                      • {todo}
                      <button onClick={() => setAiTaskList(aiTaskList.filter((_, i) => i !== idx))} className="text-gray-400 hover:text-rose-500"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
              )}

              {/* AI 버튼 + 호버 툴팁 */}
              <div className="relative group">
                <button onClick={handleAnalyze}
                  disabled={isAiLoading || !aiGoal || aiTaskList.length === 0}
                  className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full font-medium hover:from-indigo-600 hover:to-purple-700 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50">
                  <Sparkles className="w-4 h-4" />
                  {isAiLoading && aiPhase === "idle" ? "AI가 할 일을 점검하는 중..." : "AI 스케줄 추천받기"}
                </button>
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-80 bg-slate-800 text-white text-xs rounded-xl px-4 py-3 shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50 pointer-events-none leading-relaxed">
                  <p className="font-semibold text-indigo-300 mb-1 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" />어떻게 동작하나요?</p>
                  ① AI가 <span className="font-semibold text-white">빠진 할 일이 없는지 점검·되묻고</span>, ② 마감일과 <span className="font-semibold text-white">담당 팀원</span>을 배정해줘요. ③ 팀장이 확정하면 <span className="font-semibold text-white">업무 관리에 자동 반영</span>됩니다.
                  <span className="absolute top-full left-1/2 -translate-x-1/2 w-3 h-3 bg-slate-800 rotate-45 -mt-1.5" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 우측 사이드바 */}
        <div className="space-y-6">
          {/* 다가오는 일정 Top 5 */}
          <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <CalendarClock className={`w-5 h-5 ${theme.textAccent}`} />다가오는 일정
              </h2>
              {upcoming.length > 5 && (
                <button onClick={() => setShowAllUpcoming(s => !s)} className={`text-xs font-medium ${theme.textAccent} hover:underline`}>
                  {showAllUpcoming ? "접기" : "전체 보기"}
                </button>
              )}
            </div>
            {upcoming.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">예정된 일정이 없습니다.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingShown.map((m, i) => {
                  const st = typeStyle(m.type);
                  return (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-2xl border border-slate-100 hover:bg-slate-50 transition-colors">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${st.chip}`}>{st.label}</span>
                          <p className="font-medium text-gray-900 text-sm truncate">{m.label}</p>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">{m.date}{m.sub ? ` · ${m.sub}` : ""}</p>
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${m.type === "deadline" ? "text-red-500" : theme.textDark}`}>{dDay(m.date)}</span>
                      {m.type !== "deadline" && m.id != null && (
                        <button
                          onClick={() => handleDeleteMilestone(m)}
                          title={m.type === "meeting" ? "회의 삭제" : "업무 삭제"}
                          className="shrink-0 p-1 text-gray-300 hover:text-rose-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 팀원별 가능한 날짜 */}
          <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
            <h2 className="text-lg font-semibold text-gray-900 mb-2 flex items-center gap-2">
              <Users className={`w-5 h-5 ${theme.textAccent}`} />팀원별 가능한 날짜
            </h2>
            <p className="text-sm text-gray-600">캘린더에서 날짜를 선택하면 가능 여부를 체크할 수 있습니다.</p>
            <div className="mt-4">
              {isMembersLoading && members.length === 0 ? (
                <div className="text-center py-4 text-xs text-gray-400">팀원 정보를 불러오는 중...</div>
              ) : selectedDateStr ? (
                <>
                  <div className={`text-sm ${theme.textDark} font-semibold mb-3`}>선택 날짜: {selectedDateStr}</div>
                  <div className="space-y-2">
                    {teamMembers.map(member => {
                      const key = `${selectedDateStr}-${member}`;
                      return (
                        <label key={member} className={`flex items-center justify-between ${theme.bgLight} ${theme.hoverBg} px-4 py-2 rounded-2xl border ${theme.borderAccent} transition-colors cursor-pointer`}>
                          <span className="text-sm font-medium text-gray-800">{member}</span>
                          <input type="checkbox" checked={availability[key] ?? false}
                            onChange={e => setAvailability(prev => ({ ...prev, [key]: e.target.checked }))} />
                        </label>
                      );
                    })}
                  </div>
                  <div className="mt-3 text-sm text-gray-600">
                    선택된 가능자: <span className={`font-semibold ${theme.textDark}`}>{availableMembers.length}명 / {teamMembers.length}명</span>
                  </div>
                </>
              ) : (
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 text-sm text-gray-600">날짜를 클릭해 팀원 가능 여부를 선택해보세요.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ① 분석·되묻기 모달 */}
      {aiPhase === "review" && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-indigo-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <HelpCircle className="w-6 h-6 text-indigo-600" />
              <h2 className="text-xl font-bold text-gray-900">AI 점검 — 빠진 할 일이 없을까요?</h2>
            </div>
            <p className="text-sm text-gray-600 mb-4">AI가 목표 달성에 필요한 할 일을 점검했어요. 추가할 항목을 선택하거나 직접 입력한 뒤 다음 단계로 진행하세요.</p>

            {questions.length > 0 && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-100 rounded-2xl">
                <p className="text-xs font-semibold text-amber-700 mb-1.5 flex items-center gap-1"><HelpCircle className="w-3.5 h-3.5" />확인 질문</p>
                <ul className="text-xs text-amber-800 space-y-1 list-disc list-inside">
                  {questions.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              </div>
            )}

            <p className="text-xs font-semibold text-gray-500 mb-2">현재 할 일</p>
            <div className="flex flex-wrap gap-2 mb-4">
              {aiTaskList.map((t, i) => <span key={i} className="text-xs bg-gray-100 px-2.5 py-1 rounded-lg text-gray-700">{t}</span>)}
            </div>

            {suggestedTasks.length > 0 && (
              <>
                <p className="text-xs font-semibold text-gray-500 mb-2 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-indigo-500" />AI 추천 추가 할 일</p>
                <div className="space-y-2 mb-4">
                  {suggestedTasks.map(t => (
                    <label key={t} className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${selectedSuggested.has(t) ? "border-indigo-300 bg-indigo-50" : "border-gray-200 hover:bg-gray-50"}`}>
                      <input type="checkbox" checked={selectedSuggested.has(t)} onChange={() => toggleSuggested(t)} className="accent-indigo-600" />
                      <span className="text-sm text-gray-800">{t}</span>
                    </label>
                  ))}
                </div>
              </>
            )}

            <div className="flex gap-2 mb-6">
              <input type="text" placeholder="직접 할 일 추가" value={reviewExtra}
                onChange={e => setReviewExtra(e.target.value)} onKeyDown={e => e.key === "Enter" && addReviewExtra()}
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              <button onClick={addReviewExtra} className="px-3 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-100">추가</button>
            </div>

            <div className="flex gap-3">
              <button onClick={handleRejectAi} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-full font-medium hover:bg-gray-200 transition-colors">취소</button>
              <button onClick={handlePlan} disabled={isAiLoading}
                className="flex-1 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full font-medium hover:from-indigo-600 hover:to-purple-700 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50">
                <ListChecks className="w-4 h-4" />{isAiLoading ? "일정·담당자 배정 중..." : "일정·담당자 추천받기"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ② 추천·할당 확인 모달 */}
      {aiPhase === "assign" && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-indigo-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-6 h-6 text-indigo-600" />
              <h2 className="text-xl font-bold text-gray-900">AI 추천 일정 & 담당자</h2>
            </div>
            <p className="text-sm text-gray-600 mb-4">마감일과 담당자를 검토·수정한 뒤 확정하면 <span className="font-semibold">업무 관리</span>에 등록됩니다.</p>

            <div className="space-y-2 mb-6">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 px-2 text-xs font-semibold text-gray-400">
                <span>할 일</span><span>마감일</span><span>담당자</span>
              </div>
              {assignments.map((a, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_auto_auto] gap-2 items-center p-2.5 border border-indigo-100 bg-gradient-to-br from-indigo-50/40 to-purple-50/40 rounded-2xl">
                  <span className="text-sm font-medium text-gray-900 truncate" title={a.task_name}>{a.task_name}</span>
                  <input type="date" value={a.due_date}
                    onChange={e => setAssignments(prev => prev.map((x, i) => i === idx ? { ...x, due_date: e.target.value } : x))}
                    className="px-2 py-1 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-400" />
                  <select value={a.assignee_id ?? ""}
                    onChange={e => {
                      const id = e.target.value ? Number(e.target.value) : null;
                      const name = members.find(m => m.id === id)?.name ?? null;
                      setAssignments(prev => prev.map((x, i) => i === idx ? { ...x, assignee_id: id, assignee_name: name } : x));
                    }}
                    className="px-2 py-1 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-400 bg-white">
                    {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={handleRejectAi} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-full font-medium hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"><X className="w-4 h-4" />기각</button>
              <button onClick={handleConfirm} disabled={isAiLoading}
                className="flex-1 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full font-medium hover:from-indigo-600 hover:to-purple-700 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50">
                <Check className="w-4 h-4" />{isAiLoading ? "반영 중..." : "확정 — 업무 등록"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
