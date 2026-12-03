import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

// Extend the session/JWT to carry the user id and role everywhere.
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }

  interface User {
    role: Role;
  }
}

// JWT lives in @auth/core/jwt (next-auth/jwt only re-exports it), so the
// augmentation must target the core module to merge into the same interface.
declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}
