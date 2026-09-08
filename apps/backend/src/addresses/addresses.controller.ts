import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { AddressesService } from "./addresses.service";
import { SaveAddressDto } from "./dto/save-address.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("addresses")
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get()
  list(@CurrentUser() user: SupabaseUser) {
    return this.addressesService.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: SupabaseUser, @Body() dto: SaveAddressDto) {
    return this.addressesService.create(user.id, dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @CurrentUser() user: SupabaseUser, @Body() dto: SaveAddressDto) {
    return this.addressesService.update(id, user.id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.addressesService.remove(id, user.id);
  }

  @Patch(":id/primary")
  setPrimary(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.addressesService.setPrimary(id, user.id);
  }
}
