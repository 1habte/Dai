import { Module, forwardRef } from "@nestjs/common";
import { TrackingGateway } from "./tracking.gateway";
import { RunnersModule } from "../runners/runners.module";

@Module({
  imports: [forwardRef(() => RunnersModule)],
  providers: [TrackingGateway],
  exports: [TrackingGateway],
})
export class TrackingModule {}
