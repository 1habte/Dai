import { Module, forwardRef } from "@nestjs/common";
import { RunnersController } from "./runners.controller";
import { RunnersService } from "./runners.service";
import { TrackingModule } from "../tracking/tracking.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [forwardRef(() => TrackingModule), NotificationsModule],
  controllers: [RunnersController],
  providers: [RunnersService],
  exports: [RunnersService],
})
export class RunnersModule {}
