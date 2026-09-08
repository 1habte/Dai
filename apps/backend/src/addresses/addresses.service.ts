import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { SaveAddressDto } from "./dto/save-address.dto";

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.savedAddress.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  }

  // A customer's very first saved address becomes primary automatically —
  // otherwise Home's "Deliver to" bar would keep prompting to add one even
  // after they just did, until they took a second, unprompted step to
  // explicitly select it.
  async create(userId: string, dto: SaveAddressDto) {
    const count = await this.prisma.savedAddress.count({ where: { userId } });
    return this.prisma.savedAddress.create({ data: { userId, ...dto, isPrimary: count === 0 } });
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

  /** Exactly one address can be primary at a time — clears any other before setting this one. */
  async setPrimary(id: string, userId: string) {
    await this.assertOwner(id, userId);
    return this.prisma.$transaction(async (tx) => {
      await tx.savedAddress.updateMany({ where: { userId, isPrimary: true }, data: { isPrimary: false } });
      return tx.savedAddress.update({ where: { id }, data: { isPrimary: true } });
    });
  }
}
