import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import ToastContainer from '@/components/ToastContainer';
import BackButton from '@/components/BackButton';
import CommentsFeed from '@/components/CommentsFeed';
import { getScopedComments } from '@/lib/comments-query';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'All Comments — Dhansampatti Finance' };

export default async function CPAllCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'channel_partner') redirect(dashboardPathForRole(session.role));

  const resolvedParams = await searchParams;
  const statusId = typeof resolvedParams?.status_id === 'string' ? resolvedParams.status_id : '';
  const comments = await getScopedComments(session, { statusId });

  return (
    <>
      <Header role="channel_partner" userName={session.name} userId={session.userId} avatarVersion={session.avatarVersion ?? null} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href="/dashboard/cp" />
            <div>
              <h1 className="page-title">All Comments</h1>
              <p className="page-sub">Comments across your assigned leads.</p>
            </div>
          </div>
        </div>
        <CommentsFeed role="channel_partner" comments={comments} showStatusFilter={true} />
      </main>
      <ToastContainer />
    </>
  );
}
