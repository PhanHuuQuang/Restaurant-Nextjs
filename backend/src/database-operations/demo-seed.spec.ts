import { seedDemo } from '../../prisma/seed';
import { PrismaClient } from '../../prisma/generated/prisma/client';

describe('demo seed', () => {
  const development = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://localhost/restaurant_dev',
  };

  function mockClient(existing: boolean) {
    const category = { upsert: jest.fn().mockResolvedValue({ id: 1 }) };
    const product = {
      findFirst: jest.fn().mockResolvedValue(existing ? { id: 1 } : null),
      create: jest.fn().mockResolvedValue({}),
    };
    return { category, product };
  }

  it('fails before any writes outside development', async () => {
    const prisma = mockClient(false);
    await expect(
      seedDemo(prisma as unknown as PrismaClient, {
        ...development,
        NODE_ENV: 'production',
      }),
    ).rejects.toThrow('NODE_ENV=development');
    expect(prisma.category.upsert).not.toHaveBeenCalled();
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('adds the demo menu without requiring user or order writes', async () => {
    const prisma = mockClient(false);
    await seedDemo(prisma as unknown as PrismaClient, development);
    expect(prisma.category.upsert).toHaveBeenCalledTimes(3);
    expect(prisma.product.create).toHaveBeenCalledTimes(14);
    expect(prisma.product.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'Sicilian',
        options: {
          create: [
            { title: 'Small', additionalPrice: 0 },
            { title: 'Medium', additionalPrice: 4 },
            { title: 'Large', additionalPrice: 6 },
          ],
        },
      }),
    });
  });

  it('leaves existing menu entries unchanged on reruns', async () => {
    const prisma = mockClient(true);
    await seedDemo(prisma as unknown as PrismaClient, development);
    expect(prisma.product.findFirst).toHaveBeenCalledTimes(14);
    expect(prisma.product.create).not.toHaveBeenCalled();
    for (const [args] of prisma.category.upsert.mock.calls) {
      expect(args.update).toEqual({});
    }
  });
});
