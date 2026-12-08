import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import CommentsFeed from '@/components/CommentsFeed';
import { getScopedComments } from '@/lib/comments-query';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My Comments — Dhansampatti Finance' };

export default async function CPMyCommentsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'channel_partner') redirect(dashboardPathForRole(session.role));

  const comments = await getScopedComments(session, { mineOnly: true });

  return (
    <>
      <Header role="channel_partner" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/cp" />
            <div>
              <h1 className="page-title">My Comments</h1>
              <p className="page-sub">Comments posted by you.</p>
            </div>
          </div>
        </div>
        <CommentsFeed role="channel_partner" comments={comments} />
      </main>
      <ToastContainer />
    </>
  );
}
