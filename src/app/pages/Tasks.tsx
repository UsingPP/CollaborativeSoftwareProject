import { useState, useEffect, useRef } from "react";
import api from "../store/api";
import { Plus, Filter, X, ChevronDown, Check, Trash2 } from "lucide-react";
import { useParams } from "react-router";
import { useTheme } from "../contexts/ThemeContext";
import { setCache, swrLoad } from "../store/dataCache";
import { cacheKeys, fetchTasks as fetchTasksApi, fetchMembers, MemberLite } from "../store/resources";

interface Task {
  id: number;
  team_id: number;
  assignee_id: number;
  assignee_name: string;
  task_name: string;
  due_date: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface CreateTaskParams {
  task_name: string;
  due_date: string;
}

export function Tasks() {
  const { teamId } = useParams<{ teamId: string }>();
  const { theme } = useTheme();

  // 담당자 필터: "all"(전체) | "__me__"(내 업무) | 팀원 이름
  const [filterAssignee, setFilterAssignee] = useState<string>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const [memberList, setMemberList] = useState<MemberLite[]>([]);
  const members = memberList.map(m => m.name); // 필터용 이름 목록

  // 담당자 변경 드롭다운
  const [openAssigneeId, setOpenAssigneeId] = useState<number | null>(null);
  const assigneeMenuRef = useRef<HTMLDivElement>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  const tasksCacheKey = cacheKeys.tasks(teamId ?? "");

  // 상태 드롭다운: 현재 열려 있는 업무 id
  const [openStatusId, setOpenStatusId] = useState<number | null>(null);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  // 모든 선택 가능한 상태 목록 (드롭다운에 표시)
  const STATUS_OPTIONS = ["To do", "In progress", "Done"];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setOpenStatusId(null);
      }
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
      if (assigneeMenuRef.current && !assigneeMenuRef.current.contains(e.target as Node)) {
        setOpenAssigneeId(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // "내 업무" 필터에 쓸 현재 사용자 이름은 서버에서 가져온다.
  const [currentUser, setCurrentUser] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.get("/api/users/me")
      .then(res => { if (!cancelled) setCurrentUser(res.data?.name ?? ""); })
      .catch(() => { if (!cancelled) setCurrentUser(""); });
    return () => { cancelled = true; };
  }, []);

  // 팀원 목록(담당자 필터·재배정용) — SWR
  useEffect(() => {
    if (!teamId) return;
    swrLoad(cacheKeys.members(teamId), () => fetchMembers(teamId), setMemberList);
  }, [teamId]);

  // 담당자 변경 (토글식 드롭다운) — 낙관적 업데이트
  const handleSetAssignee = async (taskId: number, member: MemberLite) => {
    setOpenAssigneeId(null);
    const target = tasks.find(t => t.id === taskId);
    if (!target || target.assignee_id === member.id) return;
    const prev = { id: target.assignee_id, name: target.assignee_name };
    const updated = tasks.map(t => t.id === taskId ? { ...t, assignee_id: member.id, assignee_name: member.name } : t);
    setTasks(updated);
    setCache(tasksCacheKey, updated);
    try {
      await api.patch(`/api/tasks/${taskId}`, { assignee_id: member.id });
    } catch {
      const rolled = tasks.map(t => t.id === taskId ? { ...t, assignee_id: prev.id, assignee_name: prev.name } : t);
      setTasks(rolled);
      setCache(tasksCacheKey, rolled);
      alert("담당자 변경에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  // SWR: 캐시 있으면 즉시 표시 + 백그라운드 재검증
  const fetchTasks = () => {
    if (!teamId) return Promise.resolve(undefined);
    return swrLoad(tasksCacheKey, () => fetchTasksApi(teamId), setTasks, setIsLoading);
  };

  useEffect(() => { fetchTasks(); }, [teamId]);

  const handleAddTask = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!teamId) return;
    const params: CreateTaskParams = { task_name: newTitle, due_date: newDueDate };
    try {
      await api.post(`/api/teams/${teamId}/tasks`, params);
      await fetchTasks(); // 추가 후 재검증
      setNewTitle("");
      setNewDueDate("");
      setIsModalOpen(false);
    } catch {
      alert("업무 추가에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const handleSetStatus = async (id: number, nextStatus: string) => {
    setOpenStatusId(null);
    const targetTask = tasks.find(t => t.id === id);
    if (!targetTask || targetTask.status === nextStatus) return;

    const prevStatus = targetTask.status;
    // 낙관적 업데이트: 먼저 UI 반영 후 실패 시 롤백
    const updated = tasks.map(t => t.id === id ? { ...t, status: nextStatus } : t);
    setTasks(updated);
    setCache(tasksCacheKey, updated); // 수정 결과를 캐시에도 반영

    const patchBody = { task_name: targetTask.task_name, due_date: targetTask.due_date, status: nextStatus };
    try {
      await api.patch(`/api/tasks/${id}`, patchBody);
    } catch {
      // 데모: 서버 반영 실패해도 화면 상태는 유지하지 않고 롤백
      const rolledBack = tasks.map(t => t.id === id ? { ...t, status: prevStatus } : t);
      setTasks(rolledBack);
      setCache(tasksCacheKey, rolledBack);
      alert("상태 변경에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  // 업무 삭제 — 낙관적 업데이트 후 실패 시 롤백
  const handleDeleteTask = async (id: number) => {
    const target = tasks.find(t => t.id === id);
    if (!target) return;
    if (!confirm(`'${target.task_name}' 업무를 삭제할까요?`)) return;
    const prevTasks = tasks;
    const updated = tasks.filter(t => t.id !== id);
    setTasks(updated);
    setCache(tasksCacheKey, updated);
    try {
      await api.delete(`/api/tasks/${id}`);
    } catch {
      setTasks(prevTasks);
      setCache(tasksCacheKey, prevTasks);
      alert("업무 삭제에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const displayedTasks = tasks.filter(t => {
    if (filterAssignee === "all") return true;
    if (filterAssignee === "__me__") return t.assignee_name === currentUser;
    return t.assignee_name === filterAssignee;
  });

  const getStatusColor = (status: string) => {
    if (status === "Done") return "bg-green-100 text-green-800";
    if (status === "In progress") return "bg-amber-100 text-amber-800";
    return "bg-orange-100 text-orange-700";
  };

  const getStatusText = (status: string) => {
    if (status === "Done") return "완료";
    if (status === "In progress") return "진행 중";
    return "진행 전";
  };

  return (
    <div className="p-8">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-2xl">📝</span>
        <h1 className="text-3xl font-bold text-gray-900">업무 관리</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <div className="text-sm text-gray-600 mb-1">진행 전</div>
          <div className="text-3xl font-bold text-orange-600">{tasks.filter(t => t.status === 'To do').length}</div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <div className="text-sm text-gray-600 mb-1">진행 중</div>
          <div className="text-3xl font-bold text-amber-600">{tasks.filter(t => t.status === 'In progress').length}</div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <div className="text-sm text-gray-600 mb-1">완료</div>
          <div className="text-3xl font-bold text-green-600">{tasks.filter(t => t.status === 'Done').length}</div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200">
          <div className="text-sm text-gray-600 mb-1">전체</div>
          <div className={`text-3xl font-bold ${theme.textAccent}`}>{tasks.length}</div>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-900">업무 목록</h2>
          <div className="flex gap-2">
            <div className="relative" ref={filterMenuRef}>
              <button onClick={() => setFilterOpen(o => !o)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 ${filterAssignee !== "all" ? `${theme.bgMedium} ${theme.textDark}` : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              >
                <Filter className="w-4 h-4" />
                {filterAssignee === "all" ? "전체 업무" : filterAssignee === "__me__" ? "내 업무" : `${filterAssignee} 업무`}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${filterOpen ? "rotate-180" : ""}`} />
              </button>
              {filterOpen && (
                <div className="absolute right-0 top-full mt-1 w-44 max-h-72 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1">
                  {[{ key: "all", label: "전체 업무" }, { key: "__me__", label: "내 업무" }].map(opt => (
                    <button key={opt.key} onClick={() => { setFilterAssignee(opt.key); setFilterOpen(false); }}
                      className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-700 hover:bg-slate-50 transition-colors"
                    >
                      {opt.label}
                      {filterAssignee === opt.key && <Check className="w-3.5 h-3.5 text-gray-400" />}
                    </button>
                  ))}
                  {members.length > 0 && <div className="my-1 border-t border-slate-100" />}
                  {members.map(name => (
                    <button key={name} onClick={() => { setFilterAssignee(name); setFilterOpen(false); }}
                      className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-700 hover:bg-slate-50 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded-full ${theme.gradientBg} text-white text-[10px] flex items-center justify-center font-semibold`}>{name.charAt(0)}</span>
                        {name}
                      </span>
                      {filterAssignee === name && <Check className="w-3.5 h-3.5 text-gray-400" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => setIsModalOpen(true)}
              className={`px-4 py-2 ${theme.btn} text-white rounded-xl text-sm font-medium transition-colors`}
            >
              <Plus className="w-4 h-4 inline mr-2" />추가
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-left">
                <th className="px-6 py-3 text-sm font-semibold text-gray-700">업무명</th>
                <th className="px-6 py-3 text-sm font-semibold text-gray-700">담당자</th>
                <th className="px-6 py-3 text-sm font-semibold text-gray-700">마감일</th>
                <th className="px-6 py-3 text-sm font-semibold text-gray-700">상태</th>
                <th className="px-6 py-3 text-sm font-semibold text-gray-700 text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    {[40, 24, 28, 16, 12].map((w, j) => (
                      <td key={j} className="px-6 py-4"><div className="h-4 bg-slate-200/70 rounded animate-pulse" style={{ width: `${w}%` }} /></td>
                    ))}
                  </tr>
                ))
              ) : displayedTasks.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">업무가 없습니다.</td></tr>
              ) : (
                displayedTasks.map(task => (
                  <tr key={task.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900">{task.task_name}</td>
                    <td className="px-6 py-4 text-gray-700">
                      <div className="relative inline-block" ref={openAssigneeId === task.id ? assigneeMenuRef : undefined}>
                        <button onClick={() => setOpenAssigneeId(openAssigneeId === task.id ? null : task.id)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                        >
                          <span className={`w-6 h-6 rounded-full ${theme.gradientBg} text-white text-[11px] flex items-center justify-center font-semibold`}>
                            {(task.assignee_name ?? "?").charAt(0)}
                          </span>
                          <span>{task.assignee_name ?? "미배정"}</span>
                          <ChevronDown className={`w-3 h-3 text-gray-400 transition-transform ${openAssigneeId === task.id ? "rotate-180" : ""}`} />
                        </button>
                        {openAssigneeId === task.id && (
                          <div className="absolute left-0 top-full mt-1 w-44 max-h-64 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1">
                            {memberList.length === 0 ? (
                              <div className="px-3 py-2 text-xs text-gray-400">팀원 정보가 없습니다</div>
                            ) : memberList.map(m => (
                              <button key={m.id} onClick={() => handleSetAssignee(task.id, m)}
                                className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-700 hover:bg-slate-50 transition-colors"
                              >
                                <span className="flex items-center gap-2">
                                  <span className={`w-5 h-5 rounded-full ${theme.gradientBg} text-white text-[10px] flex items-center justify-center font-semibold`}>{m.name.charAt(0)}</span>
                                  {m.name}
                                </span>
                                {task.assignee_id === m.id && <Check className="w-3.5 h-3.5 text-gray-400" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-700">{task.due_date}</td>
                    <td className="px-6 py-4">
                      <div className="relative inline-block" ref={openStatusId === task.id ? statusMenuRef : undefined}>
                        <button onClick={() => setOpenStatusId(openStatusId === task.id ? null : task.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer hover:shadow-md ${getStatusColor(task.status)}`}
                        >
                          {getStatusText(task.status)}
                          <ChevronDown className={`w-3 h-3 transition-transform ${openStatusId === task.id ? "rotate-180" : ""}`} />
                        </button>
                        {openStatusId === task.id && (
                          <div className="absolute left-0 top-full mt-1 w-32 bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden py-1">
                            {STATUS_OPTIONS.map(opt => (
                              <button key={opt} onClick={() => handleSetStatus(task.id, opt)}
                                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-gray-700 hover:bg-slate-50 transition-colors"
                              >
                                <span className="flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full ${opt === "Done" ? "bg-green-500" : opt === "In progress" ? "bg-amber-500" : "bg-orange-400"}`} />
                                  {getStatusText(opt)}
                                </span>
                                {task.status === opt && <Check className="w-3.5 h-3.5 text-gray-400" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleDeleteTask(task.id)} title="업무 삭제"
                        className="p-1.5 text-gray-300 hover:text-rose-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">새 업무 추가</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">업무명</label>
                <input type="text" value={newTitle} onChange={e => setNewTitle(e.target.value)}
                  placeholder="업무명 입력"
                  className={`w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none ${theme.focusRing}`}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">마감일</label>
                <input type="date" value={newDueDate} onChange={e => setNewDueDate(e.target.value)}
                  className={`w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none ${theme.focusRing}`}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                >
                  취소
                </button>
                <button type="submit"
                  className={`flex-1 py-2 ${theme.btn} text-white rounded-xl font-medium transition-colors`}
                >
                  추가
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
