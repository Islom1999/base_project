import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../core/base/base.entity';
import { AdminRolePermission } from './admin-role-permission.entity';
import { AdminUserRole } from './admin-user-role.entity';

@Entity('admin_roles')
@Index('idx_admin_role_slug', ['slug'], { unique: true })
export class AdminRole extends BaseEntity {
  @Column()
  name: string;

  @Column()
  slug: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ default: false })
  is_system: boolean;

  @OneToMany(
    () => AdminRolePermission,
    (permission_link) => permission_link.role,
  )
  permission_links: AdminRolePermission[];

  @OneToMany(() => AdminUserRole, (user_link) => user_link.role)
  user_links: AdminUserRole[];
}

