import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListMessagesQueryKey,
  getListInitiativeQueryKey,
  getListSessionMembersQueryKey,
  getListSessionCharactersQueryKey,
  getListMapsQueryKey,
  getGetMapQueryKey
} from "@workspace/api-client-react";

const basePath = import.meta.env.BASE_URL;

export type NpcSuggestion = {
  sessionId: string;
  locationKeyword: string;
  npc: {
    name: string;
    race: string;
    role: string;
    challengeRating: string;
    abilityScores: {
      strength: number;
      dexterity: number;
      constitution: number;
      intelligence: number;
      wisdom: number;
      charisma: number;
    };
    inventory: string[];
    personality: string;
    background: string;
  };
};

export type SettlementImageReveal = {
  sessionId: string;
  imageUrl: string;
  name: string;
};

export function useSessionSocket(
  sessionId: string,
  options?: {
    onNpcSuggestion?: (suggestion: NpcSuggestion) => void;
    onSettlementImageReveal?: (reveal: SettlementImageReveal) => void;
  },
) {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const queryClient = useQueryClient();
  const onNpcSuggestionRef = useRef(options?.onNpcSuggestion);
  onNpcSuggestionRef.current = options?.onNpcSuggestion;
  const onSettlementImageRevealRef = useRef(options?.onSettlementImageReveal);
  onSettlementImageRevealRef.current = options?.onSettlementImageReveal;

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

    socket.on("map:update", (payload: { sessionId: string; mapId: string }) => {
      queryClient.invalidateQueries({ queryKey: getListMapsQueryKey(sessionId) });
      if (payload?.mapId) {
        queryClient.invalidateQueries({ queryKey: getGetMapQueryKey(payload.mapId) });
      }
    });

    socket.on("npc_suggestion", (payload: NpcSuggestion) => {
      onNpcSuggestionRef.current?.(payload);
    });

    socket.on("settlement:image_reveal", (payload: SettlementImageReveal) => {
      onSettlementImageRevealRef.current?.(payload);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [sessionId, queryClient]);

  return { isConnected };
}
