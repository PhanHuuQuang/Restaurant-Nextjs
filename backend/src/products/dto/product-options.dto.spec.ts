import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { CreateProductDto } from './create-product.dto';
import { UpdateProductDto } from './update-product.dto';

describe.each([CreateProductDto, UpdateProductDto])(
  '%s size validation',
  (Dto) => {
    const pipe = new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const metadata = { type: 'body' as const, metatype: Dto };
    const base = { title: 'Pizza', categoryId: 1, price: 10 };

    it('accepts distinct sizes and trims their names', async () => {
      await expect(
        pipe.transform(
          {
            ...base,
            options: [
              { title: ' Small ', additionalPrice: 0 },
              { title: 'Large', additionalPrice: 5 },
            ],
          },
          metadata,
        ),
      ).resolves.toMatchObject({
        options: [
          { title: 'Small', additionalPrice: 0 },
          { title: 'Large', additionalPrice: 5 },
        ],
      });
    });

    it('rejects duplicate names after trimming and case folding', async () => {
      await expect(
        pipe.transform(
          {
            ...base,
            options: [
              { title: 'Large', additionalPrice: 1 },
              { title: ' large ', additionalPrice: 2 },
            ],
          },
          metadata,
        ),
      ).rejects.toMatchObject({
        response: {
          statusCode: 400,
          message: ['Each product size must have a unique name.'],
        },
      });
    });

    it.each([
      null,
      { title: 123, additionalPrice: 0 },
      { title: '   ', additionalPrice: 0 },
      { title: 'Small', additionalPrice: -1 },
    ])('rejects invalid options without a server error: %p', async (option) => {
      await expect(
        pipe.transform({ ...base, options: [option] }, metadata),
      ).rejects.toMatchObject({ response: { statusCode: 400 } });
    });
  },
);
