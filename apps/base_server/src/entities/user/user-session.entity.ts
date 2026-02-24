import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  RelationId,
} from 'typeorm';
import { BaseEntity } from '../../core/base/base.entity';
import { User } from './user.entity';

@Entity('user_sessions')
@Index('idx_user_session_refresh', ['refresh_token'], { unique: true })
export class UserSession extends BaseEntity {
  @RelationId((session: UserSession) => session.user)
  user_id: string;

  @ManyToOne(() => User, (user) => user.sessions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;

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

