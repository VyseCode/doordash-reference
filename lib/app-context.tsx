"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apiGet, apiPost, ApiClientError } from "./api-client";
import type { ToastItem } from "@/components/ui";

export interface SessionUser {
  _id: string;
  email: string;
  name: string;
  role: "customer" | "partner" | "dasher";
  phone?: string;
  dietaryPrefs?: string[];
  allergenAvoid?: string[];
  passActive?: boolean;
  passSavingsCents?: number;
  vehicle?: string;
  dasherRating?: number;
  deliveriesCompleted?: number;
  earningsCents?: number;
}

export interface CartLine {
  _id: string;
  menuItemId: string;
  name: string;
  basePriceCents: number;
  unitPriceCents: number;
  quantity: number;
  options: { groupName: string; optionName: string; priceDeltaCents: number }[];
  specialInstructions: string;
  addedBy?: string;
}

export interface Cart {
  _id?: string;
  userId: string;
  restaurantId: string | null;
  restaurantName: string;
  lines: CartLine[];
  groupId: string | null;
  subtotalCents: number;
  itemCount: number;
}

interface AppState {
  user: SessionUser | null;
  loading: boolean;
  cart: Cart | null;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  setUser: (u: SessionUser | null) => void;
  toast: (message: string, kind?: ToastItem["kind"]) => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  logout: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp outside AppProvider");
  return ctx;
}

let toastSeq = 0;

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback((message: string, kind: ToastItem["kind"] = "success") => {
    const id = ++toastSeq;
    setToasts((t) => [...t.slice(-2), { id, kind, message }]);
    const timer = setTimeout(() => dismissToast(id), 3500);
    timers.current.set(id, timer);
  }, [dismissToast]);

  const refreshCart = useCallback(async () => {
    try {
      const c = await apiGet<Cart>("/api/cart");
      setCart(c);
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) setCart(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiGet<{ user: SessionUser | null }>("/api/auth/me");
      setUser(data.user);
      if (data.user) await refreshCart();
      else setCart(null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshCart]);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) void refreshUser(); }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try { await apiPost("/api/auth/logout"); } catch { /* noop */ }
    setUser(null);
    setCart(null);
    setCartOpen(false);
  }, []);

  return (
    <Ctx.Provider value={{ user, loading, cart, cartOpen, setCartOpen, refreshUser, refreshCart, setUser, toast, toasts, dismissToast, logout }}>
      {children}
    </Ctx.Provider>
  );
}
