import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { PrismaExceptionFilter } from '../src/shared/filters/prisma-exception.filter';
import { cleanTestDatabase } from './database';
import { Role, Status } from '../prisma/generated/prisma/enums';

describe('Admin dashboard APIs (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminCookie: string;
  let userCookie: string;
  let adminId: number;
  let userId: number;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new PrismaExceptionFilter());
    await app.init();
    prisma = module.get(PrismaService);
  });

  beforeEach(async () => {
    await cleanTestDatabase(prisma);
    const password = await bcrypt.hash('dashboard-test-password', 10);
    const admin = await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@example.com',
        password,
        role: Role.ADMIN,
      },
    });
    const user = await prisma.user.create({
      data: { name: 'Customer', email: 'customer@example.com', password },
    });
    adminId = admin.id;
    userId = user.id;
    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: admin.email, password: 'dashboard-test-password' })
      .expect(201);
    const userLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user.email, password: 'dashboard-test-password' })
      .expect(201);
    adminCookie = (
      adminLogin.headers['set-cookie'] as unknown as string[]
    ).join('; ');
    userCookie = (userLogin.headers['set-cookie'] as unknown as string[]).join(
      '; ',
    );
  });

  afterAll(async () => {
    try {
      if (prisma) await cleanTestDatabase(prisma);
    } finally {
      await app?.close();
    }
  });

  const protectedActions = [
    ['get', '/orders'],
    ['patch', '/orders/999/status'],
    ['post', '/categories'],
    ['patch', '/categories/example'],
    ['delete', '/categories/example'],
    ['post', '/products'],
    ['patch', '/products/999'],
    ['delete', '/products/999'],
  ] as const;

  it.each(protectedActions)(
    'rejects unauthenticated %s %s',
    async (method, path) => {
      await request(app.getHttpServer())[method](path).send({}).expect(401);
    },
  );

  it.each(protectedActions)('rejects non-admin %s %s', async (method, path) => {
    await request(app.getHttpServer())
      [method](path)
      .set('Cookie', userCookie)
      .send({})
      .expect(403);
  });

  it('removes API privileges from an existing token after demotion', async () => {
    await prisma.user.update({
      where: { id: adminId },
      data: { role: Role.USER },
    });
    await request(app.getHttpServer())
      .get('/orders')
      .set('Cookie', adminCookie)
      .expect(403);
    await request(app.getHttpServer())
      .post('/categories')
      .set('Cookie', adminCookie)
      .send({ slug: 'new', title: 'New' })
      .expect(403);
  });

  it('prevents users from assigning themselves the admin role', async () => {
    await request(app.getHttpServer())
      .patch('/auth/profile')
      .set('Cookie', userCookie)
      .send({ role: Role.ADMIN })
      .expect(400);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).role,
    ).toBe(Role.USER);
  });

  async function createMenu() {
    const category = await request(app.getHttpServer())
      .post('/categories')
      .set('Cookie', adminCookie)
      .send({ slug: 'pizzas', title: 'Pizzas' })
      .expect(201);
    const product = await request(app.getHttpServer())
      .post('/products')
      .set('Cookie', adminCookie)
      .send({
        title: 'Pizza',
        price: 10,
        categoryId: category.body.id,
        options: [
          { title: 'Small', additionalPrice: 0 },
          { title: 'Large', additionalPrice: 5 },
        ],
      })
      .expect(201);
    return { category: category.body, product: product.body };
  }

  it('creates, edits, and archives menu data while preserving historical order items', async () => {
    const { category, product } = await createMenu();
    await request(app.getHttpServer())
      .patch('/categories/pizzas')
      .set('Cookie', adminCookie)
      .send({
        title: 'Pizza menu',
        slug: 'pizza-menu',
        description: 'Fresh pizzas',
      })
      .expect(200);
    const checkout = await request(app.getHttpServer())
      .post('/orders')
      .set('Cookie', userCookie)
      .send({
        address: '123 Main St',
        phone: '1234567890',
        paymentMethod: 'CASH',
        items: [
          { productId: product.id, quantity: 2, sizeOption: 'Small' },
          { productId: product.id, quantity: 3, sizeOption: 'Large' },
        ],
      })
      .expect(201);
    expect(Number(checkout.body.subtotal)).toBe(65);
    expect(checkout.body.items).toHaveLength(2);
    const list = await request(app.getHttpServer())
      .get('/orders?page=1&limit=20')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0].user.email).toBe('customer@example.com');

    const update = await request(app.getHttpServer())
      .patch(`/products/${product.id}`)
      .set('Cookie', adminCookie)
      .send({
        title: 'Updated pizza',
        price: 12,
        options: [{ title: 'Medium', additionalPrice: 2 }],
      })
      .expect(200);
    expect(Number(update.body.price)).toBe(12);
    expect(update.body.options).toHaveLength(1);
    expect(update.body.options[0].title).toBe('Medium');
    expect(Number(update.body.options[0].additionalPrice)).toBe(2);

    await request(app.getHttpServer())
      .delete(`/products/${product.id}`)
      .set('Cookie', adminCookie)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/products/${product.id}`)
      .expect(404);
    const details = await request(app.getHttpServer())
      .get(`/orders/${checkout.body.id}`)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(
      details.body.items
        .map((item) => [item.sizeOption, item.quantity, Number(item.price)])
        .sort(),
    ).toEqual([
      ['Large', 3, 15],
      ['Small', 2, 10],
    ]);

    const secondProduct = await request(app.getHttpServer())
      .post('/products')
      .set('Cookie', adminCookie)
      .send({ title: 'Another pizza', categoryId: category.id, price: 8 })
      .expect(201);
    await request(app.getHttpServer())
      .delete('/categories/pizza-menu')
      .set('Cookie', adminCookie)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/products/${secondProduct.body.id}`)
      .expect(404);
    expect(await prisma.order.count()).toBe(1);
    expect(await prisma.orderItem.count()).toBe(2);
    const publicProducts = await request(app.getHttpServer())
      .get('/products')
      .expect(200);
    expect(publicProducts.body.data).toHaveLength(0);
    await request(app.getHttpServer())
      .post('/products')
      .set('Cookie', adminCookie)
      .send({ title: 'Invalid category', price: 10, categoryId: category.id })
      .expect(404);
  });

  it('validates sizes and prices before replacing existing options', async () => {
    const { product } = await createMenu();
    await request(app.getHttpServer())
      .patch(`/products/${product.id}`)
      .set('Cookie', adminCookie)
      .send({ price: -1, options: [] })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/products/${product.id}`)
      .set('Cookie', adminCookie)
      .send({
        options: [
          { title: 'Large', additionalPrice: 1 },
          { title: ' large ', additionalPrice: 2 },
        ],
      })
      .expect(400);
    const unchanged = await request(app.getHttpServer())
      .get(`/products/${product.id}`)
      .expect(200);
    expect(unchanged.body.options).toHaveLength(2);
    expect(Number(unchanged.body.price)).toBe(10);
    const cleared = await request(app.getHttpServer())
      .patch(`/products/${product.id}`)
      .set('Cookie', adminCookie)
      .send({ options: [] })
      .expect(200);
    expect(cleared.body.options).toHaveLength(0);
  });

  async function createOrder(status: Status = Status.PENDING, owner = userId) {
    const { product } = await createMenu();
    return prisma.order.create({
      data: {
        userId: owner,
        status,
        subtotal: 10,
        serviceCost: 0.5,
        deliveryCost: 0,
        total: 10.5,
        address: '123 Main St',
        phone: '1234567890',
        items: { create: [{ productId: product.id, price: 10, quantity: 1 }] },
      },
    });
  }

  it('enforces COD delivery and terminal states through the admin API', async () => {
    const order = await createOrder();
    await request(app.getHttpServer())
      .patch(`/orders/${order.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'PAID' })
      .expect(400);
    await request(app.getHttpServer())
      .patch(`/orders/${order.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'DELIVERED' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/orders/${order.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'CANCELLED' })
      .expect(400);
  });

  it('can cancel a pending order but cannot reopen it', async () => {
    const order = await createOrder();
    await request(app.getHttpServer())
      .patch(`/orders/${order.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'CANCELLED' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/orders/${order.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'DELIVERED' })
      .expect(400);
  });

  it('continues to manage legacy paid orders', async () => {
    const order = await createOrder(Status.PAID);
    await request(app.getHttpServer())
      .patch(`/orders/${order.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'DELIVERED' })
      .expect(200);
  });

  it('allows admins to view orders while preventing access by another customer', async () => {
    const order = await createOrder(Status.PENDING, adminId);
    await request(app.getHttpServer())
      .get(`/orders/${order.id}`)
      .set('Cookie', userCookie)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/orders/${order.id}`)
      .set('Cookie', adminCookie)
      .expect(200);
  });
});
