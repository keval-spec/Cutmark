import type { Metadata } from "next";
import { Phone, Mail, Clock, MapPin } from "lucide-react";
import { PageBanner } from "@/components/site/page-banner";
import { ContactForm } from "@/components/site/contact-form";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <>
      <PageBanner crumbs={[{ label: "Contact" }]} title="Talk to the studio" lead="Bulk jobs, event numbers, unusual materials — tell us what you are making." />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-12 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          {[
            { icon: Phone, k: "Phone", v: "+91 20 4000 1234" },
            { icon: Mail, k: "Email", v: "studio@cutmark.test" },
            { icon: Clock, k: "Hours", v: "Mon – Sat · 9 am – 7 pm" },
            { icon: MapPin, k: "Print floor", v: "Plot 12, Baner Road, Pune 411045" },
          ].map(({ icon: Icon, k, v }) => (
            <div key={k} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-5">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs text-muted">{k}</p>
                <p className="font-semibold">{v}</p>
              </div>
            </div>
          ))}
        </div>
        <ContactForm />
      </div>
    </>
  );
}
