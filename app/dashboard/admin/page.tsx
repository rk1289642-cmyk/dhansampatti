import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import sql from '@/lib/db';
import Header from '@/components/Header';
import DashboardWorkspace from '@/components/DashboardWorkspace';
import ToastContainer from '@/components/ToastContainer';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Admin Dashboard — Dhansampatti Finance' };

async function getAdminStats() {
  const [leads, cps, sanctioned, disbursed] = await Promise.all([
    sql`SELECT COUNT(*) AS count FROM leads`,
    sql`SELECT COUNT(*) AS count FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_name = 'channel_partner'`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE ls.lead_status = 'Sanction'`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE ls.lead_status = 'Disbursal'`,
  ]);
  return {
    totalLeads: Number(leads[0].count),
    totalCPs: Number(cps[0].count),
    totalSanctioned: Number(sanctioned[0].count),
    totalDisbursed: Number(disbursed[0].count),
  };
}

export default async function AdminDashboard() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'admin') redirect(dashboardPathForRole(session.role));

  const stats = await getAdminStats();

  return (
    <>
      <Header role="admin" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <DashboardWorkspace role="admin" initialStats={stats} />
      </main>
      <ToastContainer />
    </>
  );
}
