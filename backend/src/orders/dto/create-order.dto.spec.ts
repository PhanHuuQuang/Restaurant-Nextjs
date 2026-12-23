import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { CreateOrderDto } from './create-order.dto';

describe('CreateOrderDto payment validation', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const validOrder = {
    address: '123 Main St',
    phone: '1234567890',
    items: [{ productId: 1, quantity: 2 }],
  };
  const metadata = { type: 'body' as const, metatype: CreateOrderDto };

  it('accepts cash on delivery', async () => {
    await expect(
      pipe.transform({ ...validOrder, paymentMethod: 'CASH' }, metadata),
    ).resolves.toMatchObject({ paymentMethod: 'CASH' });
  });

  it('accepts an omitted payment method for the existing CASH default', async () => {
    await expect(pipe.transform(validOrder, metadata)).resolves.toMatchObject(
      validOrder,
    );
  });

  it.each(['CARD', 'WALLET', 'CRYPTO', '', 123])(
    'rejects unsupported payment method %p with a clear HTTP 400 error',
    async (paymentMethod) => {
      await expect(
        pipe.transform({ ...validOrder, paymentMethod }, metadata),
      ).rejects.toMatchObject({
        response: {
          statusCode: 400,
          message: ['Only cash on delivery (CASH) is supported for checkout.'],
        },
      });
    },
  );
});
