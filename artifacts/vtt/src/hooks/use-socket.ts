import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListMessagesQueryKey,
  getListInitiativeQueryKey,
  getListSessionMembersQueryKey,
  getListSessionCharactersQueryKey
} from "@workspace/api-client-react";

const basePath = import.meta.env.BASE_URL;

export function useSessionSocket(sessionId: string) {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!sessionId) return;

    const socket = io(window.location.origin, {
      path: `${basePath}api/socket.io`,
      withCredentials: true,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setIsConnected(true);
      socket.emit("session:join", sessionId);
    });

    socket.on("disconnect", () => {
      setIsConnected(false);
    });

    socket.on("message:new", (msg) => {
      queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(sessionId) });
    });

    socket.on("initiative:update", (entries) => {
      queryClient.invalidateQueries({ queryKey: getListInitiativeQueryKey(sessionId) });
    });

    socket.on("members:update", () => {
      queryClient.invalidateQueries({ queryKey: getListSessionMembersQueryKey(sessionId) });
      queryClient.invalidateQueries({ queryKey: getListSessionCharactersQueryKey(sessionId) });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [sessionId, queryClient]);

  return { isConnected };
}
