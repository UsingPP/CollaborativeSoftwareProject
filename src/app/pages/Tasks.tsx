import { useState, useEffect } from "react";
import api from "../store/api";
import { Plus, Filter, X } from "lucide-react";
import { useParams } from "react-router";
import { useTheme } from "../contexts/ThemeContext";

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

  const [filterMyTasks, setFilterMyTasks] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  // "내 업무" 필터에 쓸 현재 사용자 이름은 서버에서 가져온다.
  const [currentUser, setCurrentUser] = useState("");

  useEffect(() => {
    let cancelled = false;
    api.get("/api/users/me")
      .then(res => { if (!cancelled) setCurrentUser(res.data?.name ?? ""); })
      .catch(() => { if (!cancelled) setCurrentUser(""); });
    return () => { cancelled = true; };
  }, []);

  const fetchTasks = async () => {
    if (!teamId) return;
    setIsLoading(true);
    try {
      const res = await api.get(`/api/teams/${teamId}/tasks`);
      setTasks(Array.isArray(res.data) ? res.data : []);
    } catch {
      setTasks([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, [teamId]);

  const handleAddTask = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!teamId) return;
    const params: CreateTaskParams = { task_name: newTitle, due_date: newDueDate };
    try {
      await api.post(`/api/teams/${teamId}/tasks`, params);
      await fetchTasks();
      setNewTitle("");
      setNewDueDate("");
      setIsModalOpen(false);
    } catch {
      alert("업무 추가에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    let nextStatus = "To do";
    if (currentStatus === "To do") nextStatus = "In progress";
    else if (currentStatus === "In progress") nextStatus = "Done";

    const targetTask = tasks.find(t => t.id === id);
    if (!targetTask) return;

    const patchBody = { task_name: targetTask.task_name, due_date: targetTask.due_date, status: nextStatus };
    try {
      await api.patch(`/api/tasks/${id}`, patchBody);
      setTasks(prev => prev.map(t => t.id === id ? { ...t, status: nextStatus } : t));
    } catch {
      alert("상태 변경에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  const displayedTasks = filterMyTasks ? tasks.filter(t => t.assignee_name === currentUser) : tasks;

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
            <button onClick={() => setFilterMyTasks(!filterMyTasks)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${filterMyTasks ? `${theme.bgMedium} ${theme.textDark}` : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              <Filter className="w-4 h-4 inline mr-2" />내 업무
            </button>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-gray-500">로드 중...</td></tr>
              ) : displayedTasks.length === 0 ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-gray-500">업무가 없습니다.</td></tr>
              ) : (
                displayedTasks.map(task => (
                  <tr key={task.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900">{task.task_name}</td>
                    <td className="px-6 py-4 text-gray-700">{task.assignee_name}</td>
                    <td className="px-6 py-4 text-gray-700">{task.due_date}</td>
                    <td className="px-6 py-4">
                      <button onClick={() => handleToggleStatus(task.id, task.status)}
                        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer hover:shadow-md ${getStatusColor(task.status)}`}
                      >
                        {getStatusText(task.status)}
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
