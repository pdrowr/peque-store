"use client";

import { renameClient } from "@/app/admin/(panel)/salon/agenda/actions";
import { InlineEdit } from "./InlineEdit";

export function ClientNameForm({ groupId, name }: { groupId: string; name: string }) {
  return <InlineEdit openLabel="Cambiar nombre" initial={name} input={{ "aria-label": "Nombre de la clienta", maxLength: 80 }} onSave={(text, join) => renameClient({ group_id: groupId, name: text, join })} />;
}
