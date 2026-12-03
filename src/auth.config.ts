import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe auth configuration. Contains NO database or bcrypt imports so it
 * can run inside the proxy (edge) layer. The full config in auth.ts extends
 * this with the Credentials provider that touches Prisma at sign-in time.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  callbacks: {
    // Persist id + role onto the token at sign-in.
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
      }
      return token;
    },
    // Expose id + role on the session object read by the app.
    session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
