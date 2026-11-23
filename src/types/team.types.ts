export interface Team {
  id: string;
  name: string;
  description: string | null;
  members: { repositoryMemberId: string }[];
}
export interface TeamPayload {
  name: string;
  description?: string;
}
