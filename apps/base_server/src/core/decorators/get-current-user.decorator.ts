import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtPayload, JwtPayloadWithRt } from '../types/jwt-payload';

export const GetCurrentUser = createParamDecorator(
  (
    data: keyof JwtPayload | keyof JwtPayloadWithRt | undefined,
    context: ExecutionContext,
  ) => {
    const request = context.switchToHttp().getRequest();
    const user = request.user as JwtPayload | JwtPayloadWithRt | undefined;

    if (!user) {
      throw new UnauthorizedException();
    }

    if (data) {
      return (user as any)[data];
    }

    return user;
  },
);

