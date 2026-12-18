import { useCallback, useEffect, useState } from "react";
import { getUnreadCountRequest } from "../features/chat/api";
import { getEcho } from "../lib/echo";
import { useAuth } from "../features/auth/AuthContext";

export function useChatUnread() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    getUnreadCountRequest()
      .then((count) => setUnread(count))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    refresh();

    const echo = getEcho();
    const channel = echo.private(`user.${user.id}`);
    const onUpdated = () => refresh();
    channel.listen(".ConversationUpdated", onUpdated);

    return () => {
      channel.stopListening(".ConversationUpdated", onUpdated);
    };
  }, [user?.id, refresh]);

  return { unread, refresh };
}
