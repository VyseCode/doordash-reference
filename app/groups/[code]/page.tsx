"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, formatMoney, ApiClientError } from "@/lib/api-client";
import { useLiveQuery } from "@/lib/hooks";
import { Button, Badge, ErrorState, Avatar } from "@/components/ui";
import { UsersIcon, ClockIcon, CheckIcon } from "@/components/icons";

interface GroupLine { name: string; unitPriceCents: number; quantity: number; addedBy?: string }
interface GroupMember { userId: string; name: string; joinedAt: string; lines: GroupLine[] }
interface GroupData {
  _id: string;
  code: string;
  hostId: string;
  hostName: string;
  restaurantId: string;
  restaurantName: string;
  status: string;
  members: GroupMember[];
  createdAt: string;
}

export default function GroupPage() {
  const params = useParams<{ code: string }>();
  const code = params.code.toUpperCase();
  const router = useRouter();
  const { user, toast, refreshCart } = useApp();
  const [closing, setClosing] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetcher = useCallback(() => apiGet<GroupData>(`/api/groups/${code}`), [code]);
  const { data: group, error, loading, reload } = useLiveQuery<GroupData>(fetcher, {
    intervalMs: 4000,
    maxIntervalMs: 10000,
    stopWhen: (g) => g.status !== "open",
  });

  useEffect(() => {
    if (!user) router.replace(`/login?next=/groups/${code}`);
  }, [user, router, code]);

  if (loading && !group) {
    return <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-72 w-full !rounded-2xl" /></div>;
  }
  if (error && !group) return <ErrorState message={error} onRetry={() => void reload()} />;
  if (!group) return null;

  const isHost = user ? String(group.hostId) === user._id : false;
  const total = group.members.reduce((a, m) => a + m.lines.reduce((x, l) => x + l.unitPriceCents * l.quantity, 0), 0);
  const itemCount = group.members.reduce((a, m) => a + m.lines.reduce((x, l) => x + l.quantity, 0), 0);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(group!.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(`Group code: ${group!.code}`, "info");
    }
  }

  async function closeGroup() {
    setClosing(true);
    try {
      await apiPost(`/api/groups/${code}/close`, {});
      toast("Group closed", "info");
      await reload();
    } catch (e) {
      toast(e instanceof ApiClientError ? e.message : "Could not close group", "error");
    } finally { setClosing(false); }
  }

  async function checkout() {
    await refreshCart();
    router.push("/checkout");
  }

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <p className="text-[13px] text-text-muted flex items-center gap-1.5"><UsersIcon size={14} /> Group order · {group.restaurantName}</p>
      <h1 className="text-[26px] font-black tracking-tight mt-1">Everyone adds their favorites</h1>

      <section className="border border-border-subtle rounded-2xl p-5 mt-5 flex flex-wrap items-center gap-4 justify-between" aria-label="Group code">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wide text-text-muted">Share this code</p>
          <p className="text-[30px] font-black tracking-[0.15em] mt-0.5">{group.code}</p>
          <p className="text-[13px] text-text-secondary">Hosted by {group.hostName} · {group.members.length} member{group.members.length === 1 ? "" : "s"} · {itemCount} items · {formatMoney(total)}</p>
        </div>
        <div className="flex flex-col gap-2 items-stretch">
          <Button variant="secondary" onClick={() => void copyCode()}>{copied ? <><CheckIcon size={16} /> Copied!</> : <><UsersIcon size={16} /> Copy code</>}</Button>
          <Badge tone={group.status === "open" ? "success" : "neutral"}>{group.status === "open" ? "Open for orders" : group.status}</Badge>
        </div>
      </section>

      {group.status === "open" ? (
        <div className="flex flex-wrap gap-2 mt-4">
          <Link href={`/restaurants/${group.restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="hidden" aria-hidden="true" tabIndex={-1} />
          <Button onClick={() => void checkout()}>Add items &amp; review cart</Button>
          {isHost ? <Button variant="danger" loading={closing} onClick={() => void closeGroup()}>Close group</Button> : null}
          <span className="inline-flex items-center gap-1.5 text-[13px] text-text-muted"><ClockIcon size={14} /> Live — new items appear automatically</span>
        </div>
      ) : (
        <p className="mt-4 text-sm font-semibold text-text-secondary">This group is {group.status}. {group.status === "checked_out" ? "The host placed the order — track it in Orders." : ""}</p>
      )}

      <section className="mt-6" aria-label="Members and their items">
        <h2 className="font-bold text-[18px] mb-3">Members</h2>
        <div className="flex flex-col gap-3">
          {group.members.map((m) => {
            const memberTotal = m.lines.reduce((a, l) => a + l.unitPriceCents * l.quantity, 0);
            return (
              <div key={m.userId} className="border border-border-subtle rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} size={38} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{m.name} {String(m.userId) === String(group.hostId) ? <Badge tone="accent">Host</Badge> : null}</p>
                    <p className="text-[12px] text-text-muted">Joined {new Date(m.joinedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>
                  </div>
                  <span className="font-bold text-sm">{formatMoney(memberTotal)}</span>
                </div>
                {m.lines.length > 0 ? (
                  <ul className="mt-2.5 pl-[50px] space-y-1">
                    {m.lines.map((l, i) => (
                      <li key={i} className="text-[13px] text-text-secondary flex justify-between gap-3">
                        <span>{l.quantity} × {l.name}</span>
                        <span className="font-semibold text-text-primary">{formatMoney(l.unitPriceCents * l.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 pl-[50px] text-[13px] text-text-muted italic">Hasn&apos;t added anything yet — nudge them!</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <p className="text-[13px] text-text-secondary mt-5">
        To add your items, open the <Link href="/" className="font-semibold text-accent hover:underline">{group.restaurantName}</Link> menu and add to cart — they&apos;ll appear here under your name. {isHost ? "As host, you check out for everyone." : "The host checks out when everyone is done."}
      </p>
    </div>
  );
}
