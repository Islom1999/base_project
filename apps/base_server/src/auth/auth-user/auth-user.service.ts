import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { JwtPayload, Tokens } from '../../core';
import { AuthUserSignUpDto, AuthUserSignInDto } from './dto/auth-user.dto';
import { User, UserSession } from '../../entities';
import { SessionResponseDto } from '../dto/session-response.dto';

export interface UserAgentInfo {
  browser: string;
  version: string;
  os: string;
  source: string;
  platform: string;
  isMobile: boolean;
  isDesktop: boolean;
  isBot?: boolean;
  ip?: string;
}

@Injectable()
export class AuthUserService {
  private readonly salt = 10;

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(UserSession)
    private readonly sessionRepo: Repository<UserSession>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async signupLocal(
    dto: AuthUserSignUpDto,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const existingUser = await this.userRepo.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new HttpException('User already exists', HttpStatus.CONFLICT);
    }

    const passwordHash = await bcrypt.hash(dto.password, this.salt);

    const user = this.userRepo.create({
      email: dto.email.toLowerCase(),
      full_name: dto.full_name,
      password_hash: passwordHash,
      is_active: true,
      metadata: { created_via: 'signup' },
    });
    await this.userRepo.save(user);

    return this.issueTokens(user, userAgent);
  }

  async signinLocal(
    dto: AuthUserSignInDto,
    userAgent: UserAgentInfo,
  ): Promise<Tokens & { user: User }> {
    const user = await this.getUserByEmail(dto.email.toLowerCase());

    if (!user || !user.is_active) {
      throw new HttpException('Access Denied', HttpStatus.UNAUTHORIZED);
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );
    if (!passwordMatches) {
      throw new HttpException('Access Denied', HttpStatus.UNAUTHORIZED);
    }

    await this.userRepo.update(user.id, { last_login_at: new Date() });

    const tokens = await this.issueTokens(user, userAgent);
    return { ...tokens, user };
  }

  async profile(userId: string): Promise<User> {
    const user = await this.getUserById(userId);

    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    return user;
  }

  async logout(userId: string, sessionId: string): Promise<boolean> {
    await this.deactivateSessions(userId, sessionId);
    return true;
  }

  async sessions(
    userId: string,
    currentSessionId: string,
  ): Promise<SessionResponseDto[]> {
    const sessions = await this.sessionRepo.find({
      where: { user: { id: userId } },
      order: { created_at: 'DESC' },
    });

    return sessions.map((session) =>
      this.mapSession(session, currentSessionId),
    );
  }

  async revokeSession(userId: string, sessionId: string): Promise<boolean> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId },
      relations: { user: true },
    });

    if (!session || session.user?.id !== userId) {
      throw new HttpException('Session not found', HttpStatus.NOT_FOUND);
    }

    if (session.is_active) {
      await this.sessionRepo.update(session.id, { is_active: false });
    }

    return true;
  }

  async refreshTokens(
    userId: string,
    sessionId: string,
    rt: string,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId },
      relations: { user: true },
    });

    if (!session || session.user?.id !== userId) {
      throw new HttpException('Access Denied', HttpStatus.UNAUTHORIZED);
    }

    if (!session.is_active || session.expires_at <= new Date()) {
      await this.sessionRepo.update(session.id, { is_active: false });
      throw new HttpException('Session expired', HttpStatus.UNAUTHORIZED);
    }

    const matches = await bcrypt.compare(rt, session.refresh_token ?? '');
    if (!matches) {
      throw new HttpException('Access Denied', HttpStatus.UNAUTHORIZED);
    }

    return this.rotateSessionTokens(session, userAgent);
  }

  private async createSession(
    user: User,
    userAgent: UserAgentInfo,
  ): Promise<UserSession> {
    const expiresAt = new Date(Date.now() + this.getRefreshTtlMs());
    const session = this.sessionRepo.create({
      user,
      ip_address: userAgent?.ip,
      user_agent: userAgent?.source,
      expires_at: expiresAt,
      last_used_at: new Date(),
      is_active: true,
    });

    return this.sessionRepo.save(session);
  }

  private async issueTokens(
    user: User,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const session = await this.createSession(user, userAgent);

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      sessionId: session.id,
      tokenType: 'user',
    };

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(payload as Record<string, any>, {
        secret: this.config.get<string>('AT_SECRET'),
        expiresIn: this.config.get<string>('AT_EXPIRES_IN', '15m'),
      } as any),
      this.jwtService.signAsync(payload as Record<string, any>, {
        secret: this.config.get<string>('RT_SECRET'),
        expiresIn: this.config.get<string>('RT_EXPIRES_IN', '7d'),
      } as any),
    ]);

    await this.sessionRepo.update(session.id, {
      refresh_token: await bcrypt.hash(refresh_token, this.salt),
    });

    return { access_token, refresh_token };
  }

  private async rotateSessionTokens(
    session: UserSession,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const payload: JwtPayload = {
      sub: session.user.id,
      email: session.user.email,
      sessionId: session.id,
      tokenType: 'user',
    };

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(payload as Record<string, any>, {
        secret: this.config.get<string>('AT_SECRET'),
        expiresIn: this.config.get<string>('AT_EXPIRES_IN', '15m'),
      } as any),
      this.jwtService.signAsync(payload as Record<string, any>, {
        secret: this.config.get<string>('RT_SECRET'),
        expiresIn: this.config.get<string>('RT_EXPIRES_IN', '7d'),
      } as any),
    ]);

    await this.sessionRepo.update(session.id, {
      refresh_token: await bcrypt.hash(refresh_token, this.salt),
      expires_at: new Date(Date.now() + this.getRefreshTtlMs()),
      last_used_at: new Date(),
      is_active: true,
    });

    return { access_token, refresh_token };
  }

  private async getUserByEmail(email: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { email } });
  }

  private async getUserById(id: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { id } });
  }

  private async deactivateSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<void> {
    await this.sessionRepo.update(
      { user: { id: userId }, id: currentSessionId },
      { is_active: false },
    );
  }

  private mapSession(
    session: UserSession,
    currentSessionId: string,
  ): SessionResponseDto {
    return {
      id: session.id,
      ip_address: session.ip_address,
      user_agent: session.user_agent,
      created_at: session.created_at,
      last_used_at: session.last_used_at,
      expires_at: session.expires_at,
      is_active: session.is_active,
      is_current: session.id === currentSessionId,
    };
  }

  private getRefreshTtlMs(): number {
    const ttl = this.config.get<string>('RT_EXPIRES_IN', '7d');
    const days = parseInt(ttl.replace('d', ''), 10);
    return days * 24 * 60 * 60 * 1000;
  }
}

