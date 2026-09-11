"use client";

import { useState, useTransition } from "react";
import { updateOrderStatus } from "@/app/admin/actions";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";

export function OrderStatusSelect({ id, status }: { id: string; status: OrderStatus }) {
  const [value, setValue] = useState<OrderStatus>(status);
  const [pending, start] = useTransition();
  return (
    <label className={`adm-status-select ${value}`}>
      <span>Estado</span>
      <select value={value} disabled={pending} onChange={(e) => { const s = e.target.value as OrderStatus; setValue(s); start(async () => { await updateOrderStatus(id, s); }); }}>
        {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
    </label>
  );
}
