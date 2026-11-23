export interface GithubInvitation {
  id: number;
  login: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface GithubInviteResult {
  status: "INVITED" | "ALREADY_MEMBER";
  invitation: GithubInvitation | null;
}
