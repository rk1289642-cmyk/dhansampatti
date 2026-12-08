import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LeadDetails from '@/components/LeadDetails';
import ToastContainer from '@/components/ToastContainer';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Lead Details — Dhansampatti Finance' };

export default async function SubDsaLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'sub_dsa') redirect(dashboardPathForRole(session.role));

  const { id } = await params;

  return (
    <>
      <Header role="sub_dsa" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <LeadDetails role="sub_dsa" leadId={id} />
      </main>
      <ToastContainer />
    </>
  );
}
