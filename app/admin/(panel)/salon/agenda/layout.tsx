import { AgendaTabs } from "@/components/admin/agenda/AgendaTabs";

export const metadata = { title: "Peque Nails · Agenda" };

export default function AgendaLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="adm-head sal-head"><h1>Agenda</h1><AgendaTabs /></header>
      {children}
    </>
  );
}
