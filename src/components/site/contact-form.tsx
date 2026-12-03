"use client";

import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** Demo contact form: validates and confirms locally (no message is sent). */
export function ContactForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-surface p-10 text-center">
        <CheckCircle2 className="h-12 w-12 text-fresh" />
        <p className="mt-4 text-xl font-bold">Thanks — message received</p>
        <p className="mt-1 text-muted">In this demo no email is sent, but the form flow is real.</p>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
      className="space-y-4 rounded-3xl border border-border bg-surface p-6 sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="c-name">Name</Label>
          <Input id="c-name" required minLength={2} autoComplete="name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-email">Email</Label>
          <Input id="c-email" type="email" required autoComplete="email" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-msg">What are you printing?</Label>
        <Textarea id="c-msg" required minLength={10} rows={6} placeholder="e.g. 1,200 race bibs for a 10K in March, with names from our entry list…" />
      </div>
      <Button type="submit" size="lg"><Send className="h-4 w-4" /> Send message</Button>
    </form>
  );
}
