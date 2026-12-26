"use client";

import { currentSubscription } from "@/lib/push/device";

const WAIT_MS = 2000;

export function SignOutForm({ className, children }: { className: string; children: React.ReactNode }) {
  const leave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const forget = currentSubscription().then((s) => s?.unsubscribe()).catch(() => false);
    await Promise.race([forget, new Promise((resolve) => setTimeout(resolve, WAIT_MS))]);
    form.submit();
  };
  return <form action="/admin/auth/signout" method="post" onSubmit={leave}><button type="submit" className={className}>{children}</button></form>;
}
