import { forwardRef, Module } from "@nestjs/common";
import { WalletController } from "./wallet.controller";
import { WalletService } from "./wallet.service";
import { EscrowModule } from "../escrow/escrow.module";

@Module({
  imports: [forwardRef(() => EscrowModule)],
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
