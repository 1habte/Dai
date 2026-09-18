import { Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";
import { ErrandType, InputKind, StopType } from "@prisma/client";

export class ErrandInputDto {
  @IsEnum(InputKind)
  kind: InputKind;

  @IsString()
  content: string;
}

export class ErrandStopDto {
  @IsNumber()
  order: number;

  @IsIn(["pickup", "dropoff", "service_location"])
  type: StopType;

  @IsNumber()
  lat: number;

  @IsNumber()
  lng: number;

  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  @IsOptional()
  @IsString()
  contactPhone?: string;
}

export class CreateErrandDto {
  @IsEnum(ErrandType)
  type: ErrandType;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ErrandInputDto)
  inputs: ErrandInputDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ErrandStopDto)
  stops: ErrandStopDto[];

  // Free text now — an itemized price list for multi-item errands, not a
  // single ceiling number (see the matching schema.prisma note).
  @IsOptional()
  @IsString()
  maxBudgetEtb?: string;
}
