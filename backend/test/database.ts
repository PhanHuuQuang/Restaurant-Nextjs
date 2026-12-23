import { PrismaService } from '../src/prisma/prisma.service';
import { assertTestCleanup } from '../scripts/database-safety';

export async function cleanTestDatabase(prisma: PrismaService): Promise<void> {
  assertTestCleanup(process.env);
  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.productOption.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}
