import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import { ApiError, configureApiClient } from "@/services/apiClient";
import { authApi } from "@/services/authApi";
import { resetEchoClient } from "@/services/echoClient";
import { ToastContainer } from "@/shared/components/ToastContainer";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

configureApiClient(
  () => useAuthStore.getState().token,
  () => {
    resetEchoClient();
    useAuthStore.getState().clearSession();
  },
);

function SessionBootstrapper() {
  const token = useAuthStore((state) => state.token);
  const hydrated = useAuthStore((state) => state.hydrated);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);

  useEffect(() => {
    if (!hydrated || !token) return;

    let active = true;
    authApi
      .getMe()
      .then((user) => {
        if (active) setUser(user);
      })
      .catch((error: unknown) => {
        if (active && error instanceof ApiError && error.status === 401) {
          clearSession();
        }
      });

    return () => {
      active = false;
    };
  }, [hydrated, token, setUser, clearSession]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionBootstrapper />
      {children}
      <ToastContainer />
    </QueryClientProvider>
  );
}
