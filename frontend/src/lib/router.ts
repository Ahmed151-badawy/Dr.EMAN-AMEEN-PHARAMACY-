import { useCallback, useEffect, useState } from "react";

/**
 * Every screen has its own address after "#", e.g. #/sales/<id> or #/medicines?q=panadol, so
 * refreshing, going back and bookmarking work. The part before "#" belongs to the server, which
 * already uses /sales, /medicines and so on for data.
 */
export interface Route {
  page: string;
  id: string | null;
  query: URLSearchParams;
}

function read(): Route {
  const [path, query = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
  const [page = "", id = ""] = path.split("/");
  return { page: page || "dashboard", id: id ? decodeURIComponent(id) : null, query: new URLSearchParams(query) };
}

export function href(page: string, id?: string | null, query?: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([k, v]) => v && search.set(k, v));
  const tail = search.toString();
  return `#/${page}${id ? `/${encodeURIComponent(id)}` : ""}${tail ? `?${tail}` : ""}`;
}

export function navigate(page: string, id?: string | null, query?: Record<string, string | undefined>): void {
  window.location.hash = href(page, id, query);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(read);
  const update = useCallback(() => setRoute(read()), []);
  useEffect(() => {
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [update]);
  return route;
}
