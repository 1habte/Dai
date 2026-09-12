import { Module } from "@nestjs/common";
import { PricingModule } from "../pricing/pricing.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { TrackingModule } from "../tracking/tracking.module";
import { ErrandsController } from "./errands.controller";
import { PublicTrackingController } from "./public-tracking.controller";
import { ErrandsService } from "./errands.service";

@Module({
  imports: [PricingModule, NotificationsModule, TrackingModule],
  controllers: [ErrandsController, PublicTrackingController],
  providers: [ErrandsService],
  exports: [ErrandsService],
})
export class ErrandsModule {}
