"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

type Props = { label: string; tabs: { href: string; label: string }[]; current: string | undefined };

export function SectionTabs({ label, tabs, current }: Props) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>(".on");
    if (nav.current && active) nav.current.scrollLeft = active.offsetLeft - nav.current.offsetLeft - (nav.current.clientWidth - active.offsetWidth) / 2;
  }, [current]);
  return (
    <nav ref={nav} className="sal-tabs" aria-label={label}>
      {tabs.map((t) => <Link key={t.href} href={t.href} className={t.href === current ? "on" : ""} aria-current={t.href === current ? "page" : undefined}>{t.label}</Link>)}
    </nav>
  );
}
