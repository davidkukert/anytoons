import { Elysia, t } from "elysia";
import { db, episodes, eq, watchParties } from "@anytoons/db";
import type {
  WatchPartyChatMessageDTO,
  WatchPartyParticipantDTO,
} from "@anytoons/shared";
import { getOptionalAuth, resolveProfile } from "../middleware/auth";

interface PartySocketLike {
  id: string;
  send: (data: string) => unknown;
}

interface LiveParticipant extends WatchPartyParticipantDTO {
  socket: PartySocketLike;
}

interface LivePartyRoom {
  roomCode: string;
  episodeId: string;
  hostProfileId: string;
  isPlaying: boolean;
  currentTimeSeconds: number;
  participants: Map<string, LiveParticipant>;
  messages: WatchPartyChatMessageDTO[];
}

const liveRooms = new Map<string, LivePartyRoom>();

function generateRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function serializeParticipants(room: LivePartyRoom): WatchPartyParticipantDTO[] {
  const unique = new Map<string, WatchPartyParticipantDTO>();
  for (const p of room.participants.values()) {
    unique.set(p.profileId, {
      profileId: p.profileId,
      name: p.name,
      avatarUrl: p.avatarUrl,
      isHost: p.profileId === room.hostProfileId,
    });
  }
  return [...unique.values()];
}

function broadcast(room: LivePartyRoom, payload: Record<string, unknown>, excludeSocketId?: string) {
  const text = JSON.stringify(payload);
  for (const [sockId, member] of room.participants.entries()) {
    if (excludeSocketId && sockId === excludeSocketId) continue;
    try {
      member.socket.send(text);
    } catch {
      // Ignore closed sockets; close handler cleans them up
    }
  }
}

async function getOrHydrateRoom(roomCode: string): Promise<LivePartyRoom | null> {
  const normalized = roomCode.trim().toUpperCase();
  const cached = liveRooms.get(normalized);
  if (cached) return cached;

  const dbRoom = await db.query.watchParties.findFirst({
    where: eq(watchParties.roomCode, normalized),
  });
  if (!dbRoom) return null;
  if (dbRoom.expiresAt.getTime() < Date.now()) return null;

  const hydrated: LivePartyRoom = {
    roomCode: dbRoom.roomCode,
    episodeId: dbRoom.episodeId,
    hostProfileId: dbRoom.hostProfileId,
    isPlaying: dbRoom.isPlaying,
    currentTimeSeconds: dbRoom.currentTimeSeconds,
    participants: new Map(),
    messages: [],
  };
  liveRooms.set(normalized, hydrated);
  return hydrated;
}

export const partyRoutes = new Elysia()
  .post(
    "/api/party",
    async ({ request, body, set }) => {
      const authCtx = await getOptionalAuth(request);
      if (!authCtx) {
        set.status = 401;
        return { error: "Faça login para criar uma sala Watch Party." };
      }

      const activeProfile = await resolveProfile(request, authCtx.user.id);
      if (!activeProfile) {
        set.status = 400;
        return { error: "Selecione um perfil primeiro." };
      }

      const ep = await db.query.episodes.findFirst({
        where: eq(episodes.id, body.episodeId),
      });
      if (!ep) {
        set.status = 404;
        return { error: "Episódio não encontrado." };
      }

      const roomCode = generateRoomCode();
      const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000); // 12h

      const [created] = await db
        .insert(watchParties)
        .values({
          roomCode,
          hostProfileId: activeProfile.id,
          episodeId: ep.id,
          isPlaying: false,
          currentTimeSeconds: Math.max(0, body.currentTimeSeconds ?? 0),
          expiresAt,
        })
        .returning();

      liveRooms.set(roomCode, {
        roomCode: created.roomCode,
        episodeId: created.episodeId,
        hostProfileId: created.hostProfileId,
        isPlaying: created.isPlaying,
        currentTimeSeconds: created.currentTimeSeconds,
        participants: new Map(),
        messages: [],
      });

      set.status = 201;
      return {
        room: {
          roomCode: created.roomCode,
          episodeId: created.episodeId,
          hostProfileId: created.hostProfileId,
          isPlaying: created.isPlaying,
          currentTimeSeconds: created.currentTimeSeconds,
          participants: [],
        },
      };
    },
    {
      body: t.Object({
        episodeId: t.String(),
        currentTimeSeconds: t.Optional(t.Number()),
      }),
    }
  )
  .get("/api/party/:roomCode", async ({ params, set }) => {
    const room = await getOrHydrateRoom(params.roomCode);
    if (!room) {
      set.status = 404;
      return { error: "Sala Watch Party não encontrada ou expirada." };
    }

    return {
      room: {
        roomCode: room.roomCode,
        episodeId: room.episodeId,
        hostProfileId: room.hostProfileId,
        isPlaying: room.isPlaying,
        currentTimeSeconds: room.currentTimeSeconds,
        participants: serializeParticipants(room),
      },
    };
  })
  .ws("/ws/party/:roomCode", {
    async open(ws) {
      const code = String(ws.data.params.roomCode || "").toUpperCase();
      const room = await getOrHydrateRoom(code);
      if (!room) {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "Sala Watch Party não encontrada ou expirada.",
          })
        );
        ws.close();
        return;
      }

      ws.send(
        JSON.stringify({
          type: "room_state",
          room: {
            roomCode: room.roomCode,
            episodeId: room.episodeId,
            hostProfileId: room.hostProfileId,
            isPlaying: room.isPlaying,
            currentTimeSeconds: room.currentTimeSeconds,
            participants: serializeParticipants(room),
          },
          messages: room.messages.slice(-50),
        })
      );
    },
    async message(ws, rawMessage) {
      const code = String(ws.data.params.roomCode || "").toUpperCase();
      const room = await getOrHydrateRoom(code);
      if (!room) return;

      let msg: Record<string, unknown>;
      try {
        msg =
          typeof rawMessage === "string"
            ? (JSON.parse(rawMessage) as Record<string, unknown>)
            : (rawMessage as Record<string, unknown>);
      } catch {
        return;
      }

      const eventType = String(msg.type || "");

      if (eventType === "join") {
        const profileId = String(msg.profileId || ws.id);
        const name = String(msg.name || "Convidado").slice(0, 32);
        const avatarUrl = String(
          msg.avatarUrl ||
            "https://api.dicebear.com/9.x/adventurer/svg?seed=Guest&backgroundColor=7c3aed"
        );

        room.participants.set(ws.id, {
          profileId,
          name,
          avatarUrl,
          isHost: profileId === room.hostProfileId,
          socket: ws as unknown as PartySocketLike,
        });

        broadcast(room, {
          type: "participants_update",
          hostProfileId: room.hostProfileId,
          participants: serializeParticipants(room),
        });
        broadcast(room, {
          type: "system_notice",
          text: `${name} entrou na sala.`,
        });
        return;
      }

      const sender = room.participants.get(ws.id);

      if (eventType === "sync") {
        if (!sender || sender.profileId !== room.hostProfileId) {
          return;
        }
        const isPlaying = Boolean(msg.isPlaying);
        const currentTimeSeconds = Math.max(0, Number(msg.currentTimeSeconds ?? 0));
        const episodeId =
          typeof msg.episodeId === "string" && msg.episodeId
            ? msg.episodeId
            : room.episodeId;

        room.isPlaying = isPlaying;
        room.currentTimeSeconds = currentTimeSeconds;
        room.episodeId = episodeId;

        db.update(watchParties)
          .set({
            isPlaying,
            currentTimeSeconds,
            episodeId,
            updatedAt: new Date(),
          })
          .where(eq(watchParties.roomCode, room.roomCode))
          .catch(() => {});

        broadcast(
          room,
          {
            type: "playback_sync",
            isPlaying,
            currentTimeSeconds,
            episodeId,
            senderName: sender.name,
            timestamp: Date.now(),
          },
          ws.id
        );
        return;
      }

      if (eventType === "chat") {
        const text = String(msg.text || "").trim().slice(0, 500);
        if (!text || !sender) return;

        const chatMsg: WatchPartyChatMessageDTO = {
          id: crypto.randomUUID(),
          profileId: sender.profileId,
          name: sender.name,
          avatarUrl: sender.avatarUrl,
          text,
          createdAt: new Date().toISOString(),
        };

        room.messages.push(chatMsg);
        if (room.messages.length > 80) {
          room.messages = room.messages.slice(-80);
        }

        broadcast(room, {
          type: "chat_message",
          message: chatMsg,
        });
      }
    },
    close(ws) {
      const code = String(ws.data.params.roomCode || "").toUpperCase();
      const room = liveRooms.get(code);
      if (!room) return;

      const departing = room.participants.get(ws.id);
      room.participants.delete(ws.id);

      if (!departing) return;

      // Transfer host if host left and others remain
      if (
        departing.profileId === room.hostProfileId &&
        room.participants.size > 0
      ) {
        const nextHost = room.participants.values().next().value;
        if (nextHost) {
          room.hostProfileId = nextHost.profileId;
          db.update(watchParties)
            .set({ hostProfileId: nextHost.profileId, updatedAt: new Date() })
            .where(eq(watchParties.roomCode, room.roomCode))
            .catch(() => {});
          broadcast(room, {
            type: "system_notice",
            text: `${nextHost.name} agora é o anfitrião da sala.`,
          });
        }
      }

      broadcast(room, {
        type: "participants_update",
        hostProfileId: room.hostProfileId,
        participants: serializeParticipants(room),
      });
      broadcast(room, {
        type: "system_notice",
        text: `${departing.name} saiu da sala.`,
      });
    },
  });
