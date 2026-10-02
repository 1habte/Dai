import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ErrandsModule } from "./errands/errands.module";
import { EscrowModule } from "./escrow/escrow.module";
import { WalletModule } from "./wallet/wallet.module";
import { RunnersModule } from "./runners/runners.module";
import { BusinessModule } from "./business/business.module";
import { TrackingModule } from "./tracking/tracking.module";
import { PricingModule } from "./pricing/pricing.module";
import { AdminsModule } from "./admins/admins.module";
import { CustomersModule } from "./customers/customers.module";
import { AddressesModule } from "./addresses/addresses.module";
import { NotificationsModule } from "./notifications/notifications.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    PricingModule,
    AdminsModule,
    CustomersModule,
    AddressesModule,
    NotificationsModule,
    ErrandsModule,
    EscrowModule,
    WalletModule,
    RunnersModule,
    BusinessModule,
    TrackingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
