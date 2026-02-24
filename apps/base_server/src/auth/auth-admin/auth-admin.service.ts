import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { JwtPayload, Tokens, AdminRoleType } from '../../core';
import { AuthAdminSignUpDto, AuthAdminSignInDto } from './dto/auth-admin.dto';
import {
  Admin,
  AdminSession,
  AdminRole,
  AdminPermission,
  AdminRolePermission,
  AdminUserRole,
} from '../../entities';
import { SessionResponseDto } from '../dto/session-response.dto';
import { UserAgentInfo } from '../auth-user/auth-user.service';

@Injectable()
export class AuthAdminService {
  private readonly salt = 10;

  constructor(
    @InjectRepository(Admin)
    private readonly adminRepo: Repository<Admin>,
    @InjectRepository(AdminSession)
    private readonly sessionRepo: Repository<AdminSession>,
    @InjectRepository(AdminRole)
    private readonly roleRepo: Repository<AdminRole>,
    @InjectRepository(AdminPermission)
    private readonly permissionRepo: Repository<AdminPermission>,
    @InjectRepository(AdminRolePermission)
    private readonly rolePermissionRepo: Repository<AdminRolePermission>,
    @InjectRepository(AdminUserRole)
    private readonly userRoleRepo: Repository<AdminUserRole>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async signupLocal(
    dto: AuthAdminSignUpDto,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const adminCount = await this.adminRepo.count();
    const passwordHash = await bcrypt.hash(dto.password, this.salt);

    const role = await this.ensureRole(
      adminCount === 0 ? AdminRoleType.super : AdminRoleType.base,
    );

    const admin = this.adminRepo.create({
      email: dto.email.toLowerCase(),
      full_name: dto.name,
      password_hash: passwordHash,
      is_active: true,
      metadata: { created_via: 'signup', is_super: adminCount === 0 },
    });
    await this.adminRepo.save(admin);

    await this.linkAdminToRole(admin, role);

    return this.issueTokens(admin, userAgent);
  }

  async signinLocal(
    dto: AuthAdminSignInDto,
    userAgent: UserAgentInfo,
  ): Promise<Tokens & { user: Admin }> {
    const admin = await this.getAdminByEmail(dto.email.toLowerCase());

    if (!admin || !admin.is_active) {
      throw new HttpException('Access Denied', HttpStatus.UNAUTHORIZED);
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      admin.password_hash,
    );
    if (!passwordMatches) {
      throw new HttpException('Access Denied', HttpStatus.UNAUTHORIZED);
    }

    await this.adminRepo.update(admin.id, { last_login_at: new Date() });

    const tokens = await this.issueTokens(admin, userAgent);
    return { ...tokens, user: admin };
  }

  async profile(userId: string): Promise<Admin> {
    const admin = await this.getAdminById(userId);

    if (!admin) {
      throw new HttpException('Admin not found', HttpStatus.NOT_FOUND);
    }

    return admin;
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
      where: { admin: { id: userId } },
      order: { created_at: 'DESC' },
    });

    return sessions.map((session) =>
      this.mapSession(session, currentSessionId),
    );
  }

  async revokeSession(userId: string, sessionId: string): Promise<boolean> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId },
      relations: { admin: true },
    });

    if (!session || session.admin?.id !== userId) {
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
      relations: { admin: true },
    });

    if (!session || session.admin?.id !== userId) {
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
    admin: Admin,
    userAgent: UserAgentInfo,
  ): Promise<AdminSession> {
    const expiresAt = new Date(Date.now() + this.getRefreshTtlMs());
    const session = this.sessionRepo.create({
      admin,
      ip_address: userAgent?.ip,
      user_agent: userAgent?.source,
      expires_at: expiresAt,
      last_used_at: new Date(),
      is_active: true,
    });

    return this.sessionRepo.save(session);
  }

  private async issueTokens(
    admin: Admin,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const session = await this.createSession(admin, userAgent);

    const payload: JwtPayload = {
      sub: admin.id,
      email: admin.email,
      sessionId: session.id,
      tokenType: 'admin',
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
    session: AdminSession,
    userAgent: UserAgentInfo,
  ): Promise<Tokens> {
    const payload: JwtPayload = {
      sub: session.admin.id,
      email: session.admin.email,
      sessionId: session.id,
      tokenType: 'admin',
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

  private async getAdminByEmail(email: string): Promise<Admin | null> {
    return this.adminRepo.findOne({ where: { email } });
  }

  private async getAdminById(id: string): Promise<Admin | null> {
    return this.adminRepo.findOne({ where: { id } });
  }

  private async deactivateSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<void> {
    await this.sessionRepo.update(
      { admin: { id: userId }, id: currentSessionId },
      { is_active: false },
    );
  }

  private mapSession(
    session: AdminSession,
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

  private async ensureRole(roleType: AdminRoleType): Promise<AdminRole> {
    let role = await this.roleRepo.findOne({ where: { slug: roleType } });

    if (!role) {
      role = await this.roleRepo.save(
        this.roleRepo.create({
          name: roleType,
          slug: roleType,
          description: roleType,
          is_system: true,
        }),
      );
    }

    const permission = await this.ensurePermission(roleType);
    const existingLink = await this.rolePermissionRepo.findOne({
      where: {
        role: { id: role.id },
        permission: { id: permission.id },
      },
    });

    if (!existingLink) {
      await this.rolePermissionRepo.save(
        this.rolePermissionRepo.create({
          role,
          permission,
        }),
      );
    }

    return role;
  }

  private async ensurePermission(
    code: AdminRoleType,
  ): Promise<AdminPermission> {
    let permission = await this.permissionRepo.findOne({
      where: { code },
    });

    if (!permission) {
      permission = await this.permissionRepo.save(
        this.permissionRepo.create({
          code,
          name: code,
          description: code,
        }),
      );
    }

    return permission;
  }

  private async linkAdminToRole(
    admin: Admin,
    role: AdminRole,
  ): Promise<void> {
    const existingLink = await this.userRoleRepo.findOne({
      where: {
        admin: { id: admin.id },
        role: { id: role.id },
      },
    });

    if (!existingLink) {
      await this.userRoleRepo.save(
        this.userRoleRepo.create({
          admin,
          role,
        }),
      );
    }
  }
}

