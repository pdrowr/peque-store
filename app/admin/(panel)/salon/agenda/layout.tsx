import { AgendaTabs } from "@/components/admin/agenda/AgendaTabs";

export default function AgendaLayout({ children }: { children: React.ReactNode }) {
  return <><AgendaTabs />{children}</>;
}
