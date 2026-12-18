export interface Repository {
  displayName?: string;
  providerType: "GITHUB" | "KANBANGIT";
  id: string;
  githubId: string | null;
  name: string;
  owner: string | null;
  /** Dạng "owner/name", ví dụ "huytran/my-project". */
  fullName: string;
  description: string | null;
  isPrivate: boolean | null;
  /** Đã được kết nối vào hệ thống (đã đồng bộ issue + đăng ký webhook) hay chưa. */
  isConnected: boolean;
  openIssuesCount: number;
  /** Quyền Owner nội bộ KanbanGit, độc lập với quyền quản trị trên GitHub. */
  canManage: boolean;
  currentMemberId?: string;
  canDeleteIssues?: boolean;
  githubSyncEnabled?: boolean;
  aiDuplicateDetectionEnabled?: boolean;
  aiAssistantEnabled?: boolean;
}

export interface AvailableRepository {
  githubId: string;
  fullName: string;
  canManage: boolean;
  isPrivate: boolean;
}

export interface CreateRepositoryPayload {
  name: string;
  description?: string;
  visibility: "PUBLIC" | "PRIVATE";
  providerType?: "GITHUB" | "KANBANGIT";
}

export interface IssueDeletePermissionChange {
  memberId: string;
  canDeleteIssues: boolean;
}
export interface RepositoryMember {
  canDeleteIssues?: boolean;
  id: string;
  repositoryId: string;
  githubUserId: string | null;
  login: string;
  displayName?: string | null;
  email?: string | null;
  avatarUrl: string | null;
  userId: string | null;
  role: "OWNER" | "MEMBER";
  githubPermission: "ADMIN" | "MAINTAIN" | "WRITE" | "TRIAGE" | "READ" | "UNKNOWN";
  isActive: boolean;
}
