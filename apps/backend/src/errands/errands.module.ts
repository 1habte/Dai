import { Module } from "@nestjs/common";
import { PricingModule } from "../pricing/pricing.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { ErrandsController } from "./errands.controller";
import { ErrandsService } from "./errands.service";

@Module({
  imports: [PricingModule, NotificationsModule],
  controllers: [ErrandsController],
  providers: [ErrandsService],
  exports: [ErrandsService],
})
export class ErrandsModule {}
