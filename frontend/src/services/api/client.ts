/**
 * Centralized API Client for Dr. Eman Ameen Pharmacy.
 * Handles base URL, auth token header injection, JSON parsing, and error extraction.
 */

import { toArabic } from "./arabicMessages";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";
const TOKEN_STORAGE_KEY = "pharmacy_auth_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function removeStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

const arabic = () => document.documentElement.lang === "ar";

export class ApiError extends Error {
  status: number;
  data: any;

  /** Machine-readable reason, e.g. "discount_needs_approval" */
  get code(): string | undefined {
    return this.data?.detail?.code;
  }

  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
    this.name = "ApiError";
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | null | undefined>;
  formData?: boolean;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { params, formData, headers: customHeaders, ...fetchOptions } = options;

  let url = `${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes("?") ? "&" : "?") + queryString;
    }
  }

  const token = getStoredToken();
  const headers = new Headers(customHeaders);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (!formData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, { ...fetchOptions, headers });
  } catch {
    throw new ApiError(0, arabic() ? "تعذر الاتصال بخادم الصيدلية." : "Unable to connect to pharmacy server.");
  }

  if (response.status === 401) {
    removeStoredToken();
    window.dispatchEvent(new CustomEvent("pharmacy:unauthorized"));
  }

  if (response.status === 204) {
    return null as T;
  }

  let data: any = null;
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    let errorMessage = arabic() ? "حدث خطأ. حاول مرة أخرى." : "Something went wrong. Please try again.";
    if (data && typeof data === "object" && "detail" in data) {
      const detail = data.detail;
      if (detail && typeof detail === "object" && !Array.isArray(detail)) {
        const text = arabic() ? detail.message_ar : detail.message_en;
        if (text) errorMessage = [text, ...(detail.errors ?? [])].join("\n");
      }
      if (typeof data.detail === "string") {
        errorMessage = arabic() ? toArabic(data.detail) : data.detail;
      } else if (Array.isArray(data.detail) && data.detail[0]?.msg) {
        errorMessage = `${data.detail[0].loc.join(".")}: ${data.detail[0].msg}`;
      }
    } else if (typeof data === "string" && data.length > 0 && response.status < 500) {
      errorMessage = data;
    }
    throw new ApiError(response.status, errorMessage, data);
  }

  return data as T;
}
