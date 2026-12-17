import { useEffect } from 'react';
import { useAuth } from '../features/auth/AuthContext';
import { getEcho } from '../lib/echo';

export function useOrderRealtime(orderCode, onOrderChanged) {
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.id || !orderCode) return undefined;

    const channel = getEcho().private(`user.${user.id}`);
    const handleOrderChanged = (event) => {
      if (event.order_code === orderCode) onOrderChanged();
    };

    channel.listen('.OrderStatusChanged', handleOrderChanged);
    channel.listen('.OrderProofUploaded', handleOrderChanged);

    return () => {
      channel.stopListening('.OrderStatusChanged', handleOrderChanged);
      channel.stopListening('.OrderProofUploaded', handleOrderChanged);
    };
  }, [orderCode, onOrderChanged, user?.id]);
}
