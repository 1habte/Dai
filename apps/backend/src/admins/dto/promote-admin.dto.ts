import { IsNotEmpty, IsString } from "class-validator";

export class PromoteAdminDto {
  @IsString()
  @IsNotEmpty()
  userId: string;
}
