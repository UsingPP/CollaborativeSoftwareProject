import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import api from "../store/api";
import { useParams } from "react-router";
import { useTheme } from "../contexts/ThemeContext";
import { swrLoad } from "../store/dataCache";
import { cacheKeys, fetchEvalStatus, fetchMyEvals } from "../store/resources";

interface EvaluationForm {
  evaluatee_id: string,
  score_participation: number,
  score_responsibility: number,
  score_communication: number,
  score_collaboration: number,
  score_creativity: number,
  comment: string
}

interface TeamMember {
  user_id: string;
  user_name: string;
  evaluated: boolean;
}

const evaluateMyProjectTeamMate = async (team_id: string | undefined, eval_teammate_form: EvaluationForm) => {
  // request body
  //{
  //   "evaluatee_id": string,
  //   "score_participation": 1,
  //   "score_responsibility": 1,
  //   "score_communication": 1,
  //   "score_collaboration": 1,
  //   "score_creativity": 1,
  //   "comment": "string"
  // }

  if (team_id === undefined) { return; }
  try {
    const res = await api.post(`/api/teams/${team_id}/evaluations`, eval_teammate_form);
    return res;
  } catch (err) {
    console.error(err);
  }
};
const fetchMyTeamMateList = async (team_id: string | undefined) => {
  // response body
  // [
  //   {
  //     "user_id": 0,
  //     "user_name": "string",
  //     "evaluated": true
  //   },
  // ]
  if (team_id === undefined) { return null; }
  try {
    const res = await api.get(`/api/teams/${team_id}/members/eval-status`);
    return res.data;
  } catch (error) {
    console.error(error);
    return null;
  }
};

// 내가 이 팀에서 제출한 평가 목록을 DB에서 불러온다.
const fetchMyEvaluations = async (team_id: string | undefined) => {
  if (team_id === undefined) { return []; }
  try {
    const res = await api.get(`/api/teams/${team_id}/evaluations/me`);
    return Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    console.error(error);
    return [];
  }
};

export function Evaluation() {

  const team_id = useParams().teamId;
  const { theme } = useTheme();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [selectedTeamMember, setSelectedTeamMember] = useState<TeamMember | undefined>(undefined);

  const [comment, setComment] = useState("");

  // 내가 이 팀에서 제출한 평가들 (DB에서 로드) — evaluatee_id(string) -> 평가 내용
  const [myEvals, setMyEvals] = useState<Record<string, any>>({});

  const isEvaluated = (m: TeamMember | undefined) => !!m?.evaluated;

  const evaluationCriteria = [
    { id: "score_participation", name: "참여도", description: "팀 활동에 얼마나 적극적으로 참여했는가" },
    { id: "score_responsibility", name: "책임감", description: "맡은 업무를 성실하게 수행했는가" },
    { id: "score_communication", name: "소통", description: "팀원들과 원활하게 소통했는가" },
    { id: "score_collaboration", name: "협업", description: "팀원들과 협력하여 함께 일했는가" },
    { id: "score_creativity", name: "창의성", description: "창의적인 아이디어로 기여했는가" },
  ];

  const [ratings, setRatings] = useState<{ [key: string]: number }>({
    "score_participation": 0,
    "score_responsibility": 0,
    "score_communication": 0,
    "score_collaboration": 0,
    "score_creativity": 0,
  });

  const handleStarClick = (criteriaId: string, rating: number) => {
    setRatings({ ...ratings, [criteriaId]: rating });
  };

  const emptyRatings = {
    "score_participation": 0,
    "score_responsibility": 0,
    "score_communication": 0,
    "score_collaboration": 0,
    "score_creativity": 0,
  };

  // 평가할 팀원 카드 클릭: 이미 평가한 팀원이면 DB에서 불러온 내 평가 내용을 폼에 채워 수정할 수 있게 한다.
  const handleSelectMember = (member: TeamMember) => {
    setSelectedTeamMember(member);
    const saved = myEvals[String(member.user_id)];
    if (saved) {
      setRatings({
        score_participation: saved.score_participation ?? 0,
        score_responsibility: saved.score_responsibility ?? 0,
        score_communication: saved.score_communication ?? 0,
        score_collaboration: saved.score_collaboration ?? 0,
        score_creativity: saved.score_creativity ?? 0,
      });
      setComment(saved.comment ?? "");
    } else {
      setRatings({ ...emptyRatings });
      setComment("");
    }
  };

  // SWR: 캐시 있으면 즉시 표시 + 백그라운드 재검증 (상태/내 평가 병렬)
  const loadData = async () => {
    if (!team_id) return;
    await Promise.all([
      swrLoad(cacheKeys.evalStatus(team_id), () => fetchEvalStatus(team_id), setTeamMembers),
      swrLoad(cacheKeys.myEvals(team_id), () => fetchMyEvals(team_id), setMyEvals),
    ]);
  };

  const submitEvaluationForm = async () => {
    if (selectedTeamMember === undefined) { return; }

    // 백엔드는 각 항목 1~5점을 요구하므로 모두 선택했는지 확인한다.
    const scoreVals = [
      ratings.score_participation, ratings.score_responsibility, ratings.score_communication,
      ratings.score_collaboration, ratings.score_creativity,
    ];
    if (scoreVals.some(v => !v || v < 1)) {
      alert("모든 평가 항목을 1점 이상으로 선택해주세요.");
      return;
    }

    const formData: EvaluationForm = {
      evaluatee_id: selectedTeamMember.user_id,
      score_participation: ratings.score_participation,
      score_responsibility: ratings.score_responsibility,
      score_communication: ratings.score_communication,
      score_collaboration: ratings.score_collaboration,
      score_creativity: ratings.score_creativity,
      comment: comment
    };

    // 백엔드가 신규 생성/수정(upsert)을 모두 처리한다.
    await evaluateMyProjectTeamMate(team_id, formData);

    setRatings({ ...emptyRatings });
    setSelectedTeamMember(undefined);
    setComment("");

    await loadData(); // 제출/수정 후 DB에서 다시 불러와 최신 상태 반영
  }

  useEffect(() => {
    loadData();
  }, [team_id])

  return (
    <div className="p-8">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-2xl">⭐</span>
          <h1 className="text-3xl font-bold text-gray-900">상호 평가</h1>
        </div>
        <p className="text-gray-600 mt-1">팀원들의 기여도를 평가해주세요</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Team Members List */}
        <div className="lg:col-span-1">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            평가할 팀원
          </h2>
          <div className="space-y-3">
            {teamMembers.map((member) => {
              const evaluated = isEvaluated(member);
              return (
              <div
                key={member.user_id}
                onClick={() => handleSelectMember(member)}
                className={`bg-white rounded-3xl shadow-md p-4 transition-all border cursor-pointer hover:shadow-lg ${evaluated ? "border-gray-100" : "border-slate-200"
                  } ${selectedTeamMember?.user_id === member.user_id
                    ? theme.ringSelected + " shadow-lg"
                    : ""
                  }`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-semibold shadow-md ${evaluated ? "bg-gray-400" : theme.gradientBg
                    }`}>
                    {member.user_name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {member.user_name}
                    </h3>
                    <p className="text-sm text-gray-600">{member.user_id}</p>
                  </div>
                </div>

                <button
                  className={`w-full px-4 py-2 rounded-full transition-all font-medium ${evaluated
                    ? "bg-green-50 text-green-700 hover:bg-green-100"
                    : selectedTeamMember?.user_id === member.user_id
                      ? `${theme.btn} text-white shadow-md`
                      : `${theme.bgLight} ${theme.textDark} ${theme.hoverBg}`
                    }`}
                >
                  {evaluated ? "평가 완료 · 보기/수정" : "평가하기"}
                </button>
              </div>
            );})}
          </div>
        </div>

        {/* Evaluation Form */}
        <div className="lg:col-span-2">
          {selectedTeamMember ? (
            <div className="bg-white rounded-3xl shadow-md p-6 border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-gray-900">
                  {teamMembers.find((m) => m.user_id === selectedTeamMember?.user_id)?.user_name} 평가
                  {isEvaluated(selectedTeamMember) && (
                    <span className="ml-2 text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium align-middle">평가 완료 · 수정 가능</span>
                  )}
                </h2>
              </div>

              {/* Rating Criteria */}
              <div className="space-y-6 mb-6">
                {evaluationCriteria.map((criteria) => (
                  <div key={criteria.id} className="pb-6 border-b border-slate-200 last:border-0">
                    <h3 className="font-semibold text-gray-900 mb-1">
                      {criteria.name}
                    </h3>
                    <p className="text-sm text-gray-600 mb-3">
                      {criteria.description}
                    </p>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <button
                          key={rating}
                          onClick={() => handleStarClick(criteria.id, rating)}
                          className="p-1 hover:scale-110 transition-transform"
                        >
                          <Star
                            className={`w-8 h-8 ${rating <= (ratings[criteria.id] || 0)
                              ? "fill-amber-400 text-amber-400"
                              : "text-gray-300"
                              }`}
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-amber-700 font-medium self-center">
                        {ratings[criteria.id] || 0} / 5
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Comment */}
              <div className="mb-6">
                <h3 className="font-semibold text-gray-900 mb-2">
                  추가 의견 (선택사항)
                </h3>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="팀원에게 전하고 싶은 의견을 작성해주세요..."
                  className={`w-full px-4 py-3 border ${theme.borderAccent} rounded-2xl focus:outline-none ${theme.focusRing} resize-none`}
                  rows={4}
                />
              </div>

              {/* Submit Button */}
              <button
                onClick={() => { submitEvaluationForm(); }}
                className={`w-full px-6 py-3 ${theme.btn} text-white rounded-full transition-all shadow-md`}>
                {isEvaluated(selectedTeamMember) ? "평가 수정 저장" : "평가 제출"}
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-3xl shadow-md p-12 text-center border border-slate-200">
              <div className={`w-16 h-16 ${theme.bgMedium} rounded-full flex items-center justify-center mx-auto mb-4`}>
                <Star className={`w-8 h-8 ${theme.textAccent}`} />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                평가할 팀원을 선택해주세요
              </h3>
              <p className="text-gray-600">
                왼쪽 목록에서 팀원을 선택하면 평가를 시작할 수 있습니다
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}