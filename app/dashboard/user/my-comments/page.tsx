import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import CommentsFeed from '@/components/CommentsFeed';
import { getScopedComments } from '@/lib/comments-query';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My Comments — Dhansampatti Finance' };

export default async function UserMyCommentsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'user') redirect(dashboardPathForRole(session.role));

  const comments = await getScopedComments(session, { mineOnly: true });

  return (
    <>
      <Header role="user" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/user" />
            <div>
              <h1 className="page-title">My Comments</h1>
              <p className="page-sub">Comments posted by you.</p>
            </div>
          </div>
        </div>
        <CommentsFeed role="user" comments={comments} />
      </main>
      <ToastContainer />
    </>
  );
}
