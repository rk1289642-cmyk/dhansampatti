import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LeadsManager from '@/components/LeadsManager';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Scheduled Leads — Dhansampatti Finance' };

export default async function UserScheduledLeadsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'user') redirect(dashboardPathForRole(session.role));

  return (
    <>
      <Header role="user" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/user" />
            <div>
              <h1 className="page-title">Scheduled Leads</h1>
              <p className="page-sub">Scheduled follow-up leads within your scope.</p>
            </div>
          </div>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <LeadsManager role="user" scheduledOnly={true} />
        </div>
      </main>
      <ToastContainer />
    </>
  );
}
