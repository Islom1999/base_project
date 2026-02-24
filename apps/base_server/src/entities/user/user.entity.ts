import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../core/base/base.entity';
import { UserSession } from './user-session.entity';

@Entity('users')
@Index('idx_users_email', ['email'], { unique: true })
export class User extends BaseEntity {
  @Column()
  email: string;

  @Column({ nullable: true })
  full_name?: string;

  @Column()
  password_hash: string;

  @Column({ default: true })
  is_active: boolean;

  @Column({ type: 'timestamp', nullable: true })
  last_login_at?: Date;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  @OneToMany(() => UserSession, (session) => session.user)
  sessions: UserSession[];
}
