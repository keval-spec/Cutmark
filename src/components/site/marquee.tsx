import { Asterisk } from "lucide-react";

export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-accent via-[#ff6a2b] to-[#ff9a3c] py-5 text-white">
      <div className="animate-marquee flex w-max gap-10 whitespace-nowrap font-display text-xl font-bold uppercase tracking-wide md:text-2xl">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-10">
            {t}
            <Asterisk className="h-6 w-6 text-ink/70" />
          </span>
        ))}
      </div>
    </div>
  );
}
