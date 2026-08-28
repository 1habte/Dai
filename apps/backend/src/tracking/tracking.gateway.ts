import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { SOCKET_EVENTS } from "@meliktegna/types";
import type { ChatMessage, ErrandStatusUpdate, RunnerLocationUpdate } from "@meliktegna/types";
import { RunnersService } from "../runners/runners.service";

@WebSocketGateway({ cors: { origin: "*" } })
export class TrackingGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly runnersService: RunnersService) {}

  @SubscribeMessage("errand:join")
  joinErrandRoom(@ConnectedSocket() client: Socket, @MessageBody() errandId: string) {
    client.join(errandId);
  }

  @SubscribeMessage(SOCKET_EVENTS.RUNNER_LOCATION)
  async onRunnerLocation(@MessageBody() update: RunnerLocationUpdate) {
    await this.runnersService.updateLocation(update.runnerId, update.lat, update.lng);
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
