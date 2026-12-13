"use client";
import { useState } from "react";
import Link from "next/link";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { InfoIcon, ShieldIcon, UsersIcon, CalendarIcon, SparkleIcon, BikeIcon } from "@/components/icons";
import { useApp } from "@/lib/app-context";

const FAQS = [
  {
    q: "How does delivery tracking work?",
    a: "Orders move through Confirmed → Preparing → Ready → Picked up → On the way → Delivered. In Dashbite this progression is simulated with timers, so you can watch a full delivery in about two minutes. The tracking page polls automatically and shows your dasher's card plus a route schematic.",
  },
  {
    q: "Are payments real?",
    a: "No. Dashbite uses a simulated payment processor. Use test card 4242 4242 4242 4242 to approve, or 4000 0000 0000 0002 to see a decline. No real charge ever occurs.",
  },
  {
    q: "How do group orders work?",
    a: "Open any restaurant and tap “Group order”. You'll get a 6-character code — share it with friends. Everyone joins with the code, adds their own items from the same menu, and the host checks out once. Only the host can pay or close the group.",
  },
  {
    q: "Can I schedule an order for later?",
    a: "Yes — at checkout, pick a time slot up to 7 days ahead. Your order is created as “Scheduled” and fires automatically when the slot arrives (simulated).",
  },
  {
    q: "What is Dashbite Pass?",
    a: "A simulated subscription ($9.99/mo) that waives delivery fees on every order. The Pass page tracks your lifetime savings, this month's savings, and your break-even point in orders.",
  },
  {
    q: "How do allergen filters work?",
    a: "Every menu item carries nutrition data (calories, protein) and allergen tags. Filter a menu by allergen or vegetarian/vegan to hide items that don't fit. Always confirm allergies with the restaurant directly — filters are a convenience, not a guarantee.",
  },
  {
    q: "Which areas do you deliver to?",
    a: "Simulated delivery zones cover ZIP codes 94110, 94107, 94103, 94114, 94115, 94117, 94122, 94118, 94131 and 94134 (San Francisco). Addresses outside these ZIPs can't check out.",
  },
];

export default function HelpPage() {
  const { toast } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSent(true);
    toast("Message received (simulated support inbox)");
  }

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-[28px] font-black tracking-tight">Help &amp; FAQ</h1>
      <p className="text-sm text-text-secondary mt-1.5 max-w-xl">Everything about ordering, tracking, group orders and Pass — plus a simulated support inbox.</p>

      <div className="grid sm:grid-cols-3 gap-3 mt-7">
        <div className="border border-border-subtle rounded-2xl p-4">
          <BikeIcon size={22} className="text-accent" />
          <p className="font-bold text-sm mt-2">Live tracking</p>
          <p className="text-[13px] text-text-secondary mt-0.5">Status timeline, dasher card and route schematic on every order.</p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-4">
          <UsersIcon size={22} className="text-accent" />
          <p className="font-bold text-sm mt-2">Group orders</p>
          <p className="text-[13px] text-text-secondary mt-0.5">Shared carts with a host checkout. <Link href="/groups" className="font-semibold text-accent hover:underline">Try it</Link></p>
        </div>
        <div className="border border-border-subtle rounded-2xl p-4">
          <SparkleIcon size={22} className="text-accent" />
          <p className="font-bold text-sm mt-2">Dashbite Pass</p>
          <p className="text-[13px] text-text-secondary mt-0.5">$0 delivery fees with a savings counter. <Link href="/account/pass" className="font-semibold text-accent hover:underline">See savings</Link></p>
        </div>
      </div>

      <section className="mt-8" aria-label="Frequently asked questions">
        <h2 className="font-bold text-[19px] mb-3">Frequently asked questions</h2>
        <div className="border border-border-subtle rounded-2xl divide-y divide-border-subtle overflow-hidden">
          {FAQS.map((f, i) => {
            const open = openIdx === i;
            return (
              <div key={f.q}>
                <button onClick={() => setOpenIdx(open ? null : i)} aria-expanded={open} className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left font-bold text-sm hover:bg-bg-hover transition-colors">
                  {f.q}
                  <span className={`text-text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">▾</span>
                </button>
                {open ? <p className="px-5 pb-4 text-sm text-text-secondary leading-relaxed">{f.a}</p> : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="border border-border-subtle rounded-2xl p-5 mt-8" aria-label="Contact support">
        <h2 className="font-bold text-[17px] flex items-center gap-2"><InfoIcon size={19} className="text-accent" /> Contact support</h2>
        {sent ? (
          <p className="text-sm text-success font-semibold bg-success-soft rounded-xl px-4 py-3 mt-3" role="status">
            Thanks — your message landed in our simulated support inbox. We&apos;d reply within a day if this were real.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Name" htmlFor="help-name"><Input id="help-name" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
              <Field label="Email" htmlFor="help-email"><Input id="help-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            </div>
            <Field label="How can we help?" htmlFor="help-message">
              <Textarea id="help-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={4} required placeholder="My order never arrived…" />
            </Field>
            <Button type="submit" className="self-start">Send message</Button>
          </form>
        )}
        <p className="flex items-center gap-1.5 text-[12px] text-text-muted mt-4"><ShieldIcon size={13} /> Support is simulated — messages are stored only in your browser session.</p>
        <p className="flex items-center gap-1.5 text-[12px] text-text-muted mt-1.5"><CalendarIcon size={13} /> Scheduled orders fire automatically at your chosen slot.</p>
      </section>
    </div>
  );
}
