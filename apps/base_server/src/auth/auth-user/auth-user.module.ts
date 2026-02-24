import { Module } from '@nestjs/common';
import { AtStrategyUser, RtStrategyUser } from './strategies';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { AuthUserController } from './auth-user.controller';
import { AuthUserService } from './auth-user.service';
import { User, UserSession } from '../../entities';

@Module({
  controllers: [AuthUserController],
  providers: [AuthUserService, RtStrategyUser, AtStrategyUser],
  imports: [
    TypeOrmModule.forFeature([User, UserSession]),
    JwtModule.register({}),
  ],
})
export class AuthUserModule {}

