/** Fetch complete, stably ordered results instead of silently truncating at PostgREST's row cap. */
export async function queryPages<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, size = 500) {
  const rows: T[] = [];
  for (let from = 0; from < 100000; from += size) {
    const result = await page(from, from + size - 1);
    if (result.error) throw result.error;
    rows.push(...(result.data ?? []));
    if ((result.data?.length ?? 0) < size) return rows;
  }
  throw new Error("조회 범위를 초과했습니다. DB 집계 또는 조회 범위 제한이 필요합니다.");
}
