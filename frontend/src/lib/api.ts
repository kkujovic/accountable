// A small fetch wrapper for the JSON API under /api. Every request carries the access token
// (U5) and the browser's local date, which is "today" on the server (Concern 15).
import { currentAccessToken, reportRefused } from "./auth";

export class ApiError extends Error {
  status: number;
  /** Field name to message, from FastAPI's 422 detail list (G5). */
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface FastApiDetailItem {
  loc?: (string | number)[];
  msg?: string;
}

function cleanMessage(msg: string): string {
  // Pydantic prefixes custom messages with "Value error, ".
  return msg.replace(/^Value error, /, "");
}

export function parseError(status: number, body: unknown): ApiError {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail as FastApiDetailItem[]) {
      const field = item.loc?.[item.loc.length - 1];
      if (typeof field === "string" && item.msg && !(field in fieldErrors)) {
        fieldErrors[field] = cleanMessage(item.msg);
      }
    }
    const first = Object.values(fieldErrors)[0];
    return new ApiError(
      status,
      first ? "Some fields need attention" : "The request was refused",
      fieldErrors,
    );
  }
  if (typeof detail === "string") return new ApiError(status, detail);
  return new ApiError(
    status,
    status >= 500 ? "Something went wrong on the server" : "The request was refused",
  );
}

/** Today in the browser's time zone, as YYYY-MM-DD. */
export function localDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

async function requestHeaders(hasBody: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "X-Local-Date": localDate() };
  const token = await currentAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (hasBody) headers["Content-Type"] = "application/json";
  return headers;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await requestHeaders(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable's server. Is it running?");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.status === 401) reportRefused();
  if (!response.ok) throw parseError(response.status, data);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
