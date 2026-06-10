import { useEffect, useState } from "react";
import { Link, FileText, Presentation, File, Trash2, X, Plus } from "lucide-react";
import { useParams } from "react-router";
import api from "../store/api";
import { useTheme } from "../contexts/ThemeContext";
import { setCache, swrLoad } from "../store/dataCache";
import { cacheKeys, fetchReferences } from "../store/resources";

interface ReferenceFile {
  id: number;
  file_name: string;
  file_url: string;
  uploader_name?: string;
  created_at: string;
}

interface FileStorageProps {
  teamId?: string;
}

export function FileStorage({ teamId: propsTeamId }: FileStorageProps) {
  const { teamId: routeTeamId } = useParams<{ teamId: string }>();
  const teamId = propsTeamId || routeTeamId;
  const { theme } = useTheme();

  const [files, setFiles] = useState<ReferenceFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadMode, setUploadMode] = useState<"file" | "url">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const getFileIcon = (name: string) => {
    const ext = name.split(".").pop()?.toLowerCase();
    if (ext === "pdf" || ext === "docx" || ext === "txt") return <FileText className="w-8 h-8 text-rose-500 shrink-0" />;
    if (ext === "pptx" || ext === "ppt") return <Presentation className="w-8 h-8 text-amber-500 shrink-0" />;
    return <File className="w-8 h-8 text-blue-500 shrink-0" />;
  };

  const filesCacheKey = cacheKeys.references(teamId ?? "");

  // SWR: 캐시 있으면 즉시 표시 + 백그라운드 재검증
  const fetchFiles = () => {
    if (!teamId) return Promise.resolve(undefined);
    return swrLoad(filesCacheKey, () => fetchReferences(teamId), setFiles, setIsLoading);
  };

  useEffect(() => { fetchFiles(); }, [teamId]);

  const closeModal = () => {
    setIsModalOpen(false);
    setFileName("");
    setFileUrl("");
    setSelectedFile(null);
    setUploadMode("file");
  };

  // 데모용: 서버 업로드가 실패해도 방금 올린 파일을 목록에 즉시 표시한다.
  const addLocalDemoFile = (file: File) => {
    const localUrl = URL.createObjectURL(file);
    setFiles(prev => {
      const next = [
        {
          id: -Date.now(), // 음수 id로 로컬(데모) 항목 표시
          file_name: file.name,
          file_url: localUrl,
          uploader_name: "나",
          created_at: new Date().toISOString(),
        },
        ...prev,
      ];
      setCache(filesCacheKey, next);
      return next;
    });
  };

  const handleFileUpload = async () => {
    if (!selectedFile || !teamId) return;
    setIsSubmitting(true);
    const uploaded = selectedFile;
    try {
      const fd = new FormData();
      fd.append("file", uploaded);
      await api.post(`/api/teams/${teamId}/references/upload`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      closeModal();
      fetchFiles();
    } catch (error) {
      // 서버 저장 실패 시에도 데모를 위해 로컬에서 업로드된 것처럼 보여준다.
      console.error("파일 업로드 실패(데모 로컬 표시로 대체):", error);
      addLocalDemoFile(uploaded);
      closeModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (!fileName.trim() || !fileUrl.trim() || !teamId) return;
    setIsSubmitting(true);
    try {
      await api.post(`/api/teams/${teamId}/references`, { file_name: fileName.trim(), file_url: fileUrl.trim() });
      closeModal();
      fetchFiles();
    } catch (error) {
      console.error("자료 등록 실패:", error);
      alert("자료 등록 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (fileId: number) => {
    if (!window.confirm("선택한 자료를 삭제하시겠습니까?")) return;
    // 로컬(데모) 항목은 서버 호출 없이 바로 제거
    if (fileId < 0) {
      setFiles(prev => { const next = prev.filter(f => f.id !== fileId); setCache(filesCacheKey, next); return next; });
      return;
    }
    try {
      await api.delete(`/api/references/${fileId}`);
      setFiles(prev => { const next = prev.filter(f => f.id !== fileId); setCache(filesCacheKey, next); return next; });
    } catch (error) {
      console.error("자료 삭제 실패:", error);
      alert("자료 삭제 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-2">
          <span className="text-2xl">📂</span>
          <h1 className="text-3xl font-bold text-gray-900">자료실</h1>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className={`flex items-center gap-2 px-5 py-3 ${theme.btn} text-white font-semibold rounded-2xl shadow-md transition-all text-sm`}
        >
          <Plus className="w-4 h-4" />자료 등록
        </button>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-3xl shadow-md border border-slate-200 p-6 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-8 h-8 bg-slate-200/70 rounded animate-pulse shrink-0" />
              <div className="h-4 bg-slate-200/70 rounded animate-pulse flex-1 max-w-md" />
            </div>
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-16 text-center shadow-sm">
          <File className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">등록된 자료가 없습니다.</p>
          <p className="text-xs text-gray-400 mt-1">우측 상단 버튼을 통해 첫 번째 자료를 등록해보세요.</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-gray-700 font-semibold text-sm">
                  <th className="p-4 pl-6">파일명</th>
                  <th className="p-4">올린이</th>
                  <th className="p-4">등록 일자</th>
                  <th className="p-4 pr-6 text-right">작업</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-gray-700 text-sm">
                {files.map(file => (
                  <tr key={file.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 pl-6 font-medium text-gray-900">
                      <div className="flex items-center gap-3 max-w-md">
                        {getFileIcon(file.file_name)}
                        <a href={file.file_url} target="_blank" rel="noopener noreferrer"
                          className="truncate hover:underline" title={file.file_name}>
                          {file.file_name}
                        </a>
                      </div>
                    </td>
                    <td className="p-4 font-medium">{file.uploader_name ?? "-"}</td>
                    <td className="p-4 text-gray-500">{new Date(file.created_at).toLocaleDateString()}</td>
                    <td className="p-4 pr-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a href={file.file_url} target="_blank" rel="noopener noreferrer"
                          className="p-2 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors" title="열기">
                          <Link className="w-4 h-4" />
                        </a>
                        <button onClick={() => handleDelete(file.id)}
                          className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors" title="삭제">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative">
            <button onClick={closeModal} disabled={isSubmitting}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100">
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Plus className={`w-5 h-5 ${theme.textAccent}`} />자료 등록
            </h2>

            {/* 등록 방식 선택 */}
            <div className="flex gap-2 mb-5 bg-slate-100 p-1 rounded-xl">
              <button onClick={() => setUploadMode("file")}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${uploadMode === "file" ? `bg-white ${theme.textDark} shadow-sm` : "text-gray-500"}`}>
                파일 업로드
              </button>
              <button onClick={() => setUploadMode("url")}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${uploadMode === "url" ? `bg-white ${theme.textDark} shadow-sm` : "text-gray-500"}`}>
                링크로 등록
              </button>
            </div>

            {uploadMode === "file" ? (
              <div className="mb-6">
                <p className="text-xs text-gray-500 mb-3">PC에서 파일을 직접 선택해 업로드합니다. (최대 20MB)</p>
                <label className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed ${theme.borderAccent} rounded-2xl p-8 cursor-pointer ${theme.hoverBgLight} transition-colors`}>
                  <File className={`w-8 h-8 ${theme.textAccent}`} />
                  <span className="text-sm text-gray-600">
                    {selectedFile ? selectedFile.name : "클릭하여 파일 선택"}
                  </span>
                  <input type="file" className="hidden"
                    onChange={e => setSelectedFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">파일 이름</label>
                  <input type="text" value={fileName} onChange={e => setFileName(e.target.value)}
                    placeholder="예: 최종 발표자료.pptx"
                    className={`w-full px-4 py-2.5 border ${theme.borderAccent} rounded-2xl focus:outline-none ${theme.focusRing} text-sm`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">파일 URL</label>
                  <input type="url" value={fileUrl} onChange={e => setFileUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className={`w-full px-4 py-2.5 border ${theme.borderAccent} rounded-2xl focus:outline-none ${theme.focusRing} text-sm`}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-3 justify-end">
              <button onClick={closeModal} disabled={isSubmitting}
                className="px-4 py-2.5 rounded-2xl text-sm font-medium text-gray-500 hover:bg-gray-100 transition-colors">
                취소
              </button>
              {uploadMode === "file" ? (
                <button onClick={handleFileUpload} disabled={!selectedFile || isSubmitting}
                  className={`px-5 py-2.5 rounded-2xl text-sm font-semibold ${theme.btn} text-white shadow-md disabled:opacity-40 transition-all`}>
                  {isSubmitting ? "업로드 중..." : "업로드"}
                </button>
              ) : (
                <button onClick={handleSubmit} disabled={!fileName.trim() || !fileUrl.trim() || isSubmitting}
                  className={`px-5 py-2.5 rounded-2xl text-sm font-semibold ${theme.btn} text-white shadow-md disabled:opacity-40 transition-all`}>
                  {isSubmitting ? "등록 중..." : "등록"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
