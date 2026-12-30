import { apiRequest } from "@/services/apiClient";
import type { AuthSessionData, User, UserRole } from "@/shared/types/api";

export interface LoginPayload {
  identity: string;
  password: string;
  role?: UserRole;
}

export interface RegisterPayload {
  name: string;
  nim: string;
  username?: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
}

export interface UpdatePasswordPayload {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export const authApi = {
  login(payload: LoginPayload): Promise<AuthSessionData> {
    return apiRequest<AuthSessionData>("/auth/login", {
      method: "POST",
      body: payload,
      skipAuthRedirect: true,
    });
  },

  register(payload: RegisterPayload): Promise<AuthSessionData> {
    return apiRequest<AuthSessionData>("/auth/register", {
      method: "POST",
      body: payload,
      skipAuthRedirect: true,
    });
  },

  getMe(): Promise<User> {
    return apiRequest<User>("/auth/me");
  },

  updatePassword(payload: UpdatePasswordPayload): Promise<null> {
    return apiRequest<null>("/auth/password", {
      method: "PATCH",
      body: payload,
    });
  },

  logout(): Promise<null> {
    return apiRequest<null>("/auth/logout", {
      method: "POST",
      skipAuthRedirect: true,
    });
  },
};
