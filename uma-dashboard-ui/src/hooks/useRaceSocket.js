import { useEffect, useState } from "react";
import { getRaceSocketUrl } from "../api/raceApi";

export default function useRaceSocket({ roomId, userId, onRoomState }) {
  const [status, setStatus] = useState("closed");

  useEffect(() => {
    if (!roomId || !userId) {
      setStatus("closed");
      return undefined;
    }

    let socket;
    let reconnectTimer;
    let stopped = false;
    let retryCount = 0;

    const connect = () => {
      setStatus("connecting");
      socket = new WebSocket(getRaceSocketUrl(roomId, userId));

      socket.onopen = () => {
        retryCount = 0;
        setStatus("open");
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === "RACE_STATE" && message.room) {
            onRoomState(message.room);
          }
        } catch (error) {
          console.error("Race socket message error:", error);
        }
      };
      socket.onerror = () => setStatus("error");
      socket.onclose = () => {
        if (stopped) return;
        setStatus("reconnecting");
        // Exponential backoff (1.8s -> 15s cap) so a dead server is not hammered.
        const delay = Math.min(1800 * 2 ** retryCount, 15000);
        retryCount += 1;
        reconnectTimer = window.setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      stopped = true;
      window.clearTimeout(reconnectTimer);
      if (socket) socket.close();
      setStatus("closed");
    };
  }, [onRoomState, roomId, userId]);

  return { status };
}
