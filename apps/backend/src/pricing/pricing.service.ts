import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { UpdatePricingDto } from "./dto/update-pricing.dto";

const CONFIG_ID = "default";

@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Guarantees exactly one row exists, seeded with the schema's defaults on first read. */
  getConfig() {
    return this.prisma.pricingConfig.upsert({
      where: { id: CONFIG_ID },
      update: {},
      create: { id: CONFIG_ID },
    });
  }

  update(dto: UpdatePricingDto) {
    return this.prisma.pricingConfig.upsert({
      where: { id: CONFIG_ID },
      update: dto,
      create: { id: CONFIG_ID, ...dto },
    });
  }
}
