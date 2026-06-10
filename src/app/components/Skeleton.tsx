// 콘텐츠 모양의 스켈레톤(로딩 placeholder). 스피너보다 빠르게 느껴지고 레이아웃 점프가 적다.

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-slate-200/70 rounded-lg ${className}`} />;
}

// 카드형 스켈레톤 (대시보드 요약 카드 등)
export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div className={`bg-white rounded-3xl shadow-md p-6 border border-slate-200 ${className}`}>
      <Skeleton className="h-5 w-28 mb-4" />
      <div className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

// 목록 줄 스켈레톤 (테이블/리스트 행)
export function SkeletonRows({ rows = 4, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5">
          <Skeleton className="h-4 w-1/3 mb-2.5" />
          <Skeleton className="h-3 w-2/3 mb-1.5" />
          <Skeleton className="h-3 w-1/4" />
        </div>
      ))}
    </div>
  );
}
