import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LeadsManager from '@/components/LeadsManager';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My Leads — Dhansampatti Finance' };

export default async function AdminMyLeadsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'admin') redirect(dashboardPathForRole(session.role));

  return (
    <>
      <Header role="admin" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/admin" />
            <div>
              <h1 className="page-title">My Leads</h1>
              <p className="page-sub">Leads created by you.</p>
            </div>
          </div>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <LeadsManager role="admin" scope="mine" />
        </div>
      </main>
      <ToastContainer />
    </>
  );
}
