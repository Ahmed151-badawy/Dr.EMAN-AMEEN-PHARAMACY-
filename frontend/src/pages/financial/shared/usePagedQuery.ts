import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

export interface PagedRows<T> {
  rows: T[];
  offset: number;
  hasNext: boolean;
  isLoading: boolean;
  isError: boolean;
  next: () => void;
  previous: () => void;
  retry: () => void;
}

/** One page of a long list. Asks for one row more than it shows to know if there is another page. */
export function usePagedQuery<T>(
  key: Array<string | boolean | undefined>,
  fetchPage: (page: { limit: number; offset: number }) => Promise<T[]>,
  size = 25
): PagedRows<T> {
  // A new filter starts again from the first page
  const filter = JSON.stringify(key);
  const [position, setPosition] = useState({ filter, offset: 0 });
  const offset = position.filter === filter ? position.offset : 0;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [...key, offset],
    queryFn: () => fetchPage({ limit: size + 1, offset }),
  });
  return {
    rows: (data ?? []).slice(0, size),
    offset,
    hasNext: (data?.length ?? 0) > size,
    isLoading,
    isError: isError && !data,
    next: () => setPosition({ filter, offset: offset + size }),
    previous: () => setPosition({ filter, offset: Math.max(0, offset - size) }),
    retry: () => void refetch(),
  };
}
