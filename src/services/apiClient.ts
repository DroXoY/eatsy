import type { ApiErrorResponse, ApiSuccessResponse } from "@/shared/types/api";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api/v1";

export class ApiError extends Error {
  public readonly status: number;
  public readonly errorCode?: string;
  public readonly errors?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    errorCode?: string,
    errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
    this.errors = errors;
  }
}

type TokenGetter = () => string | null;
type UnauthorizedHandler = () => void;

let getToken: TokenGetter = () => null;
let onUnauthorized: UnauthorizedHandler = () => {};

export function configureApiClient(
  tokenGetter: TokenGetter,
  unauthorizedHandler: UnauthorizedHandler,
): void {
  getToken = tokenGetter;
  onUnauthorized = unauthorizedHandler;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  skipAuthRedirect?: boolean;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = `${API_BASE_URL.replace(/\/$/, "")}${normalizedPath}`;
  if (!query) return base;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, headers = {}, skipAuthRedirect = false } = options;
  const token = getToken();
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...headers,
  };

  if (!isFormData && body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers: finalHeaders,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      onUnauthorized();
    }

    const errPayload = parsed as Partial<ApiErrorResponse> | null;
    const message =
      errPayload?.message ||
      (response.status === 401
        ? "Sesi kamu telah berakhir. Silakan masuk kembali."
        : "Terjadi kesalahan saat menghubungi server.");

    throw new ApiError(message, response.status, errPayload?.error_code, errPayload?.errors);
  }

  const successPayload = parsed as ApiSuccessResponse<T> | null;
  if (!successPayload || successPayload.success !== true) {
    throw new ApiError("Format respons server tidak valid.", response.status);
  }

  return successPayload.data;
}
