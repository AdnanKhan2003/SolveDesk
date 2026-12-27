import axios from "axios";

export interface ApiResponseEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors: Array<{ field: string; message: string }> | null;
}

export interface ApiRequestError extends Error {
  errors?: Array<{ field: string; message: string }> | null;
  statusCode?: number;
  isNetworkError?: boolean;
}

export const apiClient = axios.create({
  baseURL: "/api/v1",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status: number | undefined = error.response?.status;
    const isNetworkError = status === undefined;
    const message = isNetworkError
      ? "You're offline or the server can't be reached."
      : error.response?.data?.message ||
        error.message ||
        "An unexpected error occurred";
    const errors = error.response?.data?.errors || null;
    const err = new Error(message) as ApiRequestError;
    err.errors = errors;
    err.statusCode = status ?? 0;
    err.isNetworkError = isNetworkError;
    return Promise.reject(err);
  }
);
