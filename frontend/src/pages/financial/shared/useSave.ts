import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../context/ToastContext";

interface SaveOptions<T, R> {
  run: (input: T) => Promise<R>;
  message: string;
  /** First part of every query key that must be read again */
  refresh: string[];
  onSaved?: (result: R) => void;
  errorText?: (err: Error) => string;
}

/** Send a change, tell the user how it went and reload what it touched. */
export function useSave<T, R>({ run, message, refresh, onSaved, errorText }: SaveOptions<T, R>) {
  const { success, error } = useToast();
  const queryClient = useQueryClient();
  return useMutation<R, Error, T>({
    mutationFn: run,
    onSuccess: (result) => {
      success(message);
      refresh.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      onSaved?.(result);
    },
    onError: (err) => error(errorText ? errorText(err) : err.message),
  });
}
