import { IsString, Matches } from "class-validator";

export class InviteAdminDto {
  @IsString()
  @Matches(/^\+251\d{9}$/, { message: "phone must be an Ethiopian mobile number, e.g. +251912345678" })
  phone: string;
}
