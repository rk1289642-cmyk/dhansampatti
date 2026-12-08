import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import sql from '@/lib/db';
import Header from '@/components/Header';
import DashboardWorkspace from '@/components/DashboardWorkspace';
import ToastContainer from '@/components/ToastContainer';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Dashboard — Dhansampatti Finance' };

async function getCPStats(cpId: string) {
  const [total, created, sanctioned, disbursed] = await Promise.all([
    sql`SELECT COUNT(*) AS count FROM leads WHERE cp_id = ${cpId}`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE l.cp_id = ${cpId} AND ls.lead_status = 'Lead Created'`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE l.cp_id = ${cpId} AND ls.lead_status = 'Sanction'`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE l.cp_id = ${cpId} AND ls.lead_status = 'Disbursal'`,
  ]);
  return {
    totalLeads: Number(total[0].count),
    totalCreated: Number(created[0].count),
    totalSanctioned: Number(sanctioned[0].count),
    totalDisbursed: Number(disbursed[0].count),
  };
}

export default async function CPDashboard() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'channel_partner') redirect(dashboardPathForRole(session.role));

  const stats = await getCPStats(session.userId);

  return (
    <>
      <Header role="channel_partner" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <DashboardWorkspace role="channel_partner" initialStats={stats} />
      </main>
      <ToastContainer />
    </>
  );
}
