import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import CommentsFeed from '@/components/CommentsFeed';
import { getScopedComments } from '@/lib/comments-query';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My Comments — Dhansampatti Finance' };

export default async function SubDsaMyCommentsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'sub_dsa') redirect(dashboardPathForRole(session.role));

  const comments = await getScopedComments(session, { mineOnly: true });

  return (
    <>
      <Header role="sub_dsa" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/sub-dsa" />
            <div>
              <h1 className="page-title">My Comments</h1>
              <p className="page-sub">Comments posted by you.</p>
            </div>
          </div>
        </div>
        <CommentsFeed role="sub_dsa" comments={comments} showStatusFilter={false} />
      </main>
      <ToastContainer />
    </>
  );
}
