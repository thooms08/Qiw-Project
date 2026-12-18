import { useCallback, useEffect, useState } from "react";
import api from "../lib/axios";
import { getEcho } from "../lib/echo";
import { useAuth } from "../features/auth/AuthContext";

export function useOrderUnread() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!user || (user.role !== "partner" && user.role !== "customer")) return;

    const isPartner = user.role === "partner";
    const endpoint = isPartner
      ? "/partner/orders?tab=new&page=1"
      : "/orders?tab=pending&page=1";

    api
      .get(endpoint)
      .then(({ data }) => {
        const count = isPartner
          ? (data?.counts?.new ?? data?.meta?.total ?? data?.data?.length ?? 0)
          : (data?.counts?.pending ??
            data?.meta?.total ??
            data?.data?.length ??
            0);
        setUnread(Number(count) || 0);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user?.id || (user.role !== "partner" && user.role !== "customer")) {
      setUnread(0);
      return undefined;
    }

    refresh();

    let channel = null;
    let pusherConn = null;
    const onOrderEvent = () => refresh();

    try {
      const echo = getEcho();
      if (echo) {
        channel = echo.private(`user.${user.id}`);
        channel.listen(".NewOrderReceived", onOrderEvent);
        channel.listen(".OrderStatusChanged", onOrderEvent);

        pusherConn = echo.connector?.pusher?.connection;
        pusherConn?.bind("connected", onOrderEvent);
      }
    } catch {}

    const onOnline = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const onLocalOrderChange = () => refresh();

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("qiw:order-changed", onLocalOrderChange);

    const timer = window.setInterval(refresh, 60_000);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("qiw:order-changed", onLocalOrderChange);
      channel?.stopListening(".NewOrderReceived", onOrderEvent);
      channel?.stopListening(".OrderStatusChanged", onOrderEvent);
      pusherConn?.unbind("connected", onOrderEvent);
    };
  }, [user?.id, user?.role, refresh]);

  return { unread, refresh };
}
