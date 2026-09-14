import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { forwardRef, Inject } from "@nestjs/common";
import { Server, Socket } from "socket.io";
import { SOCKET_EVENTS } from "@runnr/types";
import type { ChatDeleteRequest, ChatMessage, ErrandStatusUpdate, RunnerLocationUpdate } from "@runnr/types";
import { RunnersService } from "../runners/runners.service";
import { SupabaseService } from "../auth/supabase.service";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";

@WebSocketGateway({ cors: { origin: "*" } })
export class TrackingGateway implements OnGatewayInit {
  @WebSocketServer()
  server: Server;

  constructor(
    @Inject(forwardRef(() => RunnersService)) private readonly runnersService: RunnersService,
    private readonly supabaseService: SupabaseService,
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // Every other handler trusts client.data.userId, set only once a real
  // Supabase access token verifies here — previously this gateway accepted
  // any connection with no identity check at all, letting any client join
  // any errand's room or claim to be any sender.
  //
  // This has to be Socket.IO connection MIDDLEWARE (server.use), not the
  // OnGatewayConnection.handleConnection lifecycle hook — that hook fires
  // but nothing blocks on it, so a client's very next emit (e.g.
  // "errand:join", sent immediately after its own "connect" event) can reach
  // the server before this async verification finishes, racing past the
  // check with client.data.userId still unset. Middleware genuinely blocks
  // the socket from processing any event until next() is called.
  afterInit(server: Server) {
    server.use(async (socket, next) => {
      const token = socket.handshake.auth?.token as string | undefined;
      const user = token ? await this.supabaseService.getUserFromToken(token) : null;
      if (!user) {
        next(new Error("Unauthorized"));
        return;
      }
      socket.data.userId = user.id;
      next();
    });
  }

  @SubscribeMessage("errand:join")
  async joinErrandRoom(@ConnectedSocket() client: Socket, @MessageBody() errandId: string) {
    const userId = client.data.userId as string | undefined;
    if (!userId) return;
    const errand = await this.prisma.errand.findUnique({ where: { id: errandId }, include: { runner: true } });
    if (!errand) return;
    const isParticipant = errand.customerId === userId || errand.runner?.userId === userId;
    if (!isParticipant) return;
    client.join(errandId);
  }

  @SubscribeMessage(SOCKET_EVENTS.RUNNER_LOCATION)
  async onRunnerLocation(@MessageBody() update: RunnerLocationUpdate) {
    await this.runnersService.updateLocation(update.runnerId, update.lat, update.lng);
    this.broadcastRunnerLocation(update);
  }

  /** Also called from RunnersService.updateLocation, so the existing REST
   * PATCH /runners/location path broadcasts live too, not just this gateway's
   * own socket event — useful today since no runner app emits sockets yet. */
  broadcastRunnerLocation(update: RunnerLocationUpdate) {
    this.server.to(update.errandId).emit(SOCKET_EVENTS.RUNNER_LOCATION, update);
  }

  @SubscribeMessage(SOCKET_EVENTS.CHAT_MESSAGE)
  async onChatMessage(@ConnectedSocket() client: Socket, @MessageBody() message: ChatMessage) {
    const userId = client.data.userId as string | undefined;
    const text = message.text?.trim();
    if (!userId || (!text && !message.attachmentUrl)) return;

    const errand = await this.prisma.errand.findUnique({
      where: { id: message.errandId },
      include: { runner: { include: { user: true } }, customer: true },
    });
    if (!errand) return;
    const isCustomer = errand.customerId === userId;
    const isRunner = errand.runner?.userId === userId;
    if (!isCustomer && !isRunner) return;

    // Sender identity is derived from the authenticated connection, never
    // trusted from the payload — this used to just relay whatever senderId/
    // senderRole the client claimed, with no persistence at all.
    const saved = await this.prisma.chatMessage.create({
      data: {
        errandId: message.errandId,
        senderId: userId,
        senderRole: isCustomer ? "customer" : "runner",
        text: text || null,
        attachmentUrl: message.attachmentUrl,
        attachmentType: message.attachmentType,
        durationMs: message.durationMs,
      },
    });

    const payload: ChatMessage = {
      id: saved.id,
      errandId: saved.errandId,
      senderId: saved.senderId,
      senderRole: saved.senderRole as "customer" | "runner",
      text: saved.text ?? undefined,
      attachmentUrl: saved.attachmentUrl ?? undefined,
      attachmentType: (saved.attachmentType as "image" | "voice" | null) ?? undefined,
      durationMs: saved.durationMs ?? undefined,
      sentAt: saved.sentAt.toISOString(),
      readAt: null,
      // Passed through only to let the SENDER's own client match this
      // broadcast back to the optimistic bubble it already rendered —
      // never persisted, meaningless to any other participant.
      clientId: message.clientId,
    };
    this.server.to(message.errandId).emit(SOCKET_EVENTS.CHAT_MESSAGE, payload);

    // The socket emit above only reaches a client actively watching this
    // errand's room — anyone who's navigated elsewhere in the app (or has it
    // backgrounded) never sees the message until they happen to open this
    // order and tap the chat icon. A push closes that gap the same way
    // status updates already do (see ErrandsService.notifyStatus).
    const recipientUserId = isCustomer ? errand.runner?.userId : errand.customerId;
    const senderName = (isCustomer ? errand.customer.fullName : errand.runner?.user.fullName) ?? "Dai";
    if (recipientUserId) {
      const body = text || (saved.attachmentType === "voice" ? "Sent a voice message" : "Sent a photo");
      void this.notificationsService.sendToUser(recipientUserId, {
        title: senderName,
        body,
        data: { type: "chat", errandId: message.errandId },
      });
    }
  }

  // Only the original sender can delete their own message, and only by
  // looking it up (not trusting a client-claimed senderId) — same
  // ownership-from-the-authenticated-connection pattern as onChatMessage.
  // Deletes for both participants at once (there's no "delete for me only"
  // here), matching how the request explicitly asked for this.
  @SubscribeMessage(SOCKET_EVENTS.CHAT_DELETE)
  async onChatDelete(@ConnectedSocket() client: Socket, @MessageBody() body: ChatDeleteRequest) {
    const userId = client.data.userId as string | undefined;
    if (!userId) return;

    const message = await this.prisma.chatMessage.findUnique({ where: { id: body.messageId } });
    if (!message || message.errandId !== body.errandId || message.senderId !== userId) return;

    await this.prisma.chatMessage.delete({ where: { id: body.messageId } });
    this.server.to(body.errandId).emit(SOCKET_EVENTS.CHAT_DELETED, {
      errandId: body.errandId,
      messageId: body.messageId,
    });
  }

  // Fired when a chat screen opens (or comes back to focus) — marks
  // whatever the OTHER side has sent as read and tells that side so their
  // own bubbles can flip from a single tick to a double one live.
  @SubscribeMessage(SOCKET_EVENTS.CHAT_READ)
  async onChatRead(@ConnectedSocket() client: Socket, @MessageBody() body: { errandId: string }) {
    const userId = client.data.userId as string | undefined;
    if (!userId) return;

    const errand = await this.prisma.errand.findUnique({
      where: { id: body.errandId },
      include: { runner: true },
    });
    if (!errand) return;
    const isCustomer = errand.customerId === userId;
    const isRunner = errand.runner?.userId === userId;
    if (!isCustomer && !isRunner) return;

    const readerRole: "customer" | "runner" = isCustomer ? "customer" : "runner";
    const otherRole = readerRole === "customer" ? "runner" : "customer";
    const readAt = new Date();
    const { count } = await this.prisma.chatMessage.updateMany({
      where: { errandId: body.errandId, senderRole: otherRole, readAt: null },
      data: { readAt },
    });
    if (count === 0) return;

    this.server
      .to(body.errandId)
      .emit(SOCKET_EVENTS.CHAT_READ, { errandId: body.errandId, readerRole, readAt: readAt.toISOString() });
  }

  broadcastStatus(update: ErrandStatusUpdate) {
    this.server.to(update.errandId).emit(SOCKET_EVENTS.ERRAND_STATUS, update);
  }
}
