"use client";

export interface UploadResult {
  key: string;
  fileUrl: string;
  contentType: string;
}

/** Ask the server for a signed upload target, then PUT the file straight to storage. */
export async function uploadFile(file: File, purpose: "logo" | "artwork" | "csv" | "proof", orderId?: string): Promise<UploadResult> {
  const sign = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose, orderId, filename: file.name, contentType: file.type || "application/octet-stream", size: file.size }),
  });
  const target = await sign.json().catch(() => null);
  if (!sign.ok) throw new Error(target?.error?.message ?? "Upload was refused.");

  const put = await fetch(target.url, { method: target.method, headers: target.headers, body: file });
  if (!put.ok) {
    const err = await put.json().catch(() => null);
    throw new Error(err?.error?.message ?? err?.message ?? "Upload failed. Please try again.");
  }
  return { key: target.key, fileUrl: target.fileUrl, contentType: target.contentType };
}
