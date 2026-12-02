import Echo from 'laravel-echo';
import pusher from 'pusher-js';
import api from './axios';

/**
 * Laravel Echo global (dipakai Customer & Mitra).
 * Private channel diotorisasi lewat /api/broadcasting/auth dengan
 * Bearer token yang sama seperti request API lain.
 */

let echoInstance = null;

export function getEcho() {
  if (echoInstance) return echoInstance;

  window.Pusher = pusher;

  echoInstance = new Echo({
    broadcaster: 'pusher',
    key: import.meta.env.VITE_PUSHER_APP_KEY,
    cluster: import.meta.env.VITE_PUSHER_APP_CLUSTER,
    forceTLS: true,
    encrypted: true,
    // Otorisasi channel lewat API backend dengan Bearer token
    authorizer: (channel) => ({
      authorize: (socketId, callback) => {
        api
          .post('/broadcasting/auth', {
            socket_id: socketId,
            channel_name: channel.name,
          })
          .then((response) => callback(false, response.data))
          .catch((error) => callback(true, error));
      },
    }),
  });

  return echoInstance;
}

// Debug helper (dipakai konsol browser & pengujian e2e)
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'qiwEcho', {
    get: () => echoInstance,
  });
}
