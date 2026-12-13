"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/app-context";
import { apiGet, apiPost } from "@/lib/api-client";
import { LogoMark, SearchIcon, CartIcon, ChevronDownIcon, MapPinIcon, BellIcon, UserIcon, HeartIcon, StoreIcon, BikeIcon, LogoutIcon, HomeIcon, UsersIcon, SparkleIcon } from "@/components/icons";
import { Avatar, Badge } from "@/components/ui";

interface AddressLite { _id: string; label: string; street: string; city: string; zip: string; isDefault: boolean }

export function TopNav() {
  const { user, cart, setCartOpen, logout, toast } = useApp();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [addrOpen, setAddrOpen] = useState(false);
  const [addresses, setAddresses] = useState<AddressLite[]>([]);
  const [unread, setUnread] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const addrRef = useRef<HTMLDivElement>(null);

  const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0];

  useEffect(() => {
    if (!user) {
      let cancelled = false;
      const t = setTimeout(() => { if (!cancelled) setUnread(0); }, 0);
      return () => { cancelled = true; clearTimeout(t); };
    }
    let cancelled = false;
    const load = async () => {
      try {
        const [addrRes, notifRes] = await Promise.all([
          apiGet<AddressLite[]>("/api/addresses"),
          apiGet<{ unreadCount: number }>("/api/notifications"),
        ]);
        if (cancelled) return;
        setAddresses(addrRes);
        setUnread(notifRes.unreadCount);
      } catch { /* anon */ }
    };
    void load();
    const iv = setInterval(load, 20000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [user]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (addrRef.current && !addrRef.current.contains(e.target as Node)) setAddrOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const query = q.trim();
    router.push(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
  }

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    toast("Logged out", "info");
    router.push("/");
  }

  const itemCount = cart?.itemCount ?? 0;

  return (
    <header className="sticky top-0 z-50 bg-bg-raised border-b border-border-subtle">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center gap-3 sm:gap-5">
        <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="Dashbite home">
          <LogoMark size={34} />
          <span className="text-[22px] font-black tracking-tight hidden xs:inline sm:inline">Dashbite</span>
        </Link>

        <div className="relative hidden md:block" ref={addrRef}>
          <button
            className="flex items-center gap-1.5 text-sm font-semibold px-2 py-1.5 rounded-full hover:bg-bg-hover transition-colors max-w-[220px]"
            onClick={() => setAddrOpen((v) => !v)}
            aria-haspopup="true"
            aria-expanded={addrOpen}
          >
            <MapPinIcon size={18} className="text-accent shrink-0" />
            <span className="truncate text-left">
              <span className="block text-[11px] font-medium text-text-muted leading-none">Deliver to</span>
              <span className="block truncate leading-tight">{defaultAddr ? `${defaultAddr.street}, ${defaultAddr.city}` : "Add address"}</span>
            </span>
            <ChevronDownIcon size={16} className="shrink-0" />
          </button>
          {addrOpen ? (
            <div className="absolute left-0 top-full mt-2 w-80 bg-bg-raised border border-border-subtle rounded-xl shadow-pop p-2 anim-slide-up z-50">
              <p className="px-3 py-2 text-[12px] font-bold uppercase tracking-wide text-text-muted">Delivery addresses</p>
              {addresses.length === 0 ? (
                <p className="px-3 pb-2 text-sm text-text-secondary">No addresses yet. Add one to check out faster.</p>
              ) : addresses.map((a) => (
                <div key={a._id} className="px-3 py-2 rounded-lg hover:bg-bg-hover flex items-center gap-2">
                  <MapPinIcon size={16} className="text-text-muted shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{a.label} {a.isDefault ? <Badge tone="success">Default</Badge> : null}</p>
                    <p className="text-[12px] text-text-muted truncate">{a.street}, {a.city} {a.zip}</p>
                  </div>
                </div>
              ))}
              <Link href="/account/addresses" onClick={() => setAddrOpen(false)} className="block px-3 py-2.5 text-sm font-semibold text-accent hover:bg-accent-soft rounded-lg mt-1">
                Manage addresses
              </Link>
            </div>
          ) : null}
        </div>

        <form onSubmit={submitSearch} className="flex-1 max-w-xl hidden sm:block" role="search">
          <div className="relative">
            <SearchIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search restaurants or dishes"
              aria-label="Search restaurants or dishes"
              className="w-full h-11 pl-10 pr-4 rounded-full bg-bg-panel text-sm placeholder:text-text-muted focus:bg-bg-raised focus:outline-none focus:ring-2 focus:ring-text-primary/70 transition-all"
            />
          </div>
        </form>

        <div className="flex items-center gap-1 sm:gap-2 ml-auto shrink-0">
          {user ? (
            <>
              <Link href="/account/notifications" className="relative w-10 h-10 rounded-full hover:bg-bg-hover flex items-center justify-center" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                <BellIcon size={21} />
                {unread > 0 ? <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center">{unread}</span> : null}
              </Link>
              <div className="relative" ref={menuRef}>
                <button onClick={() => setMenuOpen((v) => !v)} aria-haspopup="true" aria-expanded={menuOpen} aria-label="Account menu" className="flex items-center gap-1.5 p-1 rounded-full hover:bg-bg-hover transition-colors">
                  <Avatar name={user.name} size={34} />
                  <ChevronDownIcon size={16} className="hidden sm:block" />
                </button>
                {menuOpen ? (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-bg-raised border border-border-subtle rounded-xl shadow-pop p-2 anim-slide-up z-50">
                    <div className="px-3 py-2.5 border-b border-border-subtle mb-1">
                      <p className="font-bold text-sm truncate">{user.name}</p>
                      <p className="text-[12px] text-text-muted truncate">{user.email}</p>
                      {user.passActive ? <div className="mt-1.5"><Badge tone="accent"><SparkleIcon size={11} /> Dashbite Pass active</Badge></div> : null}
                    </div>
                    <MenuLink href="/" icon={<HomeIcon size={18} />} label="Home" onClick={() => setMenuOpen(false)} />
                    <MenuLink href="/orders" icon={<CartIcon size={18} />} label="Orders" onClick={() => setMenuOpen(false)} />
                    <MenuLink href="/favorites" icon={<HeartIcon size={18} />} label="Favorites" onClick={() => setMenuOpen(false)} />
                    <MenuLink href="/account" icon={<UserIcon size={18} />} label="Account" onClick={() => setMenuOpen(false)} />
                    <MenuLink href="/account/pass" icon={<SparkleIcon size={18} />} label="Dashbite Pass" onClick={() => setMenuOpen(false)} />
                    <MenuLink href="/groups" icon={<UsersIcon size={18} />} label="Group orders" onClick={() => setMenuOpen(false)} />
                    {user.role === "partner" ? <MenuLink href="/partner" icon={<StoreIcon size={18} />} label="Partner dashboard" onClick={() => setMenuOpen(false)} /> : null}
                    {user.role === "dasher" ? <MenuLink href="/dasher" icon={<BikeIcon size={18} />} label="Dasher dashboard" onClick={() => setMenuOpen(false)} /> : null}
                    <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-bg-hover text-left">
                      <LogoutIcon size={18} /> Log out
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="px-3 sm:px-4 py-2 text-sm font-semibold rounded-full hover:bg-bg-hover transition-colors">Log in</Link>
              <Link href="/login?mode=signup" className="px-3 sm:px-4 py-2 text-sm font-semibold rounded-full bg-text-primary text-white hover:opacity-85 transition-opacity">Sign up</Link>
            </>
          )}
          <button
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${itemCount} items`}
            className="relative flex items-center gap-2 h-11 pl-3.5 pr-4 rounded-full bg-text-primary text-white font-semibold text-sm hover:opacity-85 transition-opacity active:scale-[0.98]"
          >
            <CartIcon size={19} />
            <span className="hidden sm:inline">Cart</span>
            {itemCount > 0 ? (
              <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center border-2 border-white">{itemCount}</span>
            ) : null}
          </button>
        </div>
      </div>
      <form onSubmit={submitSearch} className="sm:hidden px-4 pb-3" role="search">
        <div className="relative">
          <SearchIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Dashbite" aria-label="Search Dashbite" className="w-full h-11 pl-10 pr-4 rounded-full bg-bg-panel text-sm placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-text-primary/70" />
        </div>
      </form>
    </header>
  );
}

function MenuLink({ href, icon, label, onClick }: { href: string; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-bg-hover">
      <span className="text-text-secondary">{icon}</span> {label}
    </Link>
  );
}

export async function pingLogout() {
  await apiPost("/api/auth/logout").catch(() => undefined);
}
