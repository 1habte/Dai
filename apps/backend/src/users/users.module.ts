import { Global, Module } from "@nestjs/common";
import { UsersService } from "./users.service";
import { AuthController } from "./auth.controller";

@Global()
@Module({
  controllers: [AuthController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
