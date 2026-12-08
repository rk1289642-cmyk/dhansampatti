import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LeadsManager from '@/components/LeadsManager';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Scheduled Leads — Dhansampatti Finance' };

export default async function CPScheduledLeadsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'channel_partner') redirect(dashboardPathForRole(session.role));

  return (
    <>
      <Header role="channel_partner" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/cp" />
            <div>
              <h1 className="page-title">Scheduled Leads</h1>
              <p className="page-sub">Your leads with scheduled follow-ups.</p>
            </div>
          </div>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <LeadsManager role="channel_partner" scheduledOnly={true} />
        </div>
      </main>
      <ToastContainer />
    </>
  );
}
