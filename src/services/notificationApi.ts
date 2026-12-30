import { apiRequest } from "@/services/apiClient";
import type { InAppNotification, NotificationsListData } from "@/shared/types/api";

export const notificationApi = {
  listNotifications(limit: number = 30): Promise<NotificationsListData> {
    return apiRequest<NotificationsListData>("/notifications", {
      query: { limit },
    });
  },

  markAsRead(notificationId: string): Promise<InAppNotification> {
    return apiRequest<InAppNotification>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
      {
        method: "PATCH",
      },
    );
  },

  markAllAsRead(): Promise<{ marked_count: number }> {
    return apiRequest<{ marked_count: number }>("/notifications/read-all", {
      method: "PATCH",
    });
  },
};
