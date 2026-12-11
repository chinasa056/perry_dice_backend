import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { jest } from '@jest/globals';
import { ProfileService } from '../../src/modules/profiles/profile.service.js';
import { UpdateProfileDto } from '../../src/modules/profiles/dto/update-profile.dto.js';

describe('ProfileService', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  const service = new ProfileService(prisma as never);
  beforeEach(() => jest.clearAllMocks());

  it('returns an explicit owner profile without internal status or secrets', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'id',
      displayName: null,
      avatarColour: null,
      fullName: 'Player',
      email: 'player@example.com',
      phone: '+14155550123',
      emailVerifiedAt: null,
      createdAt: new Date(0),
      status: 'ACTIVE',
    });
    const profile = await service.getOwnProfile('id');
    expect(profile).not.toHaveProperty('status');
    expect(profile).not.toHaveProperty('passwordHash');
    const query = prisma.user.findUnique.mock.calls[0][0] as {
      select: Record<string, boolean>;
    };
    expect(query.select).toMatchObject({
      email: true,
      phone: true,
      status: true,
    });
    expect(query.select).not.toHaveProperty('passwordHash');
  });

  it('rejects missing or inactive owner accounts', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.getOwnProfile('missing')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    prisma.user.findUnique.mockResolvedValue({ status: 'SUSPENDED' });
    await expect(service.getOwnProfile('inactive')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('updates only supplied profile fields and retains other values', async () => {
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.findUnique.mockResolvedValue({
      id: 'id',
      displayName: 'New Name',
      avatarColour: 'blue',
      fullName: 'Player',
      email: 'player@example.com',
      phone: '+14155550123',
      emailVerifiedAt: null,
      createdAt: new Date(0),
      status: 'ACTIVE',
    });
    await service.updateOwnProfile('id', { displayName: 'New Name' });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'id', status: 'ACTIVE' },
      data: { displayName: 'New Name' },
    });
  });

  it('rejects empty updates', async () => {
    await expect(service.updateOwnProfile('id', {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('returns only public identity and hides unavailable accounts', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'id',
      displayName: 'Player',
      avatarColour: 'blue',
    });
    const profile = await service.getPublicProfile('id');
    expect(profile).toEqual({
      id: 'id',
      displayName: 'Player',
      avatarColour: 'blue',
    });
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { id: 'id', status: 'ACTIVE' },
      select: { id: true, displayName: true, avatarColour: true },
    });
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(service.getPublicProfile('inactive')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('UpdateProfileDto validation', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const validate = (value: object) =>
    pipe.transform(value, { type: 'body', metatype: UpdateProfileDto });

  it('trims a Unicode display name', async () => {
    const dto = (await validate({
      displayName: '  さいころ  ',
    })) as UpdateProfileDto;
    expect(dto.displayName).toBe('さいころ');
  });

  it.each([
    { displayName: '' },
    { displayName: '   ' },
    { displayName: 'x'.repeat(31) },
    { displayName: '<script>alert(1)</script>' },
    { avatarColour: 'url(javascript:alert(1))' },
  ])('rejects invalid profile input %#', async (body) => {
    await expect(validate(body)).rejects.toThrow();
  });

  it('rejects protected and unknown fields', async () => {
    for (const key of [
      'email',
      'phone',
      'status',
      'passwordHash',
      'role',
      'id',
    ]) {
      await expect(
        validate({ displayName: 'Player', [key]: 'attacker-value' }),
      ).rejects.toThrow();
    }
  });
});
