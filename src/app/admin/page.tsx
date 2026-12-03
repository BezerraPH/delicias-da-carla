import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata: Metadata = {
  title: "Painel Administrativo | Delícias da Carla Confeitaria",
  description:
    "Gerencie pedidos, cardápio artesanal e mensagem padrão do WhatsApp da Delícias da Carla Confeitaria.",
};

export default function AdminPage() {
  return <AdminDashboard />;
}
