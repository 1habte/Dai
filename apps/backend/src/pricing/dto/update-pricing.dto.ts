import { IsNumber, IsOptional, Min } from "class-validator";

export class UpdatePricingDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  baseSourcingFeeEtb?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  feePerKmEtb?: number;
}
