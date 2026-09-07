import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { SaveAddressDto } from "./dto/save-address.dto";

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.savedAddress.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  }

  create(userId: string, dto: SaveAddressDto) {
    return this.prisma.savedAddress.create({ data: { userId, ...dto } });
  }

  private async assertOwner(id: string, userId: string) {
    const address = await this.prisma.savedAddress.findUnique({ where: { id } });
    if (!address) throw new NotFoundException("Address not found");
    if (address.userId !== userId) throw new ForbiddenException("You don't own this address");
    return address;
  }

  async update(id: string, userId: string, dto: SaveAddressDto) {
    await this.assertOwner(id, userId);
    return this.prisma.savedAddress.update({ where: { id }, data: dto });
  }

  async remove(id: string, userId: string) {
    await this.assertOwner(id, userId);
    await this.prisma.savedAddress.delete({ where: { id } });
    return { deleted: true };
  }
}
