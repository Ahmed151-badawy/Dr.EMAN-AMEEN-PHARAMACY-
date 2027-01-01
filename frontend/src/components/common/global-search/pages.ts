import ar from "../../../i18n/areas/search.ar.json";
import en from "../../../i18n/areas/search.en.json";
import type { UserRole } from "../../../types";
import { NAV_ROLES } from "../../layout/navigation";

export type SearchPage = keyof typeof en.pages;

const PAGES = Object.keys(en.pages) as SearchPage[];

/** Pages this person may open whose name or description has the text, in either language; the first four when nothing is typed. */
export function matchPages(query: string, role: UserRole): SearchPage[] {
  const pages = PAGES.filter((page) => NAV_ROLES[page]?.includes(role) ?? true);
  if (!query) return pages.slice(0, 4);
  const text = query.toLowerCase();
  return pages.filter((page) =>
    [en.pages[page], ar.pages[page]].some(
      ({ title, description }) => title.toLowerCase().includes(text) || description.toLowerCase().includes(text)
    )
  );
}
