import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import sql from '@/lib/db';
import { buildLeadScopeCondition } from '@/lib/scope';
import Header from '@/components/Header';
import DashboardWorkspace from '@/components/DashboardWorkspace';
import ToastContainer from '@/components/ToastContainer';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Dashboard — Dhansampatti Finance' };

async function getSubDsaStats(session: { userId: string; role: 'sub_dsa'; name: string }) {
  const { condition, assignedCpIds } = await buildLeadScopeCondition(session);
  const [leads, sanctioned, disbursed] = await Promise.all([
    sql`SELECT COUNT(*) AS count FROM leads l WHERE ${condition}`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE ${condition} AND ls.lead_status = 'Sanction'`,
    sql`SELECT COUNT(*) AS count FROM leads l JOIN lead_statuses ls ON ls.id = l.status_id WHERE ${condition} AND ls.lead_status = 'Disbursal'`,
  ]);
  return {
    totalLeads: Number(leads[0].count),
    totalCPs: assignedCpIds.length,
    totalSanctioned: Number(sanctioned[0].count),
    totalDisbursed: Number(disbursed[0].count),
  };
}

export default async function SubDsaDashboard() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'sub_dsa') redirect(dashboardPathForRole(session.role));

  const stats = await getSubDsaStats({ userId: session.userId, role: 'sub_dsa', name: session.name });

  return (
    <>
      <Header role="sub_dsa" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <DashboardWorkspace role="sub_dsa" initialStats={stats} />
      </main>
      <ToastContainer />
    </>
  );
}
