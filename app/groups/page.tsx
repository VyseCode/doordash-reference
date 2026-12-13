"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input } from "@/components/ui";
import { UsersIcon, ShieldIcon } from "@/components/icons";

export default function GroupsPage() {
  const { user, toast } = useApp();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) { setError("Enter the 6-character group code."); return; }
    setJoining(true);
    try {
      await apiPost("/api/groups/join", { code: clean });
      toast(`Joined group ${clean}`);
      router.push(`/groups/${clean}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not join group");
    } finally { setJoining(false); }
  }

  return (
    <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col items-center text-center">
        <span className="w-16 h-16 rounded-full bg-accent-soft text-accent flex items-center justify-center"><UsersIcon size={30} /></span>
        <h1 className="text-[26px] font-black tracking-tight mt-4">Group orders</h1>
        <p className="text-sm text-text-secondary mt-1.5 max-w-md">
          One cart, whole crew. The host picks a restaurant and shares a code — everyone adds their own items, and the host checks out once.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mt-8">
        <section className="border border-border-subtle rounded-2xl p-5" aria-label="Start a group order">
          <h2 className="font-bold">Start a group order</h2>
          <p className="text-sm text-text-secondary mt-1.5">Pick a restaurant first, then tap “Group order” on its menu page to get your shareable code.</p>
          <Link href="/" className="inline-flex mt-4"><Button>Choose a restaurant</Button></Link>
        </section>
        <section className="border border-border-subtle rounded-2xl p-5" aria-label="Join a group order">
          <h2 className="font-bold">Join with a code</h2>
          <form onSubmit={join} className="mt-3 flex flex-col gap-3">
            <Field label="Group code" htmlFor="group-code" hint="6 characters, e.g. K7P2QX">
              <Input id="group-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" className="uppercase tracking-[0.2em] font-bold" maxLength={12} />
            </Field>
            {error ? <p className="text-sm text-danger font-medium bg-danger-soft rounded-lg px-3 py-2.5" role="alert">{error}</p> : null}
            <Button type="submit" loading={joining} disabled={!user}>Join group</Button>
            {!user ? <p className="text-[12px] text-text-muted">Log in first so your items are attributed to you.</p> : null}
          </form>
        </section>
      </div>

      <p className="flex items-center justify-center gap-1.5 text-[12px] text-text-muted mt-6 text-center">
        <ShieldIcon size={13} /> Only the host can check out or close the group. Members add items from the same restaurant menu.
      </p>
    </div>
  );
}
