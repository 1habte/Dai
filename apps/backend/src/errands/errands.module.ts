import { Module } from "@nestjs/common";
import { ErrandsController } from "./errands.controller";
import { ErrandsService } from "./errands.service";

@Module({
  controllers: [ErrandsController],
  providers: [ErrandsService],
  exports: [ErrandsService],
})
export class ErrandsModule {}
