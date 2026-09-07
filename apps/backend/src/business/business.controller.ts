import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import type { BusinessApplicationStatus } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import { BusinessService } from "./business.service";
import { ApplyBusinessDto } from "./dto/apply-business.dto";
import { CreateProductDto, UpdateProductDto } from "./dto/create-product.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("businesses")
export class BusinessController {
  constructor(private readonly businessService: BusinessService) {}

  @Post("apply")
  apply(@CurrentUser() user: SupabaseUser, @Body() dto: ApplyBusinessDto) {
    return this.businessService.apply(user.id, dto);
  }

  @Get("me")
  me(@CurrentUser() user: SupabaseUser) {
    return this.businessService.findMine(user.id);
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Get("applications")
  applications(@Query("status") status?: BusinessApplicationStatus) {
    return this.businessService.listApplications(status);
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Patch("applications/:id/approve")
  approve(@Param("id") id: string) {
    return this.businessService.approve(id);
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Patch("applications/:id/reject")
  reject(@Param("id") id: string) {
    return this.businessService.reject(id);
  }

  // Must come before ":id" — otherwise Nest matches "applications"/"me" as an :id param.
  @Get()
  listApproved() {
    return this.businessService.listApproved();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.businessService.findOne(id);
  }

  @Post(":id/products")
  createProduct(
    @Param("id") id: string,
    @CurrentUser() user: SupabaseUser,
    @Body() dto: CreateProductDto,
  ) {
    return this.businessService.createProduct(id, user.id, dto);
  }

  @Patch(":id/products/:productId")
  updateProduct(
    @Param("id") id: string,
    @Param("productId") productId: string,
    @CurrentUser() user: SupabaseUser,
    @Body() dto: UpdateProductDto,
  ) {
    return this.businessService.updateProduct(id, productId, user.id, dto);
  }

  @Delete(":id/products/:productId")
  deleteProduct(
    @Param("id") id: string,
    @Param("productId") productId: string,
    @CurrentUser() user: SupabaseUser,
  ) {
    return this.businessService.deleteProduct(id, productId, user.id);
  }
}
