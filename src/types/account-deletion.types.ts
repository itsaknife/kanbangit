export interface AccountDeletionProject {
  id: string;
  name: string;
  successors: { id: string; name: string }[];
}
export interface AccountDeletionDecision {
  projectId: string;
  action: "TRANSFER" | "DELETE";
  successorId?: string;
  projectName?: string;
}
export interface DeleteAccountPayload {
  confirmation: string;
  projects: AccountDeletionDecision[];
}
