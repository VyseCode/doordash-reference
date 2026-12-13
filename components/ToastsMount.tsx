"use client";
import { useApp } from "@/lib/app-context";
import { Toasts } from "@/components/ui";

export function ToastsMount() {
  const { toasts, dismissToast } = useApp();
  return <Toasts toasts={toasts} dismiss={dismissToast} />;
}
