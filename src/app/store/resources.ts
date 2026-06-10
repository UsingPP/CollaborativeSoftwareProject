// 리소스별 정식 fetcher + 캐시 키. (페이지와 프리페처가 함께 사용 → 캐시 모양 불일치 방지)
// 각 함수는 "페이지가 그대로 쓰는 최종 형태"를 반환한다. 캐시 쓰기는 swrLoad/prefetch가 담당.

import api from "./api";

export const cacheKeys = {
  dashboard: (id: string) => `dashboard_${id}`,
  notices: (id: string) => `notices_${id}`,
  tasks: (id: string) => `tasks_${id}`,
  meetings: (id: string) => `meetings_${id}`,
  memberNames: (id: string) => `memberNames_${id}`,
  members: (id: string) => `membersFull_${id}`,
  team: (id: string) => `teamInfo_${id}`,
  references: (id: string) => `references_${id}`,
  chatRooms: (id: string) => `chatRooms_${id}`,
  evalStatus: (id: string) => `evalStatus_${id}`,
  myEvals: (id: string) => `myEvalsData_${id}`,
};

export interface MemberLite { id: number; name: string; }

export async function fetchMembers(teamId: string): Promise<MemberLite[]> {
  const res = await api.get(`/api/teams/${teamId}`);
  const list = res.data?.members ?? [];
  return Array.isArray(list)
    ? list.map((m: any) => ({
        id: m.user?.id ?? m.user_id ?? m.id,
        name: m.user?.name || m.name || m.user_name || "알 수 없음",
      }))
    : [];
}

export async function fetchTeam(teamId: string): Promise<any> {
  const res = await api.get(`/api/teams/${teamId}`);
  return res.data?.team ?? res.data ?? {};
}

export interface UiAnnouncement {
  id: number; title: string; author: string; date: string; content: string; isPinned: boolean;
}

export async function fetchNotices(teamId: string): Promise<UiAnnouncement[]> {
  const res = await api.get(`/api/teams/${teamId}/notices`);
  const arr = Array.isArray(res.data) ? res.data : [];
  return arr.map((item: any) => ({
    id: item.id,
    title: item.title ?? "제목 없음",
    author: item.author_name ?? "알 수 없음",
    date: (item.created_at ?? "").split("T")[0],
    content: item.content ?? "",
    isPinned: Boolean(item.is_leader_notice),
  }));
}

export async function fetchTasks(teamId: string): Promise<any[]> {
  const res = await api.get(`/api/teams/${teamId}/tasks`);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchMeetings(teamId: string): Promise<any[]> {
  const res = await api.get(`/api/teams/${teamId}/meetings`);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchMemberNames(teamId: string): Promise<string[]> {
  const res = await api.get(`/api/teams/${teamId}`);
  const list = res.data?.members ?? [];
  return Array.isArray(list)
    ? list.map((m: any) => m.user?.name || m.name || m.user_name || "알 수 없음")
    : [];
}

export async function fetchReferences(teamId: string): Promise<any[]> {
  const res = await api.get(`/api/teams/${teamId}/references`);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchChatRooms(teamId: string): Promise<any[]> {
  const res = await api.get(`/api/teams/${teamId}/chat-rooms`);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchEvalStatus(teamId: string): Promise<any[]> {
  const res = await api.get(`/api/teams/${teamId}/members/eval-status`);
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchMyEvals(teamId: string): Promise<Record<string, any>> {
  const res = await api.get(`/api/teams/${teamId}/evaluations/me`);
  const arr = Array.isArray(res.data) ? res.data : [];
  const map: Record<string, any> = {};
  arr.forEach((e: any) => { map[String(e.evaluatee_id)] = e; });
  return map;
}

export interface DashboardSnapshot {
  team: any; todayTasks: any[]; members: any[]; progress: number; allTasks: any[]; meetings: any[]; notices: any[];
}

export async function fetchDashboard(teamId: string): Promise<DashboardSnapshot> {
  const [teamRes, noticesRes, tasksRes, meetingsRes] = await Promise.all([
    api.get(`/api/teams/${teamId}`),
    api.get(`/api/teams/${teamId}/notices`),
    api.get(`/api/teams/${teamId}/tasks`).catch(() => ({ data: [] })),
    api.get(`/api/teams/${teamId}/meetings`).catch(() => ({ data: [] })),
  ]);
  const teamData = teamRes.data;
  const notices = Array.isArray(noticesRes.data)
    ? noticesRes.data
    : (teamData.latest_notice ? [teamData.latest_notice] : []);
  return {
    team: teamData.team ?? teamData,
    todayTasks: teamData.today_tasks ?? [],
    members: teamData.members ?? [],
    progress: teamData.progress ?? 0,
    allTasks: Array.isArray(tasksRes.data) ? tasksRes.data : [],
    meetings: Array.isArray(meetingsRes.data) ? meetingsRes.data : [],
    notices,
  };
}
