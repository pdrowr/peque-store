"use client";

import { saveClientPhone } from "@/app/admin/(panel)/salon/agenda/actions";
import { formatPhone } from "@/lib/agenda/messages";
import { InlineEdit } from "./InlineEdit";

type Props = { groupId: string; phone: string | null; wholeClient?: boolean };

export function PhoneForm({ groupId, phone, wholeClient = false }: Props) {
  return (
    <InlineEdit
      openLabel={phone ? "Cambiar número" : "Agregar WhatsApp"}
      initial={phone ? formatPhone(phone) : ""}
      input={{ type: "tel", inputMode: "tel", "aria-label": "WhatsApp de la clienta", placeholder: "0412 000 0000" }}
      onSave={(text, join) => saveClientPhone({ group_id: groupId, phone: text, whole_client: wholeClient, join })}
    />
  );
}
