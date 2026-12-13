import Link from "next/link";
import { LogoMark } from "@/components/icons";

export function Footer() {
  return (
    <footer className="border-t border-border-subtle mt-16 bg-bg-panel">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2">
            <LogoMark size={28} />
            <span className="text-lg font-black tracking-tight">Dashbite</span>
          </div>
          <p className="text-[13px] text-text-secondary mt-3 max-w-xs">
            Food delivery, reimagined as a learning project. Restaurants, dashers and payments are simulated — no real food will arrive.
          </p>
        </div>
        <nav aria-label="Company">
          <h3 className="font-bold text-sm mb-3">Company</h3>
          <ul className="space-y-2 text-sm text-text-secondary">
            <li><Link href="/help" className="hover:text-text-primary hover:underline">Help &amp; FAQ</Link></li>
            <li><Link href="/account/pass" className="hover:text-text-primary hover:underline">Dashbite Pass</Link></li>
            <li><Link href="/groups" className="hover:text-text-primary hover:underline">Group orders</Link></li>
          </ul>
        </nav>
        <nav aria-label="For partners">
          <h3 className="font-bold text-sm mb-3">For partners</h3>
          <ul className="space-y-2 text-sm text-text-secondary">
            <li><Link href="/partner" className="hover:text-text-primary hover:underline">Partner dashboard</Link></li>
            <li><Link href="/dasher" className="hover:text-text-primary hover:underline">Dasher dashboard</Link></li>
            <li><Link href="/login?mode=signup&role=partner" className="hover:text-text-primary hover:underline">Become a partner</Link></li>
          </ul>
        </nav>
        <nav aria-label="Your account">
          <h3 className="font-bold text-sm mb-3">Your account</h3>
          <ul className="space-y-2 text-sm text-text-secondary">
            <li><Link href="/orders" className="hover:text-text-primary hover:underline">Orders</Link></li>
            <li><Link href="/favorites" className="hover:text-text-primary hover:underline">Favorites</Link></li>
            <li><Link href="/account/addresses" className="hover:text-text-primary hover:underline">Addresses</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-border-subtle">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row gap-2 items-center justify-between text-[12px] text-text-muted">
          <p>Dashbite is an independent reference implementation inspired by food-delivery apps. Not affiliated with or endorsed by DoorDash. All data is fictional.</p>
          <p>Simulated payments · Test cards only</p>
        </div>
      </div>
    </footer>
  );
}
