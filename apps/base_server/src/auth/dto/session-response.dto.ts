export class SessionResponseDto {
  id: string;
  ip_address?: string;
  user_agent?: string;
  created_at: Date;
  last_used_at?: Date;
  expires_at: Date;
  is_active: boolean;
  is_current: boolean;
}

