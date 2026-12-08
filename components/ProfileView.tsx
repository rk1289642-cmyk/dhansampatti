import Header from '@/components/Header';
import BackButton from '@/components/BackButton';
import EditProfile from '@/components/EditProfile';
import UserAvatar from '@/components/UserAvatar';
import AvatarUploader from '@/components/AvatarUploader';
import type { UserRole } from '@/components/lead-types';

interface ProfileUser {
  id: string;
  name: string;
  email: string;
  address: string | null;
  gender: string | null;
  cp_email: string | null;
  pan_card: string | null;
  mobile_no: string | null;
  bank_name: string | null;
  ifsc_code: string | null;
  office_address: string | null;
  pin_code: string | null;
  avatar_v: number | null;
  created_at: string;
}

export default function ProfileView({ role, user }: { role: UserRole; user: ProfileUser }) {
  const base =
    role === 'admin'
      ? '/dashboard/admin'
      : role === 'user'
        ? '/dashboard/user'
        : role === 'sub_dsa'
          ? '/dashboard/sub-dsa'
          : '/dashboard/cp';

  const roleLabel =
    role === 'admin'
      ? 'Admin'
      : role === 'user'
        ? 'User'
        : role === 'sub_dsa'
          ? 'Sub-DSA'
          : 'Channel Partner';

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Full Name', value: user.name },
    { label: 'Login Email', value: user.email },
    { label: 'Mobile No.', value: user.mobile_no ?? '—' },
    { label: 'Gender', value: user.gender ? user.gender.charAt(0).toUpperCase() + user.gender.slice(1) : '—' },
    { label: 'PAN Card', value: user.pan_card ?? '—' },
    ...(role === 'channel_partner' ? [{ label: 'Office Email', value: user.cp_email ?? '—' }] : []),
    { label: 'Bank Name', value: user.bank_name ?? '—' },
    { label: 'IFSC Code', value: user.ifsc_code ?? '—' },
    { label: 'Address', value: user.address ?? '—' },
    { label: 'Role', value: roleLabel },
  ];

  return (
    <>
      <Header role={role} userName={user.name} userId={user.id} avatarVersion={user.avatar_v} />
      <main className="page-container">
        <div className="page-top">
          <div className="page-title-group">
            <BackButton href={base} />
            <div>
              <h1 className="page-title">Profile</h1>
              <p className="page-sub">Account details, profile picture, and password settings.</p>
            </div>
          </div>
        </div>

        <div className="profile-layout">
          <div className="card profile-avatar-card">
            <div className="profile-initials">
              <UserAvatar userId={user.id} name={user.name} avatarVersion={user.avatar_v} size={76} />
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.9375rem', overflowWrap: 'anywhere' }}>{user.name}</div>
            <span className="badge badge-blue">{roleLabel}</span>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Joined {new Date(user.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
            </div>
            <AvatarUploader hasAvatar={Boolean(user.avatar_v)} />
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            {rows.map((r) => (
              <div key={r.label} className="profile-row">
                <span className="profile-row-label">{r.label}</span>
                <span className="profile-row-value">{r.value}</span>
              </div>
            ))}
            <EditProfile user={user} isCp={role === 'channel_partner'} />
          </div>
        </div>
      </main>
    </>
  );
}
