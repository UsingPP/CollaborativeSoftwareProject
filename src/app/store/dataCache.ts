// 체감 대기시간을 줄이기 위한 캐시 레이어.
//
// 설계(사용자 합의 사항):
//  - SWR(stale-while-revalidate): 캐시가 있으면 즉시 보여주고, 백그라운드로 최신 데이터를
//    다시 받아 조용히 갱신한다. → 항상 즉시 표시 + 항상 최신.
//  - sessionStorage 영속화: 브라우저 새로고침 후에도 직전 데이터를 즉시 보여준다(콜드 스피너 제거).
//  - 프리페치: 팀 진입 시 다른 탭 데이터를 미리 캐시에 채워두면 탭 클릭이 즉시 표시된다.
//
// 메모리 Map을 1차 캐시로, sessionStorage를 영속 백업으로 사용한다.

const PREFIX = "ttcache:";
const cache = new Map<string, unknown>();

// 모듈 로드 시 sessionStorage에서 캐시 복원 (새로고침 직후 즉시 표시용)
try {
  for (let i = 0; i < sessionStorage.length; i++) {
    const k = sessionStorage.key(i);
    if (k && k.startsWith(PREFIX)) {
      try {
        cache.set(k.slice(PREFIX.length), JSON.parse(sessionStorage.getItem(k) as string));
      } catch { /* skip malformed */ }
    }
  }
} catch { /* sessionStorage unavailable */ }

export function getCache<T>(key: string): T | undefined {
  return cache.get(key) as T | undefined;
}

export function hasCache(key: string): boolean {
  return cache.has(key);
}

export function setCache<T>(key: string, value: T): void {
  cache.set(key, value);
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* quota/serialization 문제 시 메모리 캐시만 유지 */ }
}

export function invalidateCache(key: string): void {
  cache.delete(key);
  try { sessionStorage.removeItem(PREFIX + key); } catch { /* noop */ }
}

export function invalidatePrefix(prefix: string): void {
  for (const k of Array.from(cache.keys())) {
    if (k.startsWith(prefix)) invalidateCache(k);
  }
}

export function clearAllCache(): void {
  for (const k of Array.from(cache.keys())) invalidateCache(k);
}

/**
 * SWR 로더: 캐시가 있으면 즉시 apply하고(로딩 표시 없음), 항상 백그라운드로 재검증한다.
 * 캐시가 없을 때만 로딩 상태를 켠다(스켈레톤 표시용).
 *
 * @returns 최신 데이터(또는 실패 시 캐시/undefined)
 */
export async function swrLoad<T>(
  key: string,
  fetcher: () => Promise<T>,
  apply: (data: T) => void,
  setLoading?: (b: boolean) => void,
): Promise<T | undefined> {
  const cached = getCache<T>(key);
  if (cached !== undefined) {
    apply(cached);
    setLoading?.(false);
  } else {
    setLoading?.(true);
  }
  try {
    const fresh = await fetcher();
    setCache(key, fresh);
    apply(fresh);
    return fresh;
  } catch {
    // 실패 시 캐시 유지(있으면 그대로 보임)
    return cached;
  } finally {
    setLoading?.(false);
  }
}

/** 화면 갱신 없이 캐시만 데우는 프리페치(캐시가 이미 있으면 건너뜀). */
export async function prefetch<T>(key: string, fetcher: () => Promise<T>): Promise<void> {
  if (hasCache(key)) return; // 이미 있으면 네트워크 낭비 방지(SWR은 해당 페이지 진입 시 수행)
  try {
    setCache(key, await fetcher());
  } catch { /* 프리페치 실패는 조용히 무시 */ }
}
