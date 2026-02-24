import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../core/base/base.entity';
import { AdminRolePermission } from './admin-role-permission.entity';

@Entity('admin_permissions')
@Index('idx_admin_permission_code', ['code'], { unique: true })
export class AdminPermission extends BaseEntity {
  @Column()
  code: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ nullable: true })
  module?: string;

  @OneToMany(
    () => AdminRolePermission,
    (permission_link) => permission_link.permission,
  )
  role_links: AdminRolePermission[];
}

