import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { BusinessApplicationStatus } from "@prisma/client";
import { ApplyBusinessDto } from "./dto/apply-business.dto";
import { CreateProductDto, UpdateProductDto } from "./dto/create-product.dto";

@Injectable()
export class BusinessService {
  constructor(private readonly prisma: PrismaService) {}

  apply(userId: string, dto: ApplyBusinessDto) {
    return this.prisma.business.upsert({
      where: { ownerId: userId },
      update: { ...dto, applicationStatus: "pending" },
      create: { ownerId: userId, ...dto, applicationStatus: "pending" },
    });
  }

  findMine(userId: string) {
    return this.prisma.business.findUnique({
      where: { ownerId: userId },
      include: { products: true },
    });
  }

  listApplications(status?: BusinessApplicationStatus) {
    return this.prisma.business.findMany({
      where: status ? { applicationStatus: status } : undefined,
      include: { owner: true, _count: { select: { products: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  approve(id: string) {
    return this.prisma.business.update({ where: { id }, data: { applicationStatus: "approved" } });
  }

  reject(id: string) {
    return this.prisma.business.update({ where: { id }, data: { applicationStatus: "rejected" } });
  }

  listApproved() {
    return this.prisma.business.findMany({
      where: { applicationStatus: "approved" },
      include: { products: { where: { inStock: true } } },
    });
  }

  async findOne(id: string) {
    const business = await this.prisma.business.findUnique({
      where: { id },
      include: { products: true },
    });
    if (!business || business.applicationStatus !== "approved") {
      throw new NotFoundException(`Business ${id} not found`);
    }
    return business;
  }

  private async assertOwner(businessId: string, userId: string) {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) throw new NotFoundException(`Business ${businessId} not found`);
    if (business.ownerId !== userId) throw new ForbiddenException("You don't own this business");
    return business;
  }

  async createProduct(businessId: string, userId: string, dto: CreateProductDto) {
    await this.assertOwner(businessId, userId);
    return this.prisma.product.create({ data: { businessId, ...dto } });
  }

  async updateProduct(businessId: string, productId: string, userId: string, dto: UpdateProductDto) {
    await this.assertOwner(businessId, userId);
    return this.prisma.product.update({ where: { id: productId }, data: dto });
  }

  async deleteProduct(businessId: string, productId: string, userId: string) {
    await this.assertOwner(businessId, userId);
    await this.prisma.product.delete({ where: { id: productId } });
    return { deleted: true };
  }
}
