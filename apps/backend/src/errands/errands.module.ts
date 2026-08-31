import { Module } from "@nestjs/common";
import { PricingModule } from "../pricing/pricing.module";
import { ErrandsController } from "./errands.controller";
import { ErrandsService } from "./errands.service";

@Module({
  imports: [PricingModule],
  controllers: [ErrandsController],
  providers: [ErrandsService],
  exports: [ErrandsService],
})
export class ErrandsModule {}
