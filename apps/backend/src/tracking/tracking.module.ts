import { Module, forwardRef } from "@nestjs/common";
import { TrackingGateway } from "./tracking.gateway";
import { RunnersModule } from "../runners/runners.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [forwardRef(() => RunnersModule), NotificationsModule],
  providers: [TrackingGateway],
  exports: [TrackingGateway],
})
export class TrackingModule {}
