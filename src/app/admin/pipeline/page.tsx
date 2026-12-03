import { getPipeline } from "@/lib/admin/queries";
import { PipelineBoard } from "@/components/admin/pipeline-board";

export const metadata = { title: "Pipeline" };
export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const cards = await getPipeline();
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold">Production pipeline</h1>
        <p className="text-sm text-muted">Drag a job to the next stage (or use the arrows). Production is locked until the customer approves every proof.</p>
      </header>
      <PipelineBoard key={cards.map((c) => c.id + c.status).join()} cards={cards} />
    </div>
  );
}
