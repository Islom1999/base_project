import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  GetCurrentUser,
  GetCurrentUserId,
  Public,
  RtGuard,
  Tokens,
} from '../../core';
import { AuthAdminService } from './auth-admin.service';
import { AuthAdminSignUpDto, AuthAdminSignInDto } from './dto/auth-admin.dto';
import { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserAgentInfo } from '../auth-user/auth-user.service';

@ApiTags('Admin Auth')
@ApiBearerAuth()
@Controller('admin/auth')
export class AuthAdminController {
  constructor(private _service: AuthAdminService) {}

  @Public()
  @Post('signup/local')
  @HttpCode(HttpStatus.CREATED)
  signupLocal(
    @Body() dto: AuthAdminSignUpDto,
    @Req() req: Request,
  ): Promise<Tokens> {
    const userAgent = this.extractUserAgent(req);
    return this._service.signupLocal(dto, userAgent);
  }

  @Public()
  @Post('signin/local')
  @HttpCode(HttpStatus.OK)
  signinLocal(
    @Body() dto: AuthAdminSignInDto,
    @Req() req: Request,
  ): Promise<Tokens> {
    const userAgent = this.extractUserAgent(req);
    return this._service.signinLocal(dto, userAgent);
  }

  @ApiBearerAuth()
  @Get('profile')
  @HttpCode(HttpStatus.OK)
  profile(@GetCurrentUserId() userId: string) {
    return this._service.profile(userId);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(
    @GetCurrentUserId() userId: string,
    @GetCurrentUser('sessionId') sessionId: string,
  ): Promise<boolean> {
    return this._service.logout(userId, sessionId);
  }

  @Get('sessions')
  @HttpCode(HttpStatus.OK)
  sessions(
    @GetCurrentUserId() userId: string,
    @GetCurrentUser('sessionId') currentSessionId: string,
  ) {
    return this._service.sessions(userId, currentSessionId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.OK)
  revokeSession(
    @GetCurrentUserId() userId: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this._service.revokeSession(userId, sessionId);
  }

  @ApiBearerAuth()
  @Public()
  @UseGuards(RtGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refreshTokens(
    @GetCurrentUserId() userId: string,
    @GetCurrentUser('sessionId') sessionId: string,
    @GetCurrentUser('refreshToken') refreshToken: string,
    @Req() req: Request,
  ): Promise<Tokens> {
    const userAgent = this.extractUserAgent(req);
    return this._service.refreshTokens(
      userId,
      sessionId,
      refreshToken,
      userAgent,
    );
  }

  private extractUserAgent(req: Request): UserAgentInfo {
    const ua = req.headers['user-agent'] || '';
    return {
      browser: 'unknown',
      version: 'unknown',
      os: 'unknown',
      source: ua,
      platform: 'unknown',
      isMobile: false,
      isDesktop: true,
      ip: req.ip,
    };
  }
}

