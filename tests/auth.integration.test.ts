import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authState, req, signInAs } from "./helpers";

vi.mock("@/auth", () => ({ auth: async () => authState.session }));

import { prisma } from "@/lib/prisma";
import { seedDemo } from "@/lib/demo/seed";
import { verifyPassword } from "@/lib/password";
import { safeNext } from "@/lib/auth/next-url";
import { POST as register } from "@/app/api/auth/register/route";
import { PATCH as patchProfile } from "@/app/api/account/profile/route";
import { POST as changePassword } from "@/app/api/account/password/route";
import { GET as cartCount } from "@/app/api/cart/count/route";

beforeAll(async () => {
  await seedDemo(prisma);
}, 60_000);

beforeEach(() => signInAs(null));

describe("registration", () => {
  it("creates a CUSTOMER with a hashed password and a welcome notification", async () => {
    const res = await register(req("/api/auth/register", { method: "POST", json: { name: "New Maker", email: "NEW@Maker.test", password: "abc12345", role: "ADMIN" } }));
    expect(res.status).toBe(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "new@maker.test" }, include: { notifications: true } });
    expect(user.role).toBe("CUSTOMER"); // role in the body is ignored
    expect(user.passwordHash).not.toBe("abc12345");
    expect(await verifyPassword("abc12345", user.passwordHash)).toBe(true);
    expect(user.notifications).toHaveLength(1);
  });

  it("rejects duplicate emails with 409", async () => {
    const res = await register(req("/api/auth/register", { method: "POST", json: { name: "Dup", email: "aarav@cutmark.test", password: "abc12345" } }));
    expect(res.status).toBe(409);
  });

  it("validates weak passwords and bad emails", async () => {
    const weak = await register(req("/api/auth/register", { method: "POST", json: { name: "X Y", email: "x@y.test", password: "short" } }));
    expect(weak.status).toBe(400);
    const bad = await register(req("/api/auth/register", { method: "POST", json: { name: "X Y", email: "nope", password: "abc12345" } }));
    expect(bad.status).toBe(400);
  });
});

describe("account settings", () => {
  it("requires a session", async () => {
    const res = await patchProfile(req("/api/account/profile", { method: "PATCH", json: { name: "Hacker" } }));
    expect(res.status).toBe(401);
  });

  it("updates only the signed-in user's profile", async () => {
    const aarav = await prisma.user.findUniqueOrThrow({ where: { email: "aarav@cutmark.test" } });
    signInAs({ id: aarav.id, role: aarav.role });
    const res = await patchProfile(req("/api/account/profile", { method: "PATCH", json: { name: "Aarav S.", company: "MRC", phone: "+91 98200 11223" } }));
    expect(res.status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: aarav.id } })).name).toBe("Aarav S.");
  });

  it("changes password only with the correct current password", async () => {
    const priya = await prisma.user.findUniqueOrThrow({ where: { email: "priya@cutmark.test" } });
    signInAs({ id: priya.id, role: priya.role });
    const wrong = await changePassword(req("/api/account/password", { method: "POST", json: { currentPassword: "nope", newPassword: "newpass123" } }));
    expect(wrong.status).toBe(400);
    const ok = await changePassword(req("/api/account/password", { method: "POST", json: { currentPassword: "Customer!234", newPassword: "newpass123" } }));
    expect(ok.status).toBe(200);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: priya.id } });
    expect(await verifyPassword("newpass123", row.passwordHash)).toBe(true);
  });

  it("cart count is 0 when signed out", async () => {
    expect(await (await cartCount()).json()).toEqual({ count: 0 });
  });
});

describe("safeNext (open-redirect guard)", () => {
  it.each([
    ["/account/orders", "/account/orders"],
    ["//evil.com", null],
    ["https://evil.com", null],
    ["/\\evil.com", null],
    ["/login", null],
    [undefined, null],
  ])("%s → %s", (input, out) => expect(safeNext(input)).toBe(out));
});
