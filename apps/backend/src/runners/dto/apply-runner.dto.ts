import { IsEnum } from "class-validator";
import { VehicleType } from "@prisma/client";

export class ApplyRunnerDto {
  @IsEnum(VehicleType)
  vehicleType: VehicleType;
}
