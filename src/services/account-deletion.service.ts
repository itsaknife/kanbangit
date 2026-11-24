import { http } from "./http";
import type { AccountDeletionProject, DeleteAccountPayload } from "@/types/account-deletion.types";
export const accountDeletionService = {
  plan: () => http.get<AccountDeletionProject[]>("/users/me/deletion-plan"),
  remove: (payload: DeleteAccountPayload) => http.delete<{ deleted: true }>("/users/me", payload),
};
