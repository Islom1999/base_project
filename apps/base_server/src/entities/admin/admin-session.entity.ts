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

@Entity('admin_sessions')
@Index('idx_admin_session_refresh', ['refresh_token'], { unique: true })
export class AdminSession extends BaseEntity {
  @RelationId((session: AdminSession) => session.admin)
  admin_id: string;

  @ManyToOne(() => Admin, (admin) => admin.sessions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'admin_id' })
  admin: Admin;

  @Column({ nullable: true })
  refresh_token?: string;

  @Column({ nullable: true })
  ip_address?: string;

  @Column({ nullable: true })
  user_agent?: string;

  @Column({ type: 'timestamp' })
  expires_at: Date;

  @Column({ type: 'timestamp', nullable: true })
  last_used_at?: Date;

  @Column({ default: true })
  is_active: boolean;
}

