import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { DataSource } from 'typeorm';
import { JwtPayload } from '../types/jwt-payload';
import { AdminSession } from '../../entities/admin/admin-session.entity';
import { UserSession } from '../../entities/user/user-session.entity';

@Injectable()
export class AtGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector, private dataSource: DataSource) {
    super();
  }

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const activated = (await super.canActivate(context)) as boolean;
    if (!activated) {
      return false;
    }

    const request = context.switchToHttp().getRequest();
    const payload = request.user as JwtPayload | undefined;

    if (!payload?.sessionId || !payload?.tokenType) {
      throw new UnauthorizedException('Session info missing');
    }
    if (payload.tokenType !== 'admin' && payload.tokenType !== 'user') {
      throw new UnauthorizedException('Unsupported token');
    }

    const now = new Date();
    if (payload.tokenType === 'admin') {
      const repo = this.dataSource.getRepository(AdminSession);
      const session = await repo.findOne({
        where: { id: payload.sessionId },
        relations: { admin: true },
      });
      if (
        !session ||
        session.admin?.id !== payload.sub ||
        !session.is_active
      ) {
        throw new UnauthorizedException('Session inactive');
      }
      if (session.expires_at <= now) {
        await repo.update(session.id, { is_active: false });
        throw new UnauthorizedException('Session expired');
      }
      await repo.update(session.id, { last_used_at: now });
      request.currentSession = session;
      return true;
    }

    const repo = this.dataSource.getRepository(UserSession);
    const session = await repo.findOne({
      where: { id: payload.sessionId },
      relations: { user: true },
    });
    if (!session || session.user?.id !== payload.sub || !session.is_active) {
      throw new UnauthorizedException('Session inactive');
    }
    if (session.expires_at <= now) {
      await repo.update(session.id, { is_active: false });
      throw new UnauthorizedException('Session expired');
    }
    await repo.update(session.id, { last_used_at: now });
    request.currentSession = session;
    return true;
  }
}
