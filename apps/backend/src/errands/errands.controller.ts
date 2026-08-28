import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ErrandsService } from "./errands.service";
import { CreateErrandDto } from "./dto/create-errand.dto";

@Controller("errands")
export class ErrandsController {
  constructor(private readonly errandsService: ErrandsService) {}

  @Post()
  create(@Body("customerId") customerId: string, @Body() dto: CreateErrandDto) {
    return this.errandsService.create(customerId, dto);
  }

  @Get()
  findAll(@Query("customerId") customerId?: string) {
    return this.errandsService.findAll(customerId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.errandsService.findOne(id);
  }

  @Patch(":id/assign")
  assignRunner(@Param("id") id: string, @Body("runnerId") runnerId: string) {
    return this.errandsService.assignRunner(id, runnerId);
  }

  @Patch(":id/status")
  updateStatus(@Param("id") id: string, @Body("status") status: string) {
    return this.errandsService.updateStatus(id, status);
  }
}
