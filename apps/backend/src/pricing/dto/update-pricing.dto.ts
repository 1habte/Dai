import { IsNumber, IsOptional, Min } from "class-validator";

export class UpdatePricingDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  doBaseFeeEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  doFeePerKmEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  findBaseFeeEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  findFeePerKmEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  sendBaseFeeEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  sendFeePerKmEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  serviceFeeEtb?: number;
}
