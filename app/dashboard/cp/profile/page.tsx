import { getSession, dashboardPathForRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
import ProfileView from '@/components/ProfileView';
import ToastContainer from '@/components/ToastContainer';
import { getUserProfile } from '@/lib/profile-query';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Profile — Dhansampatti Finance' };

export default async function CPProfilePage() {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'channel_partner') redirect(dashboardPathForRole(session.role));

  const user = await getUserProfile(session.userId);
  if (!user) redirect('/login');

  return (
    <>
      <ProfileView role="channel_partner" user={user} />
      <ToastContainer />
    </>
  );
}
