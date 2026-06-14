import type { Server as HttpServer } from "http";
import type { IncomingMessage } from "http";
import { Server } from "socket.io";
import { authenticateRequest, clerkClient } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import { logger } from "./logger";
import { getClerkProxyHost } from "../middlewares/clerkProxyMiddleware";
import { isSessionMember } from "./dnd/sessionService";

let io: Server | null = null;

async function authenticateSocket(
  req: IncomingMessage,
): Promise<string | null> {
  try {
    const requestState = await authenticateRequest({
      clerkClient,
      request: req as never,
      options: {
        publishableKey: publishableKeyFromHost(
          getClerkProxyHost(req) ?? "",
          process.env.CLERK_PUBLISHABLE_KEY,
        ),
      },
    });
    const auth = requestState.toAuth();
    return auth?.userId ?? null;
  } catch (err) {
    logger.warn({ err }, "Socket authentication failed");
    return null;
  }
}

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    path: "/api/socket.io",
    cors: { origin: true, credentials: true },
  });

  io.use(async (socket, next) => {
    const userId = await authenticateSocket(socket.request);
    if (!userId) {
      next(new Error("unauthorized"));
      return;
    }
    socket.data.userId = userId;
    next();
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;
    socket.join(`user:${userId}`);

    socket.on("session:join", async (sessionId: unknown) => {
      if (typeof sessionId !== "string" || !sessionId) return;
      if (await isSessionMember(sessionId, userId)) {
        socket.join(`session:${sessionId}`);
      }
    });

    socket.on("session:leave", (sessionId: unknown) => {
      if (typeof sessionId === "string" && sessionId) {
        socket.leave(`session:${sessionId}`);
      }
    });
  });

  logger.info("Socket.io server initialized");
  return io;
}

export function emitToSession(
  sessionId: string,
  event: string,
  payload: unknown,
): void {
  io?.to(`session:${sessionId}`).emit(event, payload);
}

export function emitToUser(
  userId: string,
  event: string,
  payload: unknown,
): void {
  io?.to(`user:${userId}`).emit(event, payload);
}
