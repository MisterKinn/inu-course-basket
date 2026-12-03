"use client";
import { useCallback, useEffect, useRef } from "react";

/** Ignore obsolete results when a search/filter changes or the page unmounts. */
export function useLatestRequest() {
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const cancel = useCallback(() => current.current?.abort(), []);
  const request = useCallback(async <T,>(url: string): Promise<T | undefined> => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    try {
      const response = await fetch(url, { signal: controller.signal });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(result.message ?? "데이터를 불러오지 못했습니다.");
      return result as T;
    } catch (error) {
      if (!controller.signal.aborted) throw error;
    }
  }, []);
  return { request, cancel };
}
