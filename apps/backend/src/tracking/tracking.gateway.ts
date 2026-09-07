import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { forwardRef, Inject } from "@nestjs/common";
import { Server, Socket } from "socket.io";
import { SOCKET_EVENTS } from "@runnr/types";
import type { ChatMessage, ErrandStatusUpdate, RunnerLocationUpdate } from "@runnr/types";
import { RunnersService } from "../runners/runners.service";

@WebSocketGateway({ cors: { origin: "*" } })
export class TrackingGateway {
  @WebSocketServer()
  server: Server;

  constructor(
    @Inject(forwardRef(() => RunnersService)) private readonly runnersService: RunnersService,
  ) {}

  @SubscribeMessage("errand:join")
  joinErrandRoom(@ConnectedSocket() client: Socket, @MessageBody() errandId: string) {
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
  onChatMessage(@MessageBody() message: ChatMessage) {
    this.server.to(message.errandId).emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
  }

  broadcastStatus(update: ErrandStatusUpdate) {
    this.server.to(update.errandId).emit(SOCKET_EVENTS.ERRAND_STATUS, update);
  }
}
