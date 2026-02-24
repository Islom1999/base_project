import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtPayload } from '../types/jwt-payload';
import * as jwt from 'jsonwebtoken';

export const GetCurrentUserId = createParamDecorator(
  (_: undefined, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest();
    const user = request.user as JwtPayload | undefined;
    if (user?.sub) {
      return user.sub;
    }

    const token = request.headers.authorization?.split(' ')[1];
    if (!token) {
      throw new UnauthorizedException();
    }

    try {
      const decoded = jwt.decode(token) as JwtPayload;
      if (!decoded?.sub) {
        throw new UnauthorizedException();
      }
      return decoded.sub;
    } catch (e) {
      throw new UnauthorizedException();
    }
  },
);

