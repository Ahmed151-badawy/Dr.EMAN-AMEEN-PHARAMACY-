import { useEffect, useState } from "react";

/** State that survives a page refresh. Pass the user's id in the key: several people share a till. */
export function useStored<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : (JSON.parse(saved) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage is full or blocked: the screen still works, it just forgets on refresh
    }
  }, [key, value]);
  return [value, setValue];
}
