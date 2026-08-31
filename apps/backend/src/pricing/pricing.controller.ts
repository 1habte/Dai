import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { PricingService } from "./pricing.service";
import { UpdatePricingDto } from "./dto/update-pricing.dto";

@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles("admin")
@Controller("pricing")
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Get()
  get() {
    return this.pricingService.getConfig();
  }

  @Patch()
  update(@Body() dto: UpdatePricingDto) {
    return this.pricingService.update(dto);
  }
}
