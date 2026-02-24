export type JwtPayload = {
  sub: string;
  email: string;
  sessionId: string;
  tokenType: 'admin' | 'user';
};

export type JwtPayloadWithRt = JwtPayload & { refreshToken: string };

export type Tokens = {
  access_token: string;
  refresh_token: string;
};

