import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../core/base/base.entity';
import { AdminSession } from './admin-session.entity';
import { AdminUserRole } from './admin-user-role.entity';

@Entity('admins')
@Index('idx_admins_email', ['email'], { unique: true })
export class Admin extends BaseEntity {
  @Column()
  email: string;

  @Column()
  full_name: string;

  @Column()
  password_hash: string;

  @Column({ default: true })
  is_active: boolean;

  @Column({ type: 'timestamp', nullable: true })
  last_login_at?: Date;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  @OneToMany(() => AdminSession, (session) => session.admin)
  sessions: AdminSession[];

  @OneToMany(() => AdminUserRole, (link) => link.admin)
  role_links: AdminUserRole[];
}

