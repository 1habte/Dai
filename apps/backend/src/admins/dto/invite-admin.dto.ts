import { IsString, Matches } from "class-validator";

export class InviteAdminDto {
  @IsString()
  @Matches(/^\+2519\d{8}$/, { message: "phone must be an Ethiopian mobile number, e.g. +251912345678" })
  phone: string;
}
