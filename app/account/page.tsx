"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiPatch, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input, Badge, Avatar } from "@/components/ui";
import { MapPinIcon, BellIcon, SparkleIcon, CartIcon, HeartIcon, UsersIcon, ChevronRightIcon, LeafIcon } from "@/components/icons";

const ALLERGENS = ["nuts", "dairy", "gluten", "shellfish", "soy", "egg", "fish", "sesame"];

export default function AccountPage() {
  const { user, loading, refreshUser, toast } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avoid, setAvoid] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace("/login?next=/account"); return; }
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      setName(user.name);
      setPhone(user.phone ?? "");
      setAvoid(user.allergenAvoid ?? []);
    }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [user, loading, router]);

  if (loading || !user) {
    return <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-64 w-full !rounded-2xl" /></div>;
  }

  function toggleAllergen(a: string) {
    setAvoid((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiPatch("/api/me", { name: name.trim(), phone: phone.trim(), allergenAvoid: avoid });
      await refreshUser();
      toast("Profile saved");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save profile");
    } finally { setSaving(false); }
  }

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-4">
        <Avatar name={user.name} size={56} />
        <div>
          <h1 className="text-[24px] font-black tracking-tight leading-tight">{user.name}</h1>
          <p className="text-sm text-text-secondary">{user.email} · <span className="capitalize">{user.role}</span></p>
          {user.passActive ? <div className="mt-1"><Badge tone="accent"><SparkleIcon size={11} /> Dashbite Pass member</Badge></div> : null}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 mt-7">
        <AccountLink href="/account/addresses" icon={<MapPinIcon size={20} />} title="Delivery addresses" desc="Home, work and everywhere you eat" />
        <AccountLink href="/account/notifications" icon={<BellIcon size={20} />} title="Notifications" desc="Order updates and offers" />
        <AccountLink href="/account/pass" icon={<SparkleIcon size={20} />} title="Dashbite Pass" desc={user.passActive ? `You've saved $${((user.passSavingsCents ?? 0) / 100).toFixed(2)} so far` : "$0 delivery fees, every order"} />
        <AccountLink href="/orders" icon={<CartIcon size={20} />} title="Order history" desc="Reorder your favorites in one tap" />
        <AccountLink href="/favorites" icon={<HeartIcon size={20} />} title="Favorites" desc="Saved restaurants" />
        <AccountLink href="/groups" icon={<UsersIcon size={20} />} title="Group orders" desc="Start or join a shared cart" />
      </div>

      <form onSubmit={save} className="border border-border-subtle rounded-2xl p-5 mt-6" aria-label="Profile settings">
        <h2 className="font-bold text-[16px]">Profile</h2>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <Field label="Full name" htmlFor="profile-name">
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Phone" htmlFor="profile-phone" hint="For your dasher (simulated).">
            <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(555) 010-2030" />
          </Field>
        </div>
        <fieldset className="mt-5">
          <legend className="text-sm font-bold flex items-center gap-1.5"><LeafIcon size={15} className="text-success" /> Allergens to avoid</legend>
          <p className="text-[12px] text-text-muted mt-0.5">We&apos;ll flag matching items on menus. Always double-check with the restaurant.</p>
          <div className="flex flex-wrap gap-2 mt-2.5">
            {ALLERGENS.map((a) => (
              <button key={a} type="button" onClick={() => toggleAllergen(a)} aria-pressed={avoid.includes(a)} className={`h-9 px-3.5 rounded-full text-[13px] font-semibold border capitalize transition-colors ${avoid.includes(a) ? "bg-danger text-white border-danger" : "border-border-subtle hover:bg-bg-hover"}`}>
                {avoid.includes(a) ? "Avoiding " : ""}{a}
              </button>
            ))}
          </div>
        </fieldset>
        {error ? <p className="text-sm text-danger font-medium bg-danger-soft rounded-lg px-3 py-2.5 mt-4" role="alert">{error}</p> : null}
        <Button type="submit" className="mt-5" loading={saving}>Save changes</Button>
      </form>
    </div>
  );
}

function AccountLink({ href, icon, title, desc }: { href: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link href={href} className="flex items-center gap-3.5 border border-border-subtle rounded-2xl px-4 py-4 hover:bg-bg-hover transition-colors group">
      <span className="w-11 h-11 rounded-full bg-bg-panel flex items-center justify-center text-accent shrink-0">{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-sm">{title}</span>
        <span className="block text-[13px] text-text-secondary truncate">{desc}</span>
      </span>
      <ChevronRightIcon size={18} className="text-text-muted group-hover:translate-x-0.5 transition-transform shrink-0" />
    </Link>
  );
}
