import { errors, handle, json } from "@/lib/api";
import { storage, verifyLocalToken } from "@/lib/storage";

/** Development-only upload target for the local storage driver. */
export async function PUT(req: Request) {
  return handle(async () => {
    if (storage().name !== "local") throw errors.notFound();
    const token = new URL(req.url).searchParams.get("token") ?? "";
    const payload = verifyLocalToken(token);
    if (!payload) throw errors.forbidden("Upload link expired or invalid.");
    const declared = Number(req.headers.get("content-length") ?? 0);
    if (declared > payload.maxBytes) throw errors.badRequest("File is too large.");
    const data = Buffer.from(await req.arrayBuffer());
    if (data.length > payload.maxBytes) throw errors.badRequest("File is too large.");
    await storage().put(payload.bucket, payload.key, data, payload.contentType);
    return json({ ok: true, size: data.length });
  });
}
