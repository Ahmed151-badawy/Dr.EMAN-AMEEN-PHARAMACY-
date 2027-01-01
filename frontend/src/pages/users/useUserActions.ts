import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../i18n/i18nContext";
import { ApiError } from "../../services/api/client";
import { UserCreatePayload, UserUpdatePayload, usersApi } from "../../services/api/users";

function useUserMutation<T>(run: (input: T) => Promise<unknown>, doneKey: string, onDone?: () => void) {
  const { t } = useI18n();
  const { success, error } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      success(t(doneKey));
      queryClient.invalidateQueries({ queryKey: ["users"] });
      onDone?.();
    },
    onError: (e) => error(e.message),
  });
}

export function useCreateUser(onDone: () => void) {
  const { t } = useI18n();
  return useUserMutation(
    (payload: UserCreatePayload) =>
      usersApi.create(payload).catch((e) => {
        // The server answers 400 here only for a name already in use
        throw e instanceof ApiError && e.status === 400 ? new Error(t("users.duplicateUsername")) : e;
      }),
    "users.createSuccess",
    onDone
  );
}

export const useUpdateUser = (onDone?: () => void) =>
  useUserMutation(
    ({ id, changes }: { id: string; changes: UserUpdatePayload }) => usersApi.update(id, changes),
    "users.updateSuccess",
    onDone
  );

export const useDeleteUser = (onDone: () => void) =>
  useUserMutation((id: string) => usersApi.delete(id, true), "users.deleteSuccess", onDone);
