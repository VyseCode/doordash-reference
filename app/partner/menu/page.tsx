"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost, apiPatch, apiDelete, formatMoney, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input, Textarea, Badge, Modal, EmptyState } from "@/components/ui";
import { PlusIcon, EditIcon, TrashIcon, ChevronLeftIcon, StoreIcon } from "@/components/icons";

interface MenuItemRow {
  _id: string;
  category: string;
  name: string;
  description: string;
  priceCents: number;
  isSoldOut: boolean;
  calories: number;
  proteinGrams: number;
  allergens: string[];
}

export default function PartnerMenuPage() {
  const { user, loading: sessionLoading, toast } = useApp();
  const router = useRouter();
  const [items, setItems] = useState<MenuItemRow[]>([]);
  const [restaurantName, setRestaurantName] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItemRow | null>(null);
  const [form, setForm] = useState({ category: "Mains", name: "", description: "", price: "", calories: "", proteinGrams: "", allergens: "", isSoldOut: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiGet<{ restaurant: { name: string }; items: MenuItemRow[] }>("/api/partner/menu");
      setItems(res.items);
      setRestaurantName(res.restaurant.name);
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  useEffect(() => {
    if (sessionLoading) return;
    if (!user) { router.replace("/login?next=/partner/menu"); return; }
    if (user.role !== "partner") { router.replace("/"); return; }
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [user, sessionLoading, router]); // eslint-disable-line react-hooks/exhaustive-deps

  function openCreate() {
    setEditing(null);
    setForm({ category: "Mains", name: "", description: "", price: "", calories: "", proteinGrams: "", allergens: "", isSoldOut: false });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(item: MenuItemRow) {
    setEditing(item);
    setForm({
      category: item.category,
      name: item.name,
      description: item.description,
      price: (item.priceCents / 100).toFixed(2),
      calories: item.calories ? String(item.calories) : "",
      proteinGrams: item.proteinGrams ? String(item.proteinGrams) : "",
      allergens: item.allergens.join(", "),
      isSoldOut: item.isSoldOut,
    });
    setError(null);
    setModalOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const priceCents = Math.round(Number(form.price) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) { setError("Enter a valid price."); return; }
    const payload = {
      category: form.category.trim(),
      name: form.name.trim(),
      description: form.description.trim(),
      priceCents,
      calories: form.calories ? Number(form.calories) : 0,
      proteinGrams: form.proteinGrams ? Number(form.proteinGrams) : 0,
      allergens: form.allergens.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      isSoldOut: form.isSoldOut,
    };
    setSaving(true);
    try {
      if (editing) {
        await apiPatch(`/api/partner/menu/${editing._id}`, payload);
        toast("Item updated");
      } else {
        await apiPost("/api/partner/menu", payload);
        toast("Item added to menu");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save item");
    } finally { setSaving(false); }
  }

  async function toggleSoldOut(item: MenuItemRow) {
    setBusyId(item._id);
    try {
      await apiPatch(`/api/partner/menu/${item._id}`, { isSoldOut: !item.isSoldOut });
      setItems((prev) => prev.map((x) => (x._id === item._id ? { ...x, isSoldOut: !x.isSoldOut } : x)));
      toast(item.isSoldOut ? `${item.name} is back on the menu` : `${item.name} marked sold out`, "info");
    } catch {
      toast("Could not update item", "error");
    } finally { setBusyId(null); }
  }

  async function remove(item: MenuItemRow) {
    setBusyId(item._id);
    try {
      await apiDelete(`/api/partner/menu/${item._id}`);
      setItems((prev) => prev.filter((x) => x._id !== item._id));
      toast(`${item.name} deleted`, "info");
    } catch {
      toast("Could not delete item", "error");
    } finally { setBusyId(null); }
  }

  if (sessionLoading || loading) {
    return <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-10" aria-busy="true"><div className="skeleton h-80 w-full !rounded-2xl" /></div>;
  }
  if (!user || user.role !== "partner") return null;

  const categories = [...new Set(items.map((i) => i.category))];

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
      <Link href="/partner" className="inline-flex items-center gap-1 text-sm font-semibold text-text-secondary hover:text-text-primary"><ChevronLeftIcon size={16} /> Partner dashboard</Link>
      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        <h1 className="text-[24px] font-black tracking-tight flex items-center gap-2.5"><StoreIcon size={24} className="text-accent" /> {restaurantName} menu</h1>
        <Button onClick={openCreate}><PlusIcon size={17} /> Add item</Button>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<StoreIcon size={28} />} title="Your menu is empty" body="Add your first dish so customers can order it." action={<Button onClick={openCreate}>Add an item</Button>} />
      ) : categories.map((cat) => (
        <section key={cat} className="mt-7" aria-label={cat}>
          <h2 className="font-bold text-[17px] mb-2.5">{cat}</h2>
          <ul className="border border-border-subtle rounded-2xl divide-y divide-border-subtle overflow-hidden">
            {items.filter((i) => i.category === cat).map((item) => (
              <li key={item._id} className="flex items-center gap-3 px-4 py-3.5 hover:bg-bg-hover/60 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm flex items-center gap-2 flex-wrap">{item.name} {item.isSoldOut ? <Badge tone="danger">Sold out</Badge> : null}</p>
                  <p className="text-[13px] text-text-secondary truncate">{item.description}</p>
                  <p className="text-[12px] text-text-muted mt-0.5">{formatMoney(item.priceCents)}{item.calories ? ` · ${item.calories} cal` : ""}{item.allergens.length ? ` · contains ${item.allergens.join(", ")}` : ""}</p>
                </div>
                <button onClick={() => void toggleSoldOut(item)} disabled={busyId === item._id} aria-pressed={item.isSoldOut} className={`h-9 px-3.5 rounded-full text-[12px] font-bold border transition-colors shrink-0 disabled:opacity-40 ${item.isSoldOut ? "bg-danger-soft text-danger border-transparent" : "border-border-subtle hover:bg-bg-hover"}`}>
                  {item.isSoldOut ? "Sold out" : "Available"}
                </button>
                <button onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`} className="w-9 h-9 rounded-full hover:bg-bg-hover flex items-center justify-center shrink-0"><EditIcon size={17} /></button>
                <button onClick={() => void remove(item)} disabled={busyId === item._id} aria-label={`Delete ${item.name}`} className="w-9 h-9 rounded-full hover:bg-danger-soft hover:text-danger flex items-center justify-center shrink-0 disabled:opacity-40"><TrashIcon size={17} /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit item" : "Add menu item"}>
        <form onSubmit={save} className="px-5 py-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category" htmlFor="mi-category">
              <Input id="mi-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
            </Field>
            <Field label="Price ($)" htmlFor="mi-price">
              <Input id="mi-price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required placeholder="12.99" />
            </Field>
          </div>
          <Field label="Item name" htmlFor="mi-name">
            <Input id="mi-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Smash Burger" />
          </Field>
          <Field label="Description" htmlFor="mi-desc">
            <Textarea id="mi-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} placeholder="What makes it great?" maxLength={500} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Calories" htmlFor="mi-cal">
              <Input id="mi-cal" type="number" min="0" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} placeholder="650" />
            </Field>
            <Field label="Protein (g)" htmlFor="mi-protein">
              <Input id="mi-protein" type="number" min="0" value={form.proteinGrams} onChange={(e) => setForm({ ...form, proteinGrams: e.target.value })} placeholder="32" />
            </Field>
            <Field label="Allergens" htmlFor="mi-allergens" hint="Comma separated">
              <Input id="mi-allergens" value={form.allergens} onChange={(e) => setForm({ ...form, allergens: e.target.value })} placeholder="dairy, gluten" />
            </Field>
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
            <input type="checkbox" checked={form.isSoldOut} onChange={(e) => setForm({ ...form, isSoldOut: e.target.checked })} className="w-4 h-4 accent-[#eb1700]" />
            Mark as sold out
          </label>
          {error ? <p className="text-sm text-danger font-medium bg-danger-soft rounded-lg px-3 py-2.5" role="alert">{error}</p> : null}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editing ? "Save changes" : "Add item"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
