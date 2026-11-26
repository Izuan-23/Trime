import NextAuth, { DefaultSession, DefaultUser } from 'next-auth';
import { DefaultJWT } from 'next-auth/jwt';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      theme: string;
      avatarColor: string;
    } & DefaultSession['user'];
  }

  interface User extends DefaultUser {
    id: string;
    theme?: string;
    avatarColor?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    theme?: string;
    avatarColor?: string;
  }
}
