import axios from "axios";
import { tokenStore } from "./tokenStore";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  employeeId: string | null;
  roles: string[];
  permissions: string[];
}

interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshRequest: Promise<AuthResponse> | null = null;

export const loginSession = async (email: string, password: string) => {
  const response = await authClient.post<AuthResponse>("/auth/login", {
    email,
    password,
  });
  tokenStore.set(response.data.accessToken);
  return response.data;
};

export const refreshSession = async () => {
  if (!refreshRequest) {
    refreshRequest = authClient
      .post<AuthResponse>("/auth/refresh")
      .then((response) => {
        tokenStore.set(response.data.accessToken);
        return response.data;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
};

export const logoutSession = async () => {
  try {
    await authClient.post("/auth/logout");
  } finally {
    tokenStore.clear();
  }
};

export const hasPermission = (
  user: AuthUser | null,
  permissions: string[],
) =>
  !permissions.length ||
  Boolean(
    user?.permissions.some((permission) => permissions.includes(permission)),
  );
