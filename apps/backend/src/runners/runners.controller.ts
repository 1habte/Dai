import { Body, Controller, Get, Param, Patch, Query } from "@nestjs/common";
import { RunnersService } from "./runners.service";

@Controller("runners")
export class RunnersController {
  constructor(private readonly runnersService: RunnersService) {}

  @Get("nearby")
  findOnlineNear(@Query("lat") lat: string, @Query("lng") lng: string) {
    return this.runnersService.findOnlineNear(Number(lat), Number(lng));
  }

  @Patch(":id/location")
  updateLocation(
    @Param("id") id: string,
    @Body("lat") lat: number,
    @Body("lng") lng: number,
  ) {
    return this.runnersService.updateLocation(id, lat, lng);
  }

  @Patch(":id/online-status")
  setOnlineStatus(@Param("id") id: string, @Body("isOnline") isOnline: boolean) {
    return this.runnersService.setOnlineStatus(id, isOnline);
  }
}
