import axios from "axios";

export interface ApiResponseEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors: Array<{ field: string; message: string }> | null;
}

export const apiClient = axios.create({
  baseURL: "/api/v1",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Response interceptor to extract data and normalize errors
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      "An unexpected error occurred";
    const errors = error.response?.data?.errors || null;
    const err = new Error(message) as Error & {
      errors?: Array<{ field: string; message: string }> | null;
      statusCode?: number;
    };
    err.errors = errors;
    err.statusCode = error.response?.status || 500;
    return Promise.reject(err);
  }
);
