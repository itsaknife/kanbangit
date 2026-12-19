import axios, { isAxiosError, type AxiosRequestConfig } from "axios";
import { env } from "@/config/env";
import { clearAssistantRequests } from "@/utils/assistantRecovery";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type QueryValue = string | number | boolean | undefined | null;
type Query = Record<string, QueryValue>;

const client = axios.create({
  baseURL: env.apiUrl,
  // Gửi kèm cookie đăng nhập (httpOnly) tới backend
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

let sessionExpiration: Promise<void> | undefined;

async function expireSession(): Promise<void> {
  if (typeof window === "undefined" || window.location.pathname === "/login") return;
  sessionExpiration ??= (async () => {
    try {
      // Use the raw client to avoid recursively handling logout failures.
      await client.post("/auth/logout", undefined, { timeout: 5000 });
    } catch {
      // Navigate even when the backend cannot clear its cookie.
    } finally {
      // Full navigation also discards authenticated stores and socket connections.
      clearAssistantRequests();
      window.location.replace("/login?error=session_expired");
    }
  })();
  await sessionExpiration;
}

/** NestJS trả lỗi dạng { message: string | string[] }. */
function parseErrorMessage(data: unknown, fallback: string): string {
  const message = (data as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join(", ");
  if (typeof message === "string") return message;
  return fallback;
}

/** Bỏ các tham số rỗng để không gửi `?weekStart=` lên backend. */
function cleanQuery(query?: Query): Query | undefined {
  if (!query) return undefined;
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await client.request<T>(config);
    return response.data;
  } catch (error) {
    // Có phản hồi từ backend (401, 404, 500...): đổi thành ApiError để phần còn lại của app dùng thống nhất
    if (isAxiosError(error) && error.response) {
      const { status, statusText, data } = error.response;
      const code = (data as { code?: unknown } | null)?.code;
      const checkingInvitationSession =
        config.url === "/auth/me" &&
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/invitations/");
      if (status === 401 && config.url !== "/auth/logout" && !checkingInvitationSession)
        await expireSession();
      if (code === "GITHUB_REAUTH_REQUIRED" && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("kanbangit:github-reauth-required"));
      }
      throw new ApiError(
        status,
        parseErrorMessage(data, statusText || "common.requestFailed"),
        typeof code === "string" ? code : undefined,
      );
    }
    // Không có phản hồi (backend chưa chạy, mất mạng): giữ nguyên lỗi gốc
    throw error;
  }
}

/** Client gọi REST API của backend. Các service luôn gọi qua đây, không gọi axios trực tiếp. */
export const http = {
  blob: (path: string) => request<Blob>({ method: "GET", url: path, responseType: "blob" }),
  upload: <T>(path: string, body: FormData) =>
    request<T>({ method: "POST", url: path, data: body, headers: { "Content-Type": undefined } }),
  get: <T>(path: string, query?: Query) =>
    request<T>({ method: "GET", url: path, params: cleanQuery(query) }),
  post: <T>(path: string, body?: unknown, options?: { signal?: AbortSignal }) =>
    request<T>({ method: "POST", url: path, data: body, ...options }),
  put: <T>(path: string, body?: unknown) => request<T>({ method: "PUT", url: path, data: body }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>({ method: "PATCH", url: path, data: body }),
  delete: <T>(path: string, data?: unknown) => request<T>({ method: "DELETE", url: path, data }),
};
