import type { OrderDetail } from "@/lib/orders/queries";
import type { ProofView } from "@/components/orders/proof-viewer";

const url = (bucket: string, key: string) => `/api/files/${bucket}/${key}`;

/** Serialise proofs for the client viewer. */
export function toProofViews(item: OrderDetail["items"][number]): ProofView[] {
  return item.proofs.map((p) => ({
    id: p.id,
    version: p.version,
    status: p.status,
    note: p.note,
    createdAt: p.createdAt.toISOString(),
    createdBy: p.createdBy?.name ?? null,
    doc: p.doc,
    previewUrl: p.previewPath ? url("proofs", p.previewPath) : null,
    decisions: p.decisions.map((d) => ({
      id: d.id,
      decision: d.decision,
      comment: d.comment,
      createdAt: d.createdAt.toISOString(),
      user: d.user.name,
    })),
  }));
}

export function csvView(item: OrderDetail["items"][number]) {
  return item.csvPath
    ? { url: url("uploads", item.csvPath), rows: item.csvRows ?? 0, mapping: (item.csvMapping as Record<string, string>) ?? {} }
    : null;
}

export function optionLabels(item: OrderDetail["items"][number]) {
  return item.params.optionGroups
    .map((g) => {
      const c = g.choices.find((x) => x.id === item.config.options[g.id]);
      return c ? { group: g.label, label: c.label } : null;
    })
    .filter((x): x is { group: string; label: string } => !!x);
}
