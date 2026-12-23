import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { PrismaService } from '../../prisma/prisma.service';
import { UnauthorizedException } from '@nestjs/common';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  const findFirst = jest.fn();

  beforeEach(() => {
    const configService = {
      get: jest.fn().mockReturnValue('test-secret'),
    } as unknown as ConfigService;

    findFirst.mockReset();
    strategy = new JwtStrategy(configService, {
      user: { findFirst },
    } as unknown as PrismaService);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate', () => {
    it('should return the current account identity and role', async () => {
      const payload = { sub: 1, email: 'john@test.com', role: 'USER' };
      findFirst.mockResolvedValue({
        id: 1,
        email: payload.email,
        role: 'USER',
      });

      const result = await strategy.validate(payload);

      expect(result).toEqual({
        userId: 1,
        email: 'john@test.com',
        role: 'USER',
      });
    });

    it('should work with ADMIN role', async () => {
      const payload = { sub: 2, email: 'admin@test.com', role: 'ADMIN' };
      findFirst.mockResolvedValue({
        id: 2,
        email: payload.email,
        role: 'ADMIN',
      });

      const result = await strategy.validate(payload);

      expect(result).toEqual({
        userId: 2,
        email: 'admin@test.com',
        role: 'ADMIN',
      });
    });

    it('does not retain admin access after the account is demoted', async () => {
      findFirst.mockResolvedValue({
        id: 2,
        email: 'admin@test.com',
        role: 'USER',
      });
      expect(
        await strategy.validate({
          sub: 2,
          email: 'admin@test.com',
          role: 'ADMIN',
        }),
      ).toEqual({
        userId: 2,
        email: 'admin@test.com',
        role: 'USER',
      });
    });

    it('rejects deleted or missing accounts', async () => {
      findFirst.mockResolvedValue(null);
      await expect(
        strategy.validate({ sub: 2, email: 'admin@test.com', role: 'ADMIN' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(findFirst).toHaveBeenCalledWith({
        where: { id: 2, deletedAt: null },
        select: { id: true, email: true, role: true },
      });
    });
  });
});
