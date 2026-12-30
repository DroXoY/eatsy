import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import { playOrderReadyChime } from "@/features/kds/kdsAudio";
import { notificationApi } from "@/services/notificationApi";
import { useToastStore } from "@/shared/components/toastStore";

export type BrowserNotificationPermission = "default" | "granted" | "denied" | "unsupported";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: () => [...notificationKeys.all, "list"] as const,
};

function getInitialPermission(): BrowserNotificationPermission {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

export function useInAppNotifications() {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: notificationKeys.list(),
    queryFn: () => notificationApi.listNotifications(30),
    enabled: Boolean(user),
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => notificationApi.markAsRead(notificationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useOrderNotifications() {
  const pushToast = useToastStore((state) => state.push);
  const queryClient = useQueryClient();
  const [permission, setPermission] = useState<BrowserNotificationPermission>(getInitialPermission);
  const announcedKeysRef = useRef<Set<string>>(new Set());

  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      setPermission("unsupported");
      pushToast(
        "Browser ini belum mendukung notifikasi sistem. Notifikasi tetap tampil di dalam aplikasi dengan suara.",
        "info",
      );
      return "unsupported" as const;
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        playOrderReadyChime();
        pushToast(
          "Notifikasi browser aktif! Kamu akan diberi tahu saat pesanan siap diambil.",
          "success",
        );
      } else if (result === "denied") {
        pushToast(
          "Izin notifikasi browser ditolak. Tenang, EatSy otomatis memakai banner & suara in-app.",
          "info",
        );
      }
      return result;
    } catch {
      setPermission("unsupported");
      return "unsupported" as const;
    }
  }, [pushToast]);

  const notifyOrderReady = useCallback(
    (payload: {
      tenantOrderId: number;
      tenantName: string;
      pickupCode: string;
      orderCode: string;
    }) => {
      const dedupeKey = `${payload.tenantOrderId}:${payload.pickupCode}:ready`;
      if (announcedKeysRef.current.has(dedupeKey)) {
        return;
      }
      announcedKeysRef.current.add(dedupeKey);

      const title = `Pesanan ${payload.tenantName} siap diambil!`;
      const body = `Tunjukkan kode ${payload.pickupCode} di konter ${payload.tenantName}.`;

      playOrderReadyChime();
      pushToast(`${title} Kode ambil: ${payload.pickupCode}`, "success");
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

      if (
        typeof window !== "undefined" &&
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        try {
          const browserNotif = new Notification(title, {
            body,
            tag: `eatsy-ready-${payload.tenantOrderId}`,
            icon: "/icons/icon-192.png",
          });
          browserNotif.onclick = () => {
            window.focus();
            browserNotif.close();
          };
        } catch {
          // Fallback in-app toast & audio chime sudah aktif
        }
      }
    },
    [pushToast, queryClient],
  );

  return {
    permission,
    isSupported: permission !== "unsupported",
    requestPermission,
    notifyOrderReady,
  };
}
