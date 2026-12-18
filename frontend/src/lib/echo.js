import Echo from "laravel-echo";
import pusher from "pusher-js";
import api from "./axios";

let echoInstance = null;

export function getEcho() {
  if (echoInstance) return echoInstance;

  window.Pusher = pusher;

  echoInstance = new Echo({
    broadcaster: "pusher",
    key: import.meta.env.VITE_PUSHER_APP_KEY,
    cluster: import.meta.env.VITE_PUSHER_APP_CLUSTER,
    forceTLS: true,
    encrypted: true,
    authorizer: (channel) => ({
      authorize: (socketId, callback) => {
        api
          .post("/broadcasting/auth", {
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

if (typeof window !== "undefined") {
  Object.defineProperty(window, "qiwEcho", {
    get: () => echoInstance,
  });
}
