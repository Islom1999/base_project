import { Module } from '@nestjs/common';
import { AuthAdminModule } from './auth-admin/auth-admin.module';
import { AuthUserModule } from './auth-user/auth-user.module';

@Module({
  imports: [AuthAdminModule, AuthUserModule],
})
export class AuthModule {}

