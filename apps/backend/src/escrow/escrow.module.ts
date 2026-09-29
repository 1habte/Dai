import { forwardRef, Module } from "@nestjs/common";
import { EscrowController } from "./escrow.controller";
import { EscrowService } from "./escrow.service";
import { ErrandsModule } from "../errands/errands.module";

@Module({
  imports: [forwardRef(() => ErrandsModule)],
  controllers: [EscrowController],
  providers: [EscrowService],
  exports: [EscrowService],
})
export class EscrowModule {}
