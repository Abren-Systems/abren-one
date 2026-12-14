/**
 * Typed API Client for Abren One.
 *
 * Implements conventions defined in `docs/engineering/frontend-conventions.md`:
 * - Session authentication (same-origin cookies)
 * - Auto-injects X-CSRFToken on mutating requests (POST, PUT, PATCH, DELETE)
 * - Auto-injects X-Organization-ID when an active tenant is selected
 */

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(^|;\\s*)(${name})=([^;]*)`));
  return match ? decodeURIComponent(match[3]) : null;
}

let activeOrganizationId: string | null = null;

export function setActiveOrganizationId(orgId: string | null): void {
  activeOrganizationId = orgId;
}

export function getActiveOrganizationId(): string | null {
  return activeOrganizationId;
}

export function buildQueryString(params?: object): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export interface ApiErrorDetail {
  field: string;
  message: string;
  code: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractErrorCode(data: unknown): string | null {
  if (isRecord(data) && typeof data.code === "string") {
    return data.code;
  }
  return null;
}

function extractErrorDetails(data: unknown): ApiErrorDetail[] {
  if (!isRecord(data)) return [];
  if (Array.isArray(data.details)) {
    const details: ApiErrorDetail[] = [];
    for (const item of data.details) {
      if (isRecord(item) && typeof item.message === "string") {
        details.push({
          field: typeof item.field === "string" ? item.field : "non_field_errors",
          message: item.message,
          code: typeof item.code === "string" ? item.code : "invalid",
        });
      }
    }
    return details;
  }

  const fallback: ApiErrorDetail[] = [];
  for (const [key, val] of Object.entries(data)) {
    if (typeof val === "string" && ["detail", "error", "message", "code"].includes(key)) continue;
    if (Array.isArray(val) && typeof val[0] === "string") {
      fallback.push({ field: key, message: val[0], code: "invalid" });
    } else if (typeof val === "string") {
      fallback.push({ field: key, message: val, code: "invalid" });
    }
  }
  return fallback;
}

function extractErrorMessage(data: unknown, status: number): string {
  if (!data) return `API Error ${status}`;
  if (typeof data === "string") return data;
  if (isRecord(data)) {
    if (typeof data.message === "string") return data.message;
    if (typeof data.detail === "string") return data.detail;
    if (typeof data.error === "string") return data.error;
    for (const key of Object.keys(data)) {
      const val = data[key];
      if (Array.isArray(val) && typeof val[0] === "string") {
        return `${key}: ${val[0]}`;
      }
      if (typeof val === "string") {
        return `${key}: ${val}`;
      }
    }
  }
  return `API Error ${status}`;
}

export class ApiError extends Error {
  public readonly code: string | null;
  public readonly details: ApiErrorDetail[];

  constructor(
    public status: number,
    public data: unknown,
    message?: string
  ) {
    super(message || extractErrorMessage(data, status));
    this.name = "ApiError";
    this.code = extractErrorCode(data);
    this.details = extractErrorDetails(data);
  }

  get fieldErrors(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const item of this.details) {
      if (item.field && !(item.field in map)) {
        map[item.field] = item.message;
      }
    }
    return map;
  }
}

export function parseApiError(
  err: unknown,
  fallback: string
): { message: string; fieldErrors: Record<string, string> } {
  if (err instanceof ApiError) {
    return {
      message: err.message || fallback,
      fieldErrors: err.fieldErrors,
    };
  }
  if (err && typeof err === "object") {
    const e = err as { data?: { message?: string; detail?: string; error?: string }; message?: string };
    const message = e.data?.message || e.data?.detail || e.data?.error || e.message || fallback;
    const fieldErrors: Record<string, string> = {};
    for (const item of extractErrorDetails(e.data)) {
      if (item.field && !(item.field in fieldErrors)) {
        fieldErrors[item.field] = item.message;
      }
    }
    return { message, fieldErrors };
  }
  return { message: fallback, fieldErrors: {} };
}

export async function ensureCsrfToken(): Promise<string> {
  let token = getCookie("csrftoken");
  if (!token) {
    try {
      const res = await fetch("/api/v1/auth/csrf/", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        token = data.csrfToken;
      }
    } catch {
      // ignore network errors, proceed with existing or blank
    }
  }
  return token || "";
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});

  // Content-Type default
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  // Tenant header
  if (activeOrganizationId && !headers.has("X-Organization-ID")) {
    headers.set("X-Organization-ID", activeOrganizationId);
  }

  // CSRF token on mutating requests
  const method = (options.method || "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken && !headers.has("X-CSRFToken")) {
      headers.set("X-CSRFToken", csrfToken);
    }
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  if (response.status === 204) {
    return {} as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }

  return data as T;
}

export const api = {
  get<T>(endpoint: string, headers?: HeadersInit): Promise<T> {
    return request<T>(endpoint, { method: "GET", headers });
  },

  post<T>(endpoint: string, body?: unknown, headers?: HeadersInit): Promise<T> {
    return request<T>(endpoint, {
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
  },

  put<T>(endpoint: string, body?: unknown, headers?: HeadersInit): Promise<T> {
    return request<T>(endpoint, {
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
  },

  patch<T>(endpoint: string, body?: unknown, headers?: HeadersInit): Promise<T> {
    return request<T>(endpoint, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
  },

  delete<T>(endpoint: string, headers?: HeadersInit): Promise<T> {
    return request<T>(endpoint, { method: "DELETE", headers });
  },
};
