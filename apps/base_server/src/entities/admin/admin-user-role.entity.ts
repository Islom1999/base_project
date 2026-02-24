import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  RelationId,
} from 'typeorm';
import { BaseEntity } from '../../core/base/base.entity';
import { Admin } from './admin.entity';
import { AdminRole } from './admin-role.entity';

@Entity('admin_user_roles')
@Index('idx_admin_user_role_unique', ['admin', 'role'], { unique: true })
export class AdminUserRole extends BaseEntity {
  @RelationId((link: AdminUserRole) => link.admin)
  admin_id: string;

  @ManyToOne(() => Admin, (admin) => admin.role_links, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'admin_id' })
  admin: Admin;

  @RelationId((link: AdminUserRole) => link.role)
  admin_role_id: string;

  @ManyToOne(() => AdminRole, (role) => role.user_links, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'admin_role_id' })
  role: AdminRole;

  @Column({ nullable: true })
  assigned_by?: string;

  @Column({ type: 'jsonb', nullable: true })
  scope?: Record<string, any>;
}

