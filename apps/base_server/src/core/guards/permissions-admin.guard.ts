import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AdminSession } from '../../entities/admin/admin-session.entity';
import { AdminPermission } from '../../entities/admin/admin-permission.entity';
import { AdminRolePermission } from '../../entities/admin/admin-role-permission.entity';
import { AdminUserRole } from '../../entities/admin/admin-user-role.entity';

@Injectable()
export class PermissionsAdminGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      'permissions_admin',
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const session = request.currentSession as AdminSession | undefined;

    if (!session || !session.admin) {
      throw new ForbiddenException('Admin session not found');
    }

    const adminId = session.admin.id;

    // Get all roles for this admin
    const userRoleRepo = this.dataSource.getRepository(AdminUserRole);
    const userRoles = await userRoleRepo.find({
      where: { admin: { id: adminId } },
      relations: { role: true },
    });

    if (userRoles.length === 0) {
      throw new ForbiddenException('No roles assigned to admin');
    }

    // Check if admin has super role (has all permissions)
    const hasSuperRole = userRoles.some(
      (ur) => ur.role.slug === 'super',
    );

    if (hasSuperRole) {
      return true;
    }

    // Get all permissions for admin's roles
    const rolePermissionRepo =
      this.dataSource.getRepository(AdminRolePermission);
    const permissionRepo = this.dataSource.getRepository(AdminPermission);

    const roleIds = userRoles.map((ur) => ur.role.id);
    const rolePermissions = await rolePermissionRepo.find({
      where: roleIds.map((roleId) => ({ role: { id: roleId } })),
      relations: { permission: true },
    });

    const permissionCodes = rolePermissions.map(
      (rp) => rp.permission.code,
    );

    // Check if admin has all required permissions
    const hasAllPermissions = requiredPermissions.every((permission) =>
      permissionCodes.includes(permission),
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException(
        `Missing required permissions: ${requiredPermissions.join(', ')}`,
      );
    }

    return true;
  }
}
