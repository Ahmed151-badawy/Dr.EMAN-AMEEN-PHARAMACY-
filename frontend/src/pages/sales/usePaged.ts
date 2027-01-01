import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

const PAGE_SIZE = 25;

/** A list read page by page. One extra row is asked for, to know whether there is a next page. */
export function usePaged<T>(key: readonly unknown[], fetchRows: (range: { limit: number; offset: number }) => Promise<T[]>) {
  const list = JSON.stringify(key);
  const [position, setPosition] = useState({ list, page: 0 });
  // Changing a filter makes it another list, which starts at its first page
  const page = position.list === list ? position.page : 0;
  const offset = page * PAGE_SIZE;
  const query = useQuery({
    queryKey: [...key, page],
    queryFn: () => fetchRows({ limit: PAGE_SIZE + 1, offset }),
    placeholderData: keepPreviousData,
  });
  const rows = query.data?.slice(0, PAGE_SIZE) ?? [];
  return {
    query,
    rows,
    pager: {
      from: offset + 1,
      to: offset + rows.length,
      hasPrevious: page > 0,
      hasNext: (query.data?.length ?? 0) > PAGE_SIZE,
      busy: query.isPlaceholderData,
      onMove: (step: 1 | -1) => setPosition({ list, page: page + step }),
    },
  };
}
