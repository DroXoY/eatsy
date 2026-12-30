import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/features/auth/authStore";

type EchoInstance = Echo<"reverb">;
type ConnectionListener = (connected: boolean) => void;

declare global {
  interface Window {
    Pusher?: typeof Pusher;
  }
}

let echoSingleton: EchoInstance | null = null;
let currentAuthToken: string | null = null;
let isConnected = false;
const listeners = new Set<ConnectionListener>();

function notifyConnection(next: boolean): void {
  if (isConnected === next) return;
  isConnected = next;
  for (const listener of listeners) {
    listener(next);
  }
}

function getReverbConfig() {
  const enabledEnv = import.meta.env.VITE_REVERB_ENABLED as string | undefined;
  if (enabledEnv === "false") {
    return null;
  }

  const isProd = import.meta.env.PROD;
  const hasWindow = typeof window !== "undefined";
  const isHttpsPage = hasWindow && window.location.protocol === "https:";

  const defaultHost = isProd && hasWindow ? window.location.hostname : "127.0.0.1";
  const defaultScheme = isProd ? (isHttpsPage ? "https" : "http") : "http";
  const defaultPort = isProd
    ? isHttpsPage
      ? 443
      : Number(hasWindow && window.location.port ? window.location.port : 80)
    : 6001;

  const key = (import.meta.env.VITE_REVERB_APP_KEY as string | undefined) || "eatsy-local-key";
  const host = (import.meta.env.VITE_REVERB_HOST as string | undefined) || defaultHost;
  const port = Number((import.meta.env.VITE_REVERB_PORT as string | undefined) || String(defaultPort));
  const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) || defaultScheme;

  return { key, host, port, scheme };
}

export function getEchoClient(): EchoInstance | null {
  if (typeof window === "undefined") return null;

  const config = getReverbConfig();
  if (!config) return null;

  const token = useAuthStore.getState().token;

  // Rebuild instance only if auth token changed so private channels receive latest Bearer token
  if (echoSingleton && currentAuthToken !== token) {
    echoSingleton.disconnect();
    echoSingleton = null;
    notifyConnection(false);
  }

  if (echoSingleton) {
    return echoSingleton;
  }

  window.Pusher = Pusher;
  currentAuthToken = token;

  try {
    const instance = new Echo({
      broadcaster: "reverb",
      key: config.key,
      wsHost: config.host,
      wsPort: config.port,
      wssPort: config.port,
      forceTLS: config.scheme === "https",
      enabledTransports: ["ws", "wss"],
      authEndpoint: "/api/broadcasting/auth",
      auth: {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    });

    const pusherConn = (
      instance.connector as unknown as {
        pusher?: {
          connection?: {
            bind: (event: string, cb: () => void) => void;
          };
        };
      }
    )?.pusher?.connection;

    if (pusherConn) {
      pusherConn.bind("connected", () => notifyConnection(true));
      pusherConn.bind("disconnected", () => notifyConnection(false));
      pusherConn.bind("unavailable", () => notifyConnection(false));
      pusherConn.bind("failed", () => notifyConnection(false));
      pusherConn.bind("error", () => notifyConnection(false));
    }

    echoSingleton = instance;
    return instance;
  } catch {
    notifyConnection(false);
    return null;
  }
}

export function resetEchoClient(): void {
  if (echoSingleton) {
    echoSingleton.disconnect();
    echoSingleton = null;
  }
  currentAuthToken = null;
  notifyConnection(false);
}

export function useRealtimeConnected(): boolean {
  const [connected, setConnected] = useState(isConnected);

  useEffect(() => {
    const listener: ConnectionListener = (next) => setConnected(next);
    listeners.add(listener);
    setConnected(isConnected);

    return () => {
      listeners.delete(listener);
    };
  }, []);

  return connected;
}
