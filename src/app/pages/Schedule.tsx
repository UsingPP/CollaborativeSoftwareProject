import { useState, useEffect } from "react";
import { useParams } from "react-router";
import api from "../store/api";
import { useTheme } from "../contexts/ThemeContext";
import {
  Calendar,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  Users,
  Sparkles,
  Check,
  X,
} from "lucide-react";

export function Schedule() {
  const { teamId } = useParams<{ teamId: string }>();
  const { theme } = useTheme();

  const [currentDate, setCurrentDate] = useState(new Date());

  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);

  const [meetings, setMeetings] = useState<{ id: number; date: string; time: string; title: string; description: string }[]>([]);

  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [availability, setAvailability] = useState<Record<string, boolean>>({});

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [aiTasks, setAiTasks] = useState<any[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);

  const [aiGoal, setAiGoal] = useState("");
  const [aiDeadline, setAiDeadline] = useState("");
  const [aiTaskInput, setAiTaskInput] = useState("");
  const [aiTaskList, setAiTaskList] = useState<string[]>([]);

  const fetchTeamMembers = async () => {
    if (!teamId) return;
    setIsMembersLoading(true);
    try {
      const res = await api.get(`/api/teams/${teamId}`);
      const membersList = res.data?.members ?? [];
      if (Array.isArray(membersList)) {
        setTeamMembers(membersList.map((m: any) => m.user?.name || m.name || m.user_name || "알 수 없음"));
      } else {
        setTeamMembers([]);
      }
    } catch {
      setTeamMembers([]);
    } finally {
      setIsMembersLoading(false);
    }
  };

  const fetchMeetings = async () => {
    if (!teamId) return;
    try {
      const res = await api.get(`/api/teams/${teamId}/meetings`);
      setMeetings(Array.isArray(res.data) ? res.data : []);
    } catch {
      setMeetings([]);
    }
  };

  useEffect(() => {
    fetchTeamMembers();
    fetchMeetings();
  }, [teamId]);

  const daysOfWeek = ["일", "월", "화", "수", "목", "금", "토"];

  const getDateStrFromDay = (day: number) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startingDayOfWeek = firstDay.getDay();
    const days: (number | null)[] = [];
    for (let i = 0; i < startingDayOfWeek; i++) days.push(null);
    for (let i = 1; i <= lastDay.getDate(); i++) days.push(i);
    return days;
  };

  const hasMeeting = (day: number | null) => {
    if (!day) return false;
    return meetings.some(m => m.date === getDateStrFromDay(day));
  };

  const isToday = (day: number | null) => {
    if (!day) return false;
    const today = new Date();
    return day === today.getDate() && currentDate.getMonth() === today.getMonth() && currentDate.getFullYear() === today.getFullYear();
  };

  const monthNames = ["1월","2월","3월","4월","5월","6월","7월","8월","9월","10월","11월","12월"];

  const goToPreviousMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const goToNextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const selectedDateStr = selectedDay != null ? getDateStrFromDay(selectedDay) : null;
  const availableMembers = selectedDateStr != null ? teamMembers.filter(m => availability[`${selectedDateStr}-${m}`]) : [];

  const handleRequestAiSchedule = async () => {
    if (!teamId) return;
    if (!aiGoal || !aiDeadline || aiTaskList.length === 0) {
      alert("최종 목표, 마감일, 할 일 리스트를 모두 입력해주세요.");
      return;
    }
    setIsAiLoading(true);
    try {
      // 백엔드는 'id' 필드로 세션 ID를 반환한다.
      const res = await api.post(`/api/teams/${teamId}/ai-sessions`, { goal: aiGoal, deadline: aiDeadline, tasks: aiTaskList });
      const fetchedSessionId = res.data?.id != null ? String(res.data.id) : null;
      if (!fetchedSessionId) {
        alert("AI 스케줄 생성에 실패했습니다.");
        return;
      }
      setSessionId(fetchedSessionId);
      await handleFetchAiSchedule(fetchedSessionId);
    } catch {
      alert("AI 스케줄 생성에 실패했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleFetchAiSchedule = async (id: string) => {
    try {
      const res = await api.get(`/api/ai-sessions/${id}`);
      const tasks = res.data?.tasks;
      if (Array.isArray(tasks) && tasks.length > 0) {
        setAiTasks(tasks);
        setShowAiModal(true);
      } else {
        alert("AI가 생성한 일정이 없습니다.");
      }
    } catch {
      alert("AI 일정을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const handleConfirmAiSchedule = async () => {
    if (!sessionId) return;
    try {
      await api.post(`/api/ai-sessions/${sessionId}/confirm`, {
        tasks: aiTasks.map(t => ({ task_name: t.task_name, due_date: t.due_date }))
      });
      // AI 확정 항목을 회의 일정으로도 영구 저장한다.
      if (teamId) {
        await Promise.all(aiTasks.map(task =>
          api.post(`/api/teams/${teamId}/meetings`, {
            date: task.due_date,
            time: "10:00",
            title: `[AI 확정] ${task.task_name}`,
            description: "AI 추천 분석을 거쳐 등록된 팀 공식 스케줄 일정입니다.",
          }).catch(() => undefined)
        ));
        await fetchMeetings();
      }
      setShowAiModal(false);
      setAiGoal("");
      setAiTaskList([]);
      alert("AI 추천 일정이 성공적으로 등록되었습니다.");
    } catch {
      alert("일정 확정에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const handleRejectAiSchedule = async () => {
    if (sessionId) {
      try {
        await api.post(`/api/ai-sessions/${sessionId}/reject`);
      } catch {
        // 기각 요청이 실패해도 모달은 닫는다.
      }
    }
    setShowAiModal(false);
    setAiGoal("");
    setAiTaskList([]);
  };

  const handleAddTask = () => {
    if (aiTaskInput.trim()) {
      setAiTaskList([...aiTaskList, aiTaskInput.trim()]);
      setAiTaskInput("");
    }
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
        {/* 달력 섹션 */}
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-md p-6 border border-slate-200">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-gray-900">
              {currentDate.getFullYear()}년 {monthNames[currentDate.getMonth()]}
            </h2>
            <div className="flex gap-2">
              <button onClick={goToPreviousMonth} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button onClick={goToNextMonth} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {daysOfWeek.map(day => (
              <div key={day} className={`text-center font-semibold ${theme.textDark} py-2`}>{day}</div>
            ))}
            {getDaysInMonth(currentDate).map((day, index) => {
              const dateStr = day ? getDateStrFromDay(day) : "";
              const approvedMeeting = hasMeeting(day);
              const availableCount = day ? teamMembers.filter(m => availability[`${dateStr}-${m}`]).length : 0;

              return (
                <div
                  key={index}
                  onClick={() => day != null && setSelectedDay(day)}
                  className={`aspect-square flex flex-col items-center justify-center rounded-2xl relative transition-all cursor-pointer ${
                    day
                      ? isToday(day)
                        ? `${theme.gradientBg} text-white font-semibold shadow-md`
                        : approvedMeeting
                        ? `${theme.bgMedium} ${theme.textDark} font-medium`
                        : `bg-white ${theme.hoverBgLight} text-gray-700 border border-gray-50`
                      : ""
                  } ${day != null && selectedDay === day ? `${theme.ringLight} ring-offset-2 ring-offset-white` : ""}`}
                >
                  <span className={isToday(day) ? "mb-0" : "mb-1"}>{day}</span>
                  {day && !approvedMeeting && !isToday(day) && availableCount > 0 && (
                    <div className="absolute bottom-1.5 flex justify-center gap-0.5 w-full px-1">
                      {Array.from({ length: Math.min(availableCount, 5) }).map((_, i) => (
                        <div key={i} className={`w-1 h-1 ${theme.badgeBg} rounded-full`} />
                      ))}
                      {availableCount > 5 && <span className={`text-[7px] ${theme.textAccent} font-bold leading-none`}>+</span>}
                    </div>
                  )}
                  {day && approvedMeeting && !isToday(day) && (
                    <div className={`absolute bottom-1.5 w-1.5 h-1.5 ${theme.badgeBg} rounded-full`} />
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex gap-3">
            <button
              disabled={selectedDay == null}
              onClick={async () => {
                if (!selectedDateStr || selectedDay == null || !teamId) return;
                const nextTitle = "회의 일정 생성";
                const nextDescription = availableMembers.length > 0 ? `가능자: ${availableMembers.join(", ")}` : "가능자 없음(기본 일정)";
                try {
                  await api.post(`/api/teams/${teamId}/meetings`, { date: selectedDateStr, time: "14:00", title: nextTitle, description: nextDescription });
                  await fetchMeetings();
                  setSelectedDay(null);
                } catch {
                  alert("회의 일정 저장에 실패했습니다. 잠시 후 다시 시도해주세요.");
                }
              }}
              className={`flex-1 px-4 py-3 ${theme.btn} text-white rounded-full transition-all flex items-center justify-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Plus className="w-4 h-4" />회의 일정 생성
            </button>
          </div>

          {/* AI 추천 요청 폼 */}
          <div className="mt-8 pt-6 border-t border-gray-100">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-500" />
              AI 스마트 스케줄 추천 요청 <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full font-normal">팀장 전용</span>
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">최종 목표 (goal)</label>
                <input type="text" placeholder="예: 클라우드 컴퓨팅 기말 팀 프로젝트 완성" value={aiGoal}
                  onChange={e => setAiGoal(e.target.value)}
                  className="w-full px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">마감일 (deadline)</label>
                  <input type="date" value={aiDeadline} onChange={e => setAiDeadline(e.target.value)}
                    className="w-full px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">할 일 리스트 추가 (tasks)</label>
                  <div className="flex gap-2">
                    <input type="text" placeholder="예: DB 스키마 설계" value={aiTaskInput}
                      onChange={e => setAiTaskInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleAddTask()}
                      className="flex-1 px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button onClick={handleAddTask}
                      className="px-3 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-100 transition-colors">
                      추가
                    </button>
                  </div>
                </div>
              </div>

              {aiTaskList.length > 0 && (
                <div className="flex flex-wrap gap-2 p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  {aiTaskList.map((todo, idx) => (
                    <span key={idx} className="text-xs bg-white px-3 py-1.5 rounded-xl border border-gray-200 text-gray-700 flex items-center gap-1">
                      • {todo}
                    </span>
                  ))}
                </div>
              )}

              <button onClick={handleRequestAiSchedule}
                disabled={isAiLoading || !aiGoal || aiTaskList.length === 0}
                className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full font-medium hover:from-indigo-600 hover:to-purple-700 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {isAiLoading ? "AI 분석 엔진 통신 중..." : "AI 스케줄 추천받기"}
              </button>
            </div>
          </div>
        </div>

        {/* 우측 사이드바 */}
        <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-2 flex items-center gap-2">
              <Users className={`w-5 h-5 ${theme.textAccent}`} />팀원별 가능한 날짜
            </h2>
            <p className="text-sm text-gray-600">캘린더에서 날짜를 선택하면, 해당 날짜의 가능 여부를 체크할 수 있습니다.</p>
            <div className="mt-4">
              {isMembersLoading ? (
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
                            onChange={e => setAvailability(prev => ({ ...prev, [key]: e.target.checked }))}
                          />
                        </label>
                      );
                    })}
                  </div>
                  <div className="mt-3 text-sm text-gray-600">
                    선택된 가능자: <span className={`font-semibold ${theme.textDark}`}>{availableMembers.length}명 / {teamMembers.length}명</span>
                  </div>
                </>
              ) : (
                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 text-sm text-gray-600">
                  날짜를 클릭해 팀원 가능 여부를 선택해보세요.
                </div>
              )}
            </div>
          </div>

          <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-2">
            <Calendar className={`w-5 h-5 ${theme.textAccent}`} />예정된 회의
          </h2>
          <div className="space-y-4">
            {meetings.map(meeting => (
              <div key={meeting.id} className={`p-4 border ${theme.borderAccent} rounded-2xl transition-all hover:shadow-md ${theme.bgLight}`}>
                <div className="flex items-start gap-3 mb-2">
                  <Clock className={`w-5 h-5 ${theme.textAccent} mt-0.5`} />
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">{meeting.title}</h3>
                    <p className="text-sm text-gray-600 mb-2">{meeting.description}</p>
                    <div className={`flex items-center gap-2 text-sm ${theme.textDark} font-medium`}>
                      <span>{meeting.date}</span><span>·</span><span>{meeting.time}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI 추천 모달 */}
      {showAiModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-indigo-100">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-6 h-6 text-indigo-600" />
              <h2 className="text-2xl font-bold text-gray-900">AI 추천 일정 확인</h2>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              AI 엔진 연산 분석을 통해 수립된 개발 권장 태스크 스케줄입니다. 최종 확정 시 공식 팀 일정 목록으로 일괄 등록됩니다.
            </p>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1 mb-6">
              {aiTasks.map((task, index) => (
                <div key={index} className="p-4 border border-indigo-100 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 rounded-2xl">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-semibold text-gray-900 text-sm">{task.task_name}</h4>
                    <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg">기한: {task.due_date}</span>
                  </div>
                  <p className="text-xs text-gray-500">배정 태스크의 분석된 정해진 마감 요구일 기준 권장 일정 일자입니다.</p>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleRejectAiSchedule}
                className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-full font-medium hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
              >
                <X className="w-4 h-4" />기각
              </button>
              <button
                onClick={handleConfirmAiSchedule}
                className="flex-1 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-full font-medium hover:from-indigo-600 hover:to-purple-700 transition-all shadow-md flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />일정 최종 확정
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
