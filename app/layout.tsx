import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/app-context";
import { TopNav } from "@/components/TopNav";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";
import { ToastsMount } from "@/components/ToastsMount";

export const metadata: Metadata = {
  title: "Dashbite — Food delivery, reimagined",
  description: "Order from local restaurants with live tracking, group orders and Dashbite Pass. A fictional reference clone — payments simulated.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppProvider>
          <TopNav />
          <main className="min-h-[60vh]">{children}</main>
          <Footer />
          <CartDrawer />
          <ToastsMount />
        </AppProvider>
      </body>
    </html>
  );
}
