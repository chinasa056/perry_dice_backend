import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service.js';
import { PROFILE_SELECT, PUBLIC_PROFILE_SELECT } from './profile.constants.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getOwnProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { ...PROFILE_SELECT, status: true },
    });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException();
    return {
      id: user.id,
      displayName: user.displayName,
      avatarColour: user.avatarColour,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
    };
  }

  async updateOwnProfile(userId: string, input: UpdateProfileDto) {
    const data: { displayName?: string; avatarColour?: string | null } = {};
    if (input.displayName !== undefined) data.displayName = input.displayName;
    if (input.avatarColour !== undefined)
      data.avatarColour = input.avatarColour;
    if (!Object.keys(data).length)
      throw new BadRequestException(
        'At least one profile field must be provided',
      );

    const result = await this.prisma.user.updateMany({
      where: { id: userId, status: 'ACTIVE' },
      data,
    });
    if (result.count !== 1) throw new UnauthorizedException();
    return this.getOwnProfile(userId);
  }

  async getPublicProfile(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: 'ACTIVE' },
      select: PUBLIC_PROFILE_SELECT,
    });
    if (!user) throw new NotFoundException('Player not found');
    return user;
  }
}
