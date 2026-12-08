'use client';

import { useState, FormEvent } from 'react';
import { toast } from '@/components/ToastContainer';
import CheckboxDropdown from './CheckboxDropdown';
import { FIELD_LIMITS } from '@/lib/limits';
import { Bank, ChannelPartner, ManagedUser } from './lead-types';

const PAN_REGEX  = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function isValidIndianMobile(v: string) {
  return /^[6-9]\d{9}$/.test(v.trim());
}

function maxDobDate(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 18);
  return d.toISOString().split('T')[0];
}

function isAtLeast18(dateStr: string): boolean {
  if (!dateStr) return true;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 18);
  return new Date(dateStr) <= cutoff;
}

export interface UserFormProps {
  initial?: Partial<ManagedUser>;
  actorRole: 'admin' | 'user' | 'channel_partner';
  fixedRole?: 'user' | 'channel_partner' | 'sub_dsa';
  banks: Bank[];
  allChannelPartners?: ChannelPartner[];
  onSuccess: () => void;
  onClose?: () => void;
}

export default function UserForm({
  initial,
  actorRole,
  fixedRole,
  banks,
  allChannelPartners = [],
  onSuccess,
  onClose,
}: UserFormProps) {
  const isEdit = Boolean(initial?.id);

  const [targetRole, setTargetRole] = useState<'user' | 'channel_partner' | 'sub_dsa'>(
    fixedRole ??
      (initial?.role_name === 'user'
        ? 'user'
        : initial?.role_name === 'sub_dsa'
          ? 'sub_dsa'
          : actorRole === 'channel_partner'
            ? 'sub_dsa'
            : 'channel_partner')
  );

  const [name, setName] = useState(initial?.name ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [gender, setGender] = useState(initial?.gender ?? '');
  const [mobileNo, setMobileNo] = useState(initial?.mobile_no ?? '');
  const [dob, setDob] = useState(initial?.dob ? initial.dob.split('T')[0] : '');
  const [panCard, setPanCard] = useState(initial?.pan_card ?? '');
  const [aadharNo, setAadharNo] = useState(initial?.aadhar_no ?? '');
  const [cpEmail, setCpEmail] = useState(initial?.cp_email ?? '');
  const [bankName, setBankName] = useState(initial?.bank_name ?? '');
  const [accountNo, setAccountNo] = useState(initial?.account_no ?? '');
  const [ifscCode, setIfscCode] = useState(initial?.ifsc_code ?? '');
  const [pinCode, setPinCode] = useState(initial?.pin_code ?? '');
  const [officeAddress, setOfficeAddress] = useState(initial?.office_address ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [assignedCpIds, setAssignedCpIds] = useState<string[]>(initial?.assigned_cp_ids ?? []);
  const [parentCpId, setParentCpId] = useState<string>(initial?.parent_cp_id ?? '');

  const [loading, setLoading] = useState(false);
  const [mobileError, setMobileError] = useState('');
  const [dobError, setDobError] = useState('');
  const [ifscError, setIfscError] = useState('');
  const [pinError, setPinError] = useState('');
  const [aadharError, setAadharError] = useState('');

  const panFilled = panCard.trim().length > 0;
  const panInvalid = panFilled && !PAN_REGEX.test(panCard);

  const showRoleSelect = actorRole === 'admin' && !fixedRole;
  const showCpAssign = actorRole === 'admin' && targetRole === 'user';
  const showParentCpSelect = actorRole === 'admin' && targetRole === 'sub_dsa';

  function resetForm() {
    setName('');
    setEmail('');
    setPassword('');
    setGender('');
    setMobileNo('');
    setDob('');
    setPanCard('');
    setAadharNo('');
    setCpEmail('');
    setBankName('');
    setAccountNo('');
    setIfscCode('');
    setPinCode('');
    setOfficeAddress('');
    setAddress('');
    setAssignedCpIds([]);
    setParentCpId('');
    setMobileError('');
    setDobError('');
    setIfscError('');
    setPinError('');
    setAadharError('');
  }

  function validateMobile(v: string) {
    if (!v) { setMobileError(''); return true; }
    if (!/^\d+$/.test(v)) { setMobileError('Only digits allowed.'); return false; }
    if (!isValidIndianMobile(v)) { setMobileError('Enter valid 10-digit number (starts 6–9).'); return false; }
    setMobileError(''); return true;
  }

  function validateDob(v: string) {
    if (!v) { setDobError(''); return true; }
    if (!isAtLeast18(v)) { setDobError('Must be at least 18 years old.'); return false; }
    setDobError(''); return true;
  }

  function validateIfsc(v: string) {
    if (!v) { setIfscError(''); return true; }
    if (!IFSC_REGEX.test(v.toUpperCase())) { setIfscError('Invalid IFSC (e.g. SBIN0001234).'); return false; }
    setIfscError(''); return true;
  }

  function validatePin(v: string) {
    if (!v) { setPinError(''); return true; }
    if (!/^\d{6}$/.test(v)) { setPinError('PIN code must be 6 digits.'); return false; }
    setPinError(''); return true;
  }

  function validateAadhar(v: string) {
    if (!v) { setAadharError(''); return true; }
    if (!/^\d{12}$/.test(v)) { setAadharError('Aadhaar must be 12 digits.'); return false; }
    setAadharError(''); return true;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const ok =
      validateMobile(mobileNo) &&
      validateDob(dob) &&
      validateIfsc(ifscCode) &&
      validatePin(pinCode) &&
      validateAadhar(aadharNo);

    if (panInvalid || !ok) {
      toast('Please fix the validation errors before submitting.', 'error');
      return;
    }

    if (!name.trim() || !email.trim()) {
      toast('Name and login email are required.', 'error');
      return;
    }

    if (!isEdit && !password) {
      toast('Password is required for new accounts.', 'error');
      return;
    }

    if (showParentCpSelect && !parentCpId) {
      toast('Please select a parent Channel Partner for the Sub-DSA.', 'error');
      return;
    }

    setLoading(true);

    const resolvedRole =
      actorRole === 'admin'
        ? targetRole
        : actorRole === 'channel_partner'
          ? 'sub_dsa'
          : 'channel_partner';

    const body: Record<string, unknown> = {
      name: name.trim(),
      email: email.trim(),
      address: address.trim() || null,
      gender: gender || null,
      cp_email: cpEmail.trim() || null,
      pan_card: panCard.trim() || null,
      mobile_no: mobileNo || null,
      dob: dob || null,
      aadhar_no: aadharNo || null,
      bank_name: bankName || null,
      account_no: accountNo || null,
      ifsc_code: ifscCode.toUpperCase() || null,
      office_address: officeAddress.trim() || null,
      pin_code: pinCode || null,
      role_name: resolvedRole,
      assigned_cp_ids: showCpAssign ? assignedCpIds : [],
      ...(showParentCpSelect && { parent_cp_id: parentCpId }),
    };
    if (password) body.password = password;

    const url = isEdit ? `/api/users/channel-partners/${initial!.id}` : '/api/users/channel-partners';
    const method = isEdit ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    setLoading(false);

    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Failed to save.' }));
      toast(d.error ?? 'Failed to save.', 'error');
      return;
    }

    const label =
      actorRole === 'channel_partner'
        ? 'User'
        : targetRole === 'user'
          ? 'User'
          : targetRole === 'sub_dsa'
            ? 'Sub-DSA'
            : 'Channel Partner';
    toast(isEdit ? `${label} updated.` : `${label} added.`, 'success');
    if (!isEdit && !onClose) {
      resetForm();
    }
    onSuccess();
    onClose?.();
  }

  const displayRoleLabel =
    actorRole === 'channel_partner'
      ? 'User'
      : targetRole === 'user'
        ? 'User'
        : targetRole === 'sub_dsa'
          ? 'Sub-DSA'
          : 'Channel Partner';

  const submitLabel = isEdit ? `Save ${displayRoleLabel}` : `Create ${displayRoleLabel}`;

  return (
    <form onSubmit={handleSubmit} className="form-stack" noValidate>
      <div className="form-grid">
        {showRoleSelect && (
          <div className="field">
            <label htmlFor="uf-role">Account Role <span className="req">*</span></label>
            <select
              id="uf-role"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value as 'user' | 'channel_partner' | 'sub_dsa')}
              disabled={isEdit}
            >
              <option value="channel_partner">Channel Partner</option>
              <option value="user">User</option>
              <option value="sub_dsa">Sub-DSA</option>
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="uf-name">Full Name <span className="req">*</span></label>
          <input id="uf-name" type="text" maxLength={FIELD_LIMITS.fullName} placeholder="Priya Sharma" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="uf-email">Login Email <span className="req">*</span></label>
          <input id="uf-email" type="email" maxLength={FIELD_LIMITS.email} placeholder="priya@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="uf-password">
            Password {isEdit ? <span className="opt">(optional)</span> : <span className="req">*</span>}
          </label>
          <div className="input-icon-wrapper">
            <input
              id="uf-password"
              type={showPass ? 'text' : 'password'}
              maxLength={FIELD_LIMITS.passwordMax}
              placeholder={isEdit ? 'Leave blank to keep current' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={!isEdit}
            />
            <button
              type="button"
              className="input-icon-btn"
              onClick={() => setShowPass((p) => !p)}
              aria-label="Toggle password"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
        </div>

        {!showRoleSelect && (
          <div className="field">
            <label htmlFor="uf-gender-inline">Gender</label>
            <select id="uf-gender-inline" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        )}

        {showCpAssign && (
          <div className="field col-span-2">
            <label>Assign Channel Partners</label>
            <CheckboxDropdown
              options={allChannelPartners}
              selectedIds={assignedCpIds}
              onChange={setAssignedCpIds}
              placeholder="Select channel partners to assign"
            />
          </div>
        )}

        {showParentCpSelect && (
          <div className="field col-span-2">
            <label htmlFor="uf-parent-cp">Parent Channel Partner <span className="req">*</span></label>
            <select
              id="uf-parent-cp"
              value={parentCpId}
              onChange={(e) => setParentCpId(e.target.value)}
              required
            >
              <option value="">Select channel partner</option>
              {allChannelPartners.map((cp) => (
                <option key={cp.id} value={cp.id}>{cp.name}</option>
              ))}
            </select>
          </div>
        )}

        {showRoleSelect && (
          <div className="field">
            <label htmlFor="uf-gender">Gender</label>
            <select id="uf-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="uf-mobile">Mobile No.</label>
          <input
            id="uf-mobile"
            type="tel"
            inputMode="numeric"
            placeholder="9876543210"
            maxLength={10}
            value={mobileNo}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              setMobileNo(v);
              if (mobileError) validateMobile(v);
            }}
            onBlur={() => validateMobile(mobileNo)}
          />
          {mobileError && <span className="field-error">{mobileError}</span>}
        </div>

        <div className="field">
          <label htmlFor="uf-dob">Date of Birth <span className="opt">(18+)</span></label>
          <input
            id="uf-dob"
            type="date"
            max={maxDobDate()}
            value={dob}
            onChange={(e) => {
              setDob(e.target.value);
              if (dobError) validateDob(e.target.value);
            }}
            onBlur={() => validateDob(dob)}
          />
          {dobError && <span className="field-error">{dobError}</span>}
        </div>

        <div className="field">
          <label htmlFor="uf-cp-email">Office Email</label>
          <input id="uf-cp-email" type="email" maxLength={FIELD_LIMITS.email} placeholder="office@firm.com" value={cpEmail} onChange={(e) => setCpEmail(e.target.value)} />
        </div>

        {!showRoleSelect && <div className="field"><label htmlFor="uf-pan-a">PAN Card</label><input id="uf-pan-a" type="text" placeholder="ABCDE1234F" maxLength={10} value={panCard} onChange={(e) => setPanCard(e.target.value.toUpperCase())} />{panInvalid && <span className="field-hint-warn">Format: AAAAA9999A</span>}{panFilled && !panInvalid && <span className="field-hint-ok">Valid PAN format</span>}</div>}
        {showRoleSelect && <div className="field"><label htmlFor="uf-pan-b">PAN Card</label><input id="uf-pan-b" type="text" placeholder="ABCDE1234F" maxLength={10} value={panCard} onChange={(e) => setPanCard(e.target.value.toUpperCase())} />{panInvalid && <span className="field-hint-warn">Format: AAAAA9999A</span>}{panFilled && !panInvalid && <span className="field-hint-ok">Valid PAN format</span>}</div>}

        <div className="field">
          <label htmlFor="uf-aadhar">Aadhaar No.</label>
          <input
            id="uf-aadhar"
            type="text"
            inputMode="numeric"
            placeholder="123456789012"
            maxLength={12}
            value={aadharNo}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              setAadharNo(v);
              if (aadharError) validateAadhar(v);
            }}
            onBlur={() => validateAadhar(aadharNo)}
          />
          {aadharError && <span className="field-error">{aadharError}</span>}
        </div>

        <div className="field">
          <label htmlFor="uf-bank">Bank Name</label>
          <select id="uf-bank" value={bankName} onChange={(e) => setBankName(e.target.value)}>
            <option value="">Select bank</option>
            {banks.map((b) => (
              <option key={b.id} value={b.bank_name}>{b.bank_name}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="uf-account">Account No.</label>
          <input
            id="uf-account"
            type="text"
            inputMode="numeric"
            placeholder="0123456789"
            maxLength={30}
            value={accountNo}
            onChange={(e) => setAccountNo(e.target.value.replace(/\D/g, ''))}
          />
        </div>

        <div className="field">
          <label htmlFor="uf-ifsc">IFSC Code</label>
          <input
            id="uf-ifsc"
            type="text"
            placeholder="SBIN0001234"
            maxLength={11}
            value={ifscCode}
            onChange={(e) => {
              const v = e.target.value.toUpperCase();
              setIfscCode(v);
              if (ifscError) validateIfsc(v);
            }}
            onBlur={() => validateIfsc(ifscCode)}
          />
          {ifscError && <span className="field-error">{ifscError}</span>}
        </div>

        <div className="field">
          <label htmlFor="uf-pin">PIN Code</label>
          <input
            id="uf-pin"
            type="text"
            inputMode="numeric"
            placeholder="560001"
            maxLength={6}
            value={pinCode}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              setPinCode(v);
              if (pinError) validatePin(v);
            }}
            onBlur={() => validatePin(pinCode)}
          />
          {pinError && <span className="field-error">{pinError}</span>}
        </div>

        <div className="field">
          <label htmlFor="uf-office-address">Office Address</label>
          <input id="uf-office-address" type="text" maxLength={FIELD_LIMITS.officeAddress} placeholder="Shop 5, MG Road, Bengaluru" value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} />
        </div>

        <div className={`field${!showRoleSelect ? ' col-span-2' : ''}`}>
          <label htmlFor="uf-address">Residential Address</label>
          <input id="uf-address" type="text" maxLength={FIELD_LIMITS.address} placeholder="123 Residency Road, Bengaluru" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
      </div>

      <div className="form-actions">
        {onClose && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading || panInvalid}>
          {loading ? <span className="spinner" /> : submitLabel}
        </button>
      </div>
    </form>
  );
}
