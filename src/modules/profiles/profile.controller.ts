import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import type { AuthenticatedRequest } from '../../shared/interfaces/authenticated-request.interface.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { ProfileService } from './profile.service.js';

@ApiTags('Player profiles')
@Controller('users')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get('me')
  @ApiBearerAuth()
  getOwnProfile(
    @CurrentUser() user: NonNullable<AuthenticatedRequest['user']>,
  ) {
    return this.profiles.getOwnProfile(user.userId);
  }

  @Patch('me')
  @ApiBearerAuth()
  updateOwnProfile(
    @CurrentUser() user: NonNullable<AuthenticatedRequest['user']>,
    @Body() body: UpdateProfileDto,
  ) {
    return this.profiles.updateOwnProfile(user.userId, body);
  }

  @Get(':userId/public')
  getPublicProfile(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.profiles.getPublicProfile(userId);
  }
}
