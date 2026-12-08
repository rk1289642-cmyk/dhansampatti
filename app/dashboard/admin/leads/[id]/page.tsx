import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LeadDetails from '@/components/LeadDetails';
import ToastContainer from '@/components/ToastContainer';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Lead Details — Dhansampatti Finance' };

export default async function AdminLeadDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'admin') redirect(dashboardPathForRole(session.role));

  const { id } = await params;

  return (
    <>
      <Header role="admin" userName={session.name} />
      <main className="page-container">
        <LeadDetails role="admin" leadId={id} />
      </main>
      <ToastContainer />
    </>
  );
}
