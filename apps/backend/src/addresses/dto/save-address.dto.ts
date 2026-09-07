import { IsNumber, IsString, MinLength } from "class-validator";

export class SaveAddressDto {
  @IsString()
  @MinLength(1)
  label: string;

  @IsString()
  @MinLength(1)
  fullLabel: string;

  @IsNumber()
  lat: number;

  @IsNumber()
  lng: number;
}
