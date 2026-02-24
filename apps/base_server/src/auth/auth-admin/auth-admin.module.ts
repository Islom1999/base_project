import { Module } from '@nestjs/common';
import { AtStrategyAdmin, RtStrategyAdmin } from './strategies';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { AuthAdminController } from './auth-admin.controller';
import { AuthAdminService } from './auth-admin.service';
import {
  Admin,
  AdminSession,
  AdminRole,
  AdminPermission,
  AdminRolePermission,
  AdminUserRole,
} from '../../entities';

@Module({
  controllers: [AuthAdminController],
  providers: [AuthAdminService, RtStrategyAdmin, AtStrategyAdmin],
  imports: [
    TypeOrmModule.forFeature([
      Admin,
      AdminSession,
      AdminRole,
      AdminPermission,
      AdminRolePermission,
      AdminUserRole,
    ]),
    JwtModule.register({}),
  ],
})
export class AuthAdminModule {}

