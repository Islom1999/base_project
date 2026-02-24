import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  RelationId,
} from 'typeorm';
import { AdminPermission } from './admin-permission.entity';
import { BaseEntity } from '../../core/base/base.entity';
import { AdminRole } from './admin-role.entity';

@Entity('admin_role_permissions')
@Index('idx_admin_role_permission_unique', ['role', 'permission'], {
  unique: true,
})
export class AdminRolePermission extends BaseEntity {
  @RelationId(
    (role_permission: AdminRolePermission) => role_permission.role,
  )
  admin_role_id: string;

  @ManyToOne(() => AdminRole, (role) => role.permission_links, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'admin_role_id' })
  role: AdminRole;

  @RelationId(
    (rolePermission: AdminRolePermission) => rolePermission.permission,
  )
  admin_permission_id: string;

  @ManyToOne(() => AdminPermission, (permission) => permission.role_links, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'admin_permission_id' })
  permission: AdminPermission;

  @Column({ type: 'jsonb', nullable: true })
  constraints?: Record<string, any>;
}

