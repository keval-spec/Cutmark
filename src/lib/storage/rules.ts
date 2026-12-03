/** What can be uploaded, by purpose (validated before issuing an upload URL). */
export const UPLOAD_RULES = {
  logo: {
    label: "Logo / image",
    maxBytes: 5 * 1024 * 1024,
    types: { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/svg+xml": ".svg" } as Record<string, string>,
  },
  artwork: {
    label: "Finished artwork",
    maxBytes: 10 * 1024 * 1024,
    types: {
      "application/pdf": ".pdf",
      "image/svg+xml": ".svg",
      "image/png": ".png",
      "application/postscript": ".ai",
      "application/illustrator": ".ai",
    } as Record<string, string>,
  },
  csv: {
    label: "CSV data",
    maxBytes: 1 * 1024 * 1024,
    types: { "text/csv": ".csv", "application/vnd.ms-excel": ".csv", "text/plain": ".csv" } as Record<string, string>,
  },
  /** Admin-only: studio-prepared proof previews, stored in the proofs bucket. */
  proof: {
    label: "Proof preview",
    maxBytes: 10 * 1024 * 1024,
    types: { "image/png": ".png", "image/jpeg": ".jpg", "application/pdf": ".pdf" } as Record<string, string>,
  },
} as const;

export type UploadPurpose = keyof typeof UPLOAD_RULES;

/** Browsers report .ai files inconsistently — fall back to the extension. */
export function resolveContentType(purpose: UploadPurpose, filename: string, reported: string): string | null {
  const types = UPLOAD_RULES[purpose].types;
  if (types[reported]) return reported;
  const ext = filename.toLowerCase().slice(filename.lastIndexOf("."));
  const match = Object.entries(types).find(([, e]) => e === ext);
  return match ? match[0] : null;
}

/** Max CSV rows per merge job (keeps generation inside Vercel's function time). */
export const MAX_CSV_ROWS = 300;
