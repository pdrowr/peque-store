import { SettingsForm } from "@/components/admin/SettingsForm";
import { toSettings } from "@/lib/mappers";
import { SEED_SETTINGS } from "@/lib/seed-data";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("key, value");
  const settings = toSettings(data ?? [], SEED_SETTINGS);
  return (
    <>
      <header className="adm-head"><h1>Ajustes</h1></header>
      <SettingsForm settings={settings} />
    </>
  );
}
