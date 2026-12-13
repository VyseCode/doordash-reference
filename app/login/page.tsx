"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/app-context";
import { apiPost, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input, Select, Tabs } from "@/components/ui";
import { LogoMark, ShieldIcon } from "@/components/icons";

const DEMO_ACCOUNTS = [
  { email: "demo@dashbite.test", password: "Demo1234!", label: "Customer — start here", hint: "Browse, order, track, reorder" },
  { email: "partner@dashbite.test", password: "Demo1234!", label: "Restaurant partner", hint: "Accept orders, manage menu" },
  { email: "dasher@dashbite.test", password: "Demo1234!", label: "Dasher", hint: "See deliveries & earnings" },
];

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser, toast } = useApp();
  const next = searchParams.get("next") ?? "/";
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "login";
  const initialRole = searchParams.get("role") === "partner" ? "partner" : searchParams.get("role") === "dasher" ? "dasher" : "customer";
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState(initialRole);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        await apiPost("/api/auth/register", { email, password, name, role });
        toast("Welcome to Dashbite!");
      } else {
        await apiPost("/api/auth/login", { email, password });
        toast("Welcome back!");
      }
      await refreshUser();
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong");
    } finally { setBusy(false); }
  }

  async function demoLogin(demoEmail: string, demoPassword: string) {
    setError(null);
    setBusy(true);
    try {
      await apiPost("/api/auth/login", { email: demoEmail, password: demoPassword });
      await refreshUser();
      toast("Logged in with demo account");
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Demo login failed — has the seed run?");
    } finally { setBusy(false); }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="max-w-md mx-auto">
        <div className="flex flex-col items-center text-center mb-6">
          <LogoMark size={48} />
          <h1 className="text-[26px] font-black tracking-tight mt-3">{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
          <p className="text-sm text-text-secondary mt-1">Log in to order, track deliveries and save favorites.</p>
        </div>

        <div className="border border-border-subtle rounded-2xl p-5 sm:p-6 shadow-card bg-bg-raised">
          <Tabs tabs={[{ id: "login", label: "Log in" }, { id: "signup", label: "Sign up" }]} active={mode} onChange={(id) => { setMode(id); setError(null); }} />
          <form onSubmit={submit} className="mt-5 flex flex-col gap-4" noValidate>
            {mode === "signup" ? (
              <>
                <Field label="Full name" htmlFor="name">
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" autoComplete="name" required />
                </Field>
                <Field label="I am a…" htmlFor="role" hint="Partners manage a restaurant; dashers deliver orders.">
                  <Select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="customer">Customer</option>
                    <option value="partner">Restaurant partner</option>
                    <option value="dasher">Dasher</option>
                  </Select>
                </Field>
              </>
            ) : null}
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </Field>
            <Field label="Password" htmlFor="password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
            </Field>
            {error ? <p className="text-sm text-danger font-medium bg-danger-soft rounded-lg px-3 py-2.5" role="alert">{error}</p> : null}
            <Button type="submit" size="lg" className="w-full" loading={busy}>
              {mode === "signup" ? "Sign up" : "Log in"}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-border-subtle">
            <p className="text-[12px] font-bold uppercase tracking-wide text-text-muted mb-3">Try a demo account</p>
            <div className="flex flex-col gap-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button key={d.email} onClick={() => void demoLogin(d.email, d.password)} disabled={busy} className="flex items-center justify-between gap-3 text-left border border-border-subtle rounded-xl px-3.5 py-2.5 hover:bg-bg-hover transition-colors disabled:opacity-50">
                  <span>
                    <span className="block text-sm font-bold">{d.label}</span>
                    <span className="block text-[12px] text-text-muted">{d.email} · {d.hint}</span>
                  </span>
                  <span className="text-[12px] font-semibold text-accent shrink-0">Use demo</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[12px] text-text-muted mt-5 text-center">
          <ShieldIcon size={14} /> Passwords are hashed; sessions use secure httpOnly cookies. Dashbite is fictional — no real accounts.
        </p>
        <p className="text-center text-sm text-text-secondary mt-3">
          <Link href="/" className="font-semibold text-accent hover:underline">← Back to browsing</Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto px-4 py-16"><div className="skeleton h-96 w-full !rounded-2xl" /></div>}>
      <LoginInner />
    </Suspense>
  );
}
