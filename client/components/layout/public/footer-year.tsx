"use client";

import { useToday } from "@/hooks/use-today";

export function FooterYear() {
  const today = useToday();
  return <span suppressHydrationWarning>{today ? today.slice(0, 4) : ""}</span>;
}
