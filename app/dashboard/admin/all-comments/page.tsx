import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import CommentsFeed from '@/components/CommentsFeed';
import { getScopedComments } from '@/lib/comments-query';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'All Comments — Dhansampatti Finance' };

export default async function AdminAllCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'admin') redirect(dashboardPathForRole(session.role));

  const resolvedParams = await searchParams;
  const statusId = typeof resolvedParams?.status_id === 'string' ? resolvedParams.status_id : '';
  const comments = await getScopedComments(session, { statusId });

  return (
    <>
      <Header role="admin" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/admin" />
            <div>
              <h1 className="page-title">All Comments</h1>
              <p className="page-sub">Recent comments and status updates across all leads.</p>
            </div>
          </div>
        </div>
        <CommentsFeed role="admin" comments={comments} showStatusFilter={true} />
      </main>
      <ToastContainer />
    </>
  );
}
