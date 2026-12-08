'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@/components/Modal';
import { toast } from '@/components/ToastContainer';
import { FIELD_LIMITS } from '@/lib/limits';

interface ProfileUser {
  name: string;
  email: string;
  address?: string | null;
  gender?: string | null;
  pan_card?: string | null;
  cp_email?: string | null;
  mobile_no?: string | null;
}

export default function EditProfile({ user, isCp }: { user: ProfileUser; isCp?: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState(user.address || '');
  const [gender, setGender] = useState(user.gender || '');
  const [panCard, setPanCard] = useState(user.pan_card || '');
  const [cpEmail, setCpEmail] = useState(user.cp_email || '');
  const [mobileNo, setMobileNo] = useState(user.mobile_no || '');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const body: Record<string, string | null> = {
      name,
      email,
      address: address || null,
      gender: gender || null,
      pan_card: panCard || null,
      mobile_no: mobileNo || null,
    };
    if (password) body.password = password;
    if (isCp) body.cp_email = cpEmail || null;

    const res = await fetch('/api/users/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    setLoading(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Failed to update profile' }));
      toast(d.error || 'Failed to update profile', 'error');
      return;
    }

    toast('Profile updated.', 'success');
    setPassword('');
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <div style={{ padding: '14px 16px', borderTop: '1px solid var(--border)' }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>
          Edit Profile & Password
        </button>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Edit Profile" width={520}>
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-grid">
            <div className="field">
              <label>Full Name <span className="req">*</span></label>
              <input type="text" maxLength={FIELD_LIMITS.fullName} value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Login Email <span className="req">*</span></label>
              <input type="email" maxLength={FIELD_LIMITS.email} value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label>New Password <span className="opt">(optional)</span></label>
              <input type="password" maxLength={FIELD_LIMITS.passwordMax} placeholder="Leave blank to keep current" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="field">
              <label>Mobile No.</label>
              <input type="tel" maxLength={FIELD_LIMITS.phone} value={mobileNo} onChange={(e) => setMobileNo(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="field">
              <label>Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="field">
              <label>PAN Card</label>
              <input type="text" maxLength={FIELD_LIMITS.panCard} value={panCard} onChange={(e) => setPanCard(e.target.value.toUpperCase())} />
            </div>
            {isCp && (
              <div className="field">
                <label>Office Email</label>
                <input type="email" maxLength={FIELD_LIMITS.email} value={cpEmail} onChange={(e) => setCpEmail(e.target.value)} />
              </div>
            )}
            <div className={`field${!isCp ? ' col-span-2' : ''}`}>
              <label>Address</label>
              <input type="text" maxLength={FIELD_LIMITS.address} value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
