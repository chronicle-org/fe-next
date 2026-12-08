"use client";

import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState, useEffect, useRef } from "react";
import { socket } from "@/socket";
import { useUserStore } from "@/lib/stores/user.store";
import { useStore } from "zustand";
import { getNotifications, TNotificationItem } from "@/lib/api/notification";
import { useNotificationStore } from "@/lib/stores/notification.store";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <SocketProvider>{children}</SocketProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

function SocketProvider({ children }: { children: React.ReactNode }) {
  const user = useStore(useUserStore, (s) => s.user);
  const setUser = useStore(useUserStore, (s) => s.setUser);
  const setNotifications = useStore(useNotificationStore, (s) => s.setNotifications);
  const clearNotifications = useStore(useNotificationStore, (s) => s.clearNotifications);
  const queryClient = useQueryClient();
  const previousUserId = useRef(user?.id);

  // Drop the previous account's notifications whenever the user logs out or switches
  useEffect(() => {
    if (previousUserId.current === user?.id) return;
    previousUserId.current = user?.id;
    clearNotifications();
    queryClient.removeQueries({
      queryKey: ["notifications"],
      predicate: (query) => query.queryKey[1] !== user?.id,
    });
  }, [user?.id, clearNotifications, queryClient]);

  useEffect(() => {
    function onConnect() {
      console.log("✅ WebSocket connected:", socket.id);
    }

    function onDisconnect() {
      console.log("❌ WebSocket disconnected");
    }

    function onTokenVerified(data: { valid: boolean }) {
      if (!data.valid) {
        console.warn("⚠️ Token invalid/expired, logging out...");
        setUser(null);
        socket.disconnect();
      }
    }

    async function onNotification(notification: TNotificationItem | null) {
      if (!notification?.id) return;
      // Older APIs push the bare row without the actor/post the bell renders;
      // swap in the full item from the list endpoint so nothing reads
      // `actor.name` off undefined (which crashed the whole page).
      let item = notification;
      if (!item.actor) {
        try {
          const res = await getNotifications({ page: 1, limit: 6 });
          const content = res.data.content as unknown;
          const list = (
            Array.isArray(content)
              ? content
              : (content as { data?: TNotificationItem[] } | undefined)?.data
          ) as TNotificationItem[] | undefined;
          const full = (list || []).find(
            (n) => n.id === notification.id,
          );
          if (full) item = full;
        } catch {
          // Keep the bare item; the bell renders it with fallbacks.
        }
      }
      const current = useNotificationStore.getState().notifications;
      setNotifications([item, ...current.filter((n) => n.id !== item.id)]);
    }

    // Only connect if user is logged in
    if (user) {
      socket.on("connect", onConnect);
      socket.on("disconnect", onDisconnect);
      socket.on("token-verified", onTokenVerified);
      socket.on("notification", onNotification);

      if (!socket.connected) {
        socket.connect();
      }

      // Periodically verify token (every 5 minutes, matching backend validation interval)
      const tokenVerificationInterval = setInterval(
        () => {
          if (socket.connected) {
            socket.emit("verify-token");
          }
        },
        5 * 60 * 1000,
      ); // 5 minutes

      return () => {
        clearInterval(tokenVerificationInterval);
        socket.off("connect", onConnect);
        socket.off("disconnect", onDisconnect);
        socket.off("token-verified", onTokenVerified);
        socket.off("notification", onNotification);
      };
    } else {
      // Disconnect if user logs out
      if (socket.connected) {
        socket.disconnect();
      }
    }
  }, [user, setUser, setNotifications]);

  return children;
}
