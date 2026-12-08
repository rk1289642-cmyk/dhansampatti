import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import ChannelPartnersManager from '@/components/ChannelPartnersManager';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Assigned Channel Partners — Dhansampatti Finance' };

export default async function UserAssignedPartnersPage() {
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
              <h1 className="page-title">Assigned Channel Partners</h1>
              <p className="page-sub">View and onboard channel partners assigned to you.</p>
            </div>
          </div>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <ChannelPartnersManager actorRole="user" roleFilter="channel_partner" />
        </div>
      </main>
      <ToastContainer />
    </>
  );
}
