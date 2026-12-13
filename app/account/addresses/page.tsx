"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, apiPatch, apiDelete, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input, Textarea, Badge, EmptyState, Modal } from "@/components/ui";
import { MapPinIcon, PlusIcon, EditIcon, TrashIcon, ChevronLeftIcon } from "@/components/icons";

interface Address {
  _id: string;
  label: string;
  street: string;
  apt: string;
  city: string;
  state: string;
  zip: string;
  instructions: string;
  isDefault: boolean;
}

const ZONES_HINT = "94110, 94107, 94103, 94114, 94115, 94117, 94122, 94118, 94131, 94134";

export default function AddressesPage() {
  const { user, loading: sessionLoading, toast } = useApp();
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [form, setForm] = useState({ label: "Home", street: "", apt: "", city: "San Francisco", state: "CA", zip: "", instructions: "", isDefault: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = async () => {
    try {
      const list = await apiGet<Address[]>("/api/addresses");
      setAddresses(list);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/account/addresses"); return; }
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [user, sessionLoading, router]); // eslint-disable-line react-hooks/exhaustive-deps

  function openCreate() {
    setEditing(null);
    setForm({ label: "Home", street: "", apt: "", city: "San Francisco", state: "CA", zip: "", instructions: "", isDefault: addresses.length === 0 });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(a: Address) {
    setEditing(a);
    setForm({ label: a.label, street: a.street, apt: a.apt ?? "", city: a.city, state: a.state, zip: a.zip, instructions: a.instructions ?? "", isDefault: a.isDefault });
    setError(null);
    setModalOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        await apiPatch(`/api/addresses/${editing._id}`, form);
        toast("Address updated");
      } else {
        await apiPost("/api/addresses", form);
        toast("Address added");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save address");
    } finally { setSaving(false); }
  }

  async function remove(a: Address) {
    setDeletingId(a._id);
    try {
      await apiDelete(`/api/addresses/${a._id}`);
      toast("Address deleted", "info");
      await load();
    } catch {
      toast("Could not delete address", "error");
    } finally { setDeletingId(null); }
  }

  async function makeDefault(a: Address) {
    try {
      await apiPatch(`/api/addresses/${a._id}`, { isDefault: true });
      toast(`${a.label} is now your default`);
      await load();
    } catch {
      toast("Could not update default", "error");
    }
  }

  if (sessionLoading || loading) {
    return <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-64 w-full !rounded-2xl" /></div>;
  }
  if (!user) return null;

  return (
    <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-8">
      <Link href="/account" className="inline-flex items-center gap-1 text-sm font-semibold text-text-secondary hover:text-text-primary"><ChevronLeftIcon size={16} /> Account</Link>
      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        <h1 className="text-[26px] font-black tracking-tight">Delivery addresses</h1>
        <Button onClick={openCreate}><PlusIcon size={17} /> Add address</Button>
      </div>
      <p className="text-sm text-text-secondary mt-1">We deliver to these ZIPs: {ZONES_HINT} (simulated zones).</p>

      {addresses.length === 0 ? (
        <EmptyState icon={<MapPinIcon size={28} />} title="No addresses yet" body="Add your home or office address so checkout takes seconds." action={<Button onClick={openCreate}>Add your first address</Button>} />
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {addresses.map((a) => (
            <li key={a._id} className="border border-border-subtle rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-full bg-bg-panel flex items-center justify-center text-accent shrink-0"><MapPinIcon size={20} /></span>
              <div className="flex-1 min-w-0">
                <p className="font-bold flex items-center gap-2 flex-wrap">{a.label} {a.isDefault ? <Badge tone="success">Default</Badge> : null}</p>
                <p className="text-sm text-text-secondary mt-0.5">{a.street}{a.apt ? `, ${a.apt}` : ""}, {a.city}, {a.state} {a.zip}</p>
                {a.instructions ? <p className="text-[13px] text-text-muted mt-0.5 italic">“{a.instructions}”</p> : null}
                {!a.isDefault ? <button onClick={() => void makeDefault(a)} className="text-[13px] font-semibold text-accent hover:underline mt-1.5">Make default</button> : null}
              </div>
              <div className="flex gap-1 shrink-0">
                <button onClick={() => openEdit(a)} aria-label={`Edit ${a.label}`} className="w-9 h-9 rounded-full hover:bg-bg-hover flex items-center justify-center"><EditIcon size={17} /></button>
                <button onClick={() => void remove(a)} disabled={deletingId === a._id} aria-label={`Delete ${a.label}`} className="w-9 h-9 rounded-full hover:bg-danger-soft hover:text-danger flex items-center justify-center disabled:opacity-40"><TrashIcon size={17} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit address" : "Add address"}>
        <form onSubmit={save} className="px-5 py-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Label" htmlFor="addr-label">
              <Input id="addr-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required />
            </Field>
            <Field label="ZIP code" htmlFor="addr-zip" hint="Must be in a delivery zone">
              <Input id="addr-zip" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} required placeholder="94110" />
            </Field>
          </div>
          <Field label="Street address" htmlFor="addr-street">
            <Input id="addr-street" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} required placeholder="123 Valencia St" />
          </Field>
          <div className="grid grid-cols-[1fr_140px_90px] gap-3">
            <Field label="Apt / suite" htmlFor="addr-apt">
              <Input id="addr-apt" value={form.apt} onChange={(e) => setForm({ ...form, apt: e.target.value })} placeholder="4B" />
            </Field>
            <Field label="City" htmlFor="addr-city">
              <Input id="addr-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </Field>
            <Field label="State" htmlFor="addr-state">
              <Input id="addr-state" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required />
            </Field>
          </div>
          <Field label="Delivery instructions" htmlFor="addr-instructions">
            <Textarea id="addr-instructions" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} rows={2} placeholder="Leave at the door…" maxLength={200} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} className="w-4 h-4 accent-[#eb1700]" />
            Make this my default address
          </label>
          {error ? <p className="text-sm text-danger font-medium bg-danger-soft rounded-lg px-3 py-2.5" role="alert">{error}</p> : null}
          <div className="flex gap-2 justify-end pt-1">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add address"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
