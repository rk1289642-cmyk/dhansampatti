'use client';

import React, { useState, FormEvent } from 'react';
import { toast } from '@/components/ToastContainer';
import { FIELD_LIMITS } from '@/lib/limits';
import { Bank, Lead, LoanType, LeadStatus, ChannelPartner, UserRole } from './lead-types';

const PROPERTY_ONLY  = new Set(['Legal & Technical', 'Transaction', 'PDD Clearance']);
const PROPERTY_LOANS = new Set(['Home Loan', 'Loan Against Property (LAP)']);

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

function isValidIndianMobile(v: string): boolean {
  return /^[6-9]\d{9}$/.test(v.trim());
}

function toDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface LeadFormProps {
  initial?: Partial<Lead>;
  role: UserRole;
  loanTypes: LoanType[];
  statuses: LeadStatus[];
  banks: Bank[];
  channelPartners: ChannelPartner[];
  onSuccess: () => void;
  onClose?: () => void;
}

export default function LeadForm({
  initial,
  role,
  loanTypes,
  statuses,
  banks,
  channelPartners,
  onSuccess,
  onClose,
}: LeadFormProps) {
  const isEdit = Boolean(initial?.id);
  const canAssignCp = role === 'admin' || role === 'user' || role === 'sub_dsa';

  const defaultStatus = statuses.find((s) => s.stage_order === 1) || statuses[0];

  const [fullName, setFullName] = useState(initial?.full_name ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [dob, setDob] = useState(initial?.dob ? initial.dob.split('T')[0] : '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [loanTypeId, setLoanTypeId] = useState(String(initial?.loan_type_id ?? ''));
  const [loanAmount, setLoanAmount] = useState(initial?.loan_amount ?? '');
  const [bankName, setBankName] = useState(initial?.bank_name ?? '');
  const [statusId, setStatusId] = useState(String(initial?.status_id ?? defaultStatus?.id ?? ''));
  const [company, setCompany] = useState(initial?.company ?? '');
  const [scheduledAt, setScheduledAt] = useState(toDatetimeLocal(initial?.scheduled_at));
  const [occupation, setOccupation] = useState(initial?.occupation ?? '');
  const [salary, setSalary] = useState(initial?.salary ?? '');
  const [turnover, setTurnover] = useState(initial?.turnover ?? '');
  const [cpId, setCpId] = useState<string>(
    initial?.id ? (initial.cp_id ? initial.cp_id : 'self') : 'self'
  );
  const [loanNumber, setLoanNumber] = useState(initial?.loan_number ?? '');
  const [loginDate, setLoginDate] = useState(initial?.login_date ? initial.login_date.split('T')[0] : '');
  const [sanctionDate, setSanctionDate] = useState(initial?.sanction_date ? initial.sanction_date.split('T')[0] : '');
  const [disbursalDate, setDisbursalDate] = useState(initial?.disbursal_date ? initial.disbursal_date.split('T')[0] : '');
  const [transactionDate, setTransactionDate] = useState(initial?.transaction_date ? initial.transaction_date.split('T')[0] : '');
  const [remark, setRemark] = useState(initial?.remark ?? '');

  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [dobError, setDobError] = useState('');
  const [loanAmountError, setLoanAmountError] = useState('');

  const effectiveStatusId = statusId || String(defaultStatus?.id ?? '');
  const selectedLoanTypeName = loanTypes.find((l) => l.id === Number(loanTypeId))?.loan_type ?? '';
  const visibleStatuses = statuses.filter((s) =>
    PROPERTY_ONLY.has(s.lead_status) ? PROPERTY_LOANS.has(selectedLoanTypeName) : true
  );

  const currentStatus = statuses.find((s) => s.id === Number(effectiveStatusId));
  const stageOrder = currentStatus?.stage_order ?? 1;
  const showLoanNumber = stageOrder > 1;

  function resetForm() {
    setFullName('');
    setPhone('');
    setDob('');
    setLocation('');
    setLoanTypeId('');
    setLoanAmount('');
    setBankName('');
    setStatusId(String(defaultStatus?.id ?? ''));
    setCompany('');
    setScheduledAt('');
    setOccupation('');
    setSalary('');
    setTurnover('');
    setCpId('self');
    setLoanNumber('');
    setLoginDate('');
    setSanctionDate('');
    setDisbursalDate('');
    setTransactionDate('');
    setRemark('');
    setPhoneError('');
    setDobError('');
    setLoanAmountError('');
  }

  function validatePhone(value: string) {
    if (!value) { setPhoneError('Mobile number is required.'); return false; }
    if (!/^\d+$/.test(value)) { setPhoneError('Only digits are allowed.'); return false; }
    if (!isValidIndianMobile(value)) { setPhoneError('Enter a valid 10-digit number (starts 6–9).'); return false; }
    setPhoneError('');
    return true;
  }

  function validateDob(value: string) {
    if (!value) { setDobError(''); return true; }
    if (!isAtLeast18(value)) { setDobError('Applicant must be at least 18 years old.'); return false; }
    setDobError('');
    return true;
  }

  function validateLoanAmount(value: string) {
    if (!value.trim()) { setLoanAmountError('Loan amount is required.'); return false; }
    if (Number.isNaN(Number(value)) || Number(value) <= 0) {
      setLoanAmountError('Enter a valid positive amount.');
      return false;
    }
    setLoanAmountError('');
    return true;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const phoneOk = validatePhone(phone);
    const dobOk = validateDob(dob);
    const loanAmountOk = validateLoanAmount(loanAmount);
    if (!phoneOk || !dobOk || !loanAmountOk) return;
    if (!fullName.trim() || !loanTypeId || !bankName || !effectiveStatusId) {
      toast('Please fill all required fields.', 'error');
      return;
    }

    setLoading(true);
    const body = {
      full_name: fullName.trim(),
      phone,
      dob: dob || null,
      status_id: Number(effectiveStatusId),
      loan_number: showLoanNumber ? (loanNumber || null) : null,
      loan_type_id: Number(loanTypeId),
      loan_amount: loanAmount || null,
      bank_name: bankName || null,
      remark: remark.trim() || null,
      login_date: stageOrder >= 2 ? (loginDate || null) : null,
      sanction_date: stageOrder >= 3 ? (sanctionDate || null) : null,
      disbursal_date: stageOrder >= 4 ? (disbursalDate || null) : null,
      transaction_date: PROPERTY_LOANS.has(selectedLoanTypeName) && stageOrder >= 6 ? (transactionDate || null) : null,
      scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      company: company.trim() || null,
      occupation: occupation || null,
      salary: occupation === 'salaried' ? (salary || null) : null,
      turnover: occupation === 'self_employed' ? (turnover || null) : null,
      location: location.trim() || null,
      ...(canAssignCp && { cp_id: cpId === 'self' ? null : (cpId || null) }),
    };

    const url = isEdit ? `/api/leads/${initial!.id}` : '/api/leads';
    const method = isEdit ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    setLoading(false);

    if (!res.ok) {
      const d = await res.json().catch(() => ({ error: 'Unknown error' }));
      toast(d.error ?? 'Failed to save lead.', 'error');
      return;
    }

    toast(isEdit ? 'Lead updated.' : 'Lead added.', 'success');
    if (!isEdit && !onClose) {
      resetForm();
    }
    onSuccess();
    onClose?.();
  }

  return (
    <form onSubmit={handleSubmit} className="form-stack" noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="lf-fullname">Full Name <span className="req">*</span></label>
          <input id="lf-fullname" type="text" maxLength={FIELD_LIMITS.fullName} placeholder="Rajesh Kumar" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="lf-phone">Phone <span className="req">*</span></label>
          <input
            id="lf-phone"
            type="tel"
            inputMode="numeric"
            placeholder="9876543210"
            maxLength={10}
            value={phone}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '');
              setPhone(val);
              if (phoneError) validatePhone(val);
            }}
            onBlur={() => validatePhone(phone)}
            required
          />
          {phoneError && <span className="field-error">{phoneError}</span>}
        </div>

        <div className="field">
          <label htmlFor="lf-dob">Date of Birth</label>
          <input
            id="lf-dob"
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
          <label htmlFor="lf-location">Location</label>
          <input id="lf-location" type="text" maxLength={FIELD_LIMITS.location} placeholder="Mumbai, Maharashtra" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="lf-loan-type">Loan Type <span className="req">*</span></label>
          <select id="lf-loan-type" value={loanTypeId} onChange={(e) => setLoanTypeId(e.target.value)} required>
            <option value="">Select loan type</option>
            {loanTypes.map((lt) => (
              <option key={lt.id} value={lt.id}>{lt.loan_type}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lf-loan-amount">Loan Amount <span className="req">*</span></label>
          <input
            id="lf-loan-amount"
            type="number"
            step="0.01"
            placeholder="500000"
            value={loanAmount}
            onChange={(e) => {
              setLoanAmount(e.target.value);
              if (loanAmountError) validateLoanAmount(e.target.value);
            }}
            onBlur={() => validateLoanAmount(loanAmount)}
            required
          />
          {loanAmountError && <span className="field-error">{loanAmountError}</span>}
        </div>

        <div className="field">
          <label htmlFor="lf-bank">Bank <span className="req">*</span></label>
          <select id="lf-bank" value={bankName} onChange={(e) => setBankName(e.target.value)} required>
            <option value="">Select bank</option>
            {banks.map((b) => (
              <option key={b.id} value={b.bank_name}>{b.bank_name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lf-status">Lead Status <span className="req">*</span></label>
          <select id="lf-status" value={effectiveStatusId} onChange={(e) => setStatusId(e.target.value)} required>
            <option value="">Select status</option>
            {visibleStatuses.map((s) => (
              <option key={s.id} value={s.id}>{s.lead_status}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="lf-company">Company / Employer</label>
          <input id="lf-company" type="text" maxLength={FIELD_LIMITS.company} placeholder="ABC Pvt Ltd" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="lf-scheduled">Scheduled Follow-up</label>
          <input id="lf-scheduled" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
        </div>

        <div className={`field${!occupation ? ' col-span-2' : ''}`}>
          <label htmlFor="lf-occupation">Occupation</label>
          <select
            id="lf-occupation"
            value={occupation}
            onChange={(e) => {
              setOccupation(e.target.value);
              setSalary('');
              setTurnover('');
            }}
          >
            <option value="">Select occupation</option>
            <option value="salaried">Salaried</option>
            <option value="self_employed">Self Employed</option>
          </select>
        </div>
        {occupation === 'salaried' && (
          <div className="field">
            <label htmlFor="lf-salary">Monthly Salary (₹)</label>
            <input id="lf-salary" type="number" step="0.01" placeholder="50000" value={salary} onChange={(e) => setSalary(e.target.value)} />
          </div>
        )}
        {occupation === 'self_employed' && (
          <div className="field">
            <label htmlFor="lf-turnover">Annual Turnover (₹)</label>
            <input id="lf-turnover" type="number" step="0.01" placeholder="1200000" value={turnover} onChange={(e) => setTurnover(e.target.value)} />
          </div>
        )}

        {canAssignCp && (
          <div className={`field${!showLoanNumber ? ' col-span-2' : ''}`}>
            <label htmlFor="lf-cp">Assign Channel Partner <span className="req">*</span></label>
            <select id="lf-cp" value={cpId} onChange={(e) => setCpId(e.target.value)}>
              <option value="self">Self (Direct Lead)</option>
              {channelPartners.map((cp) => (
                <option key={cp.id} value={cp.id}>{cp.name}</option>
              ))}
            </select>
          </div>
        )}

        {showLoanNumber && (
          <div className={`field${!canAssignCp ? ' col-span-2' : ''}`}>
            <label htmlFor="lf-loan-num">Loan Number <span className="opt">(optional)</span></label>
            <input id="lf-loan-num" type="text" maxLength={FIELD_LIMITS.loanNumber} placeholder="LN-00123" value={loanNumber} onChange={(e) => setLoanNumber(e.target.value)} />
          </div>
        )}

        {stageOrder >= 2 && (
          <div className="field">
            <label htmlFor="lf-login-date">Login Date</label>
            <input id="lf-login-date" type="date" value={loginDate} onChange={(e) => setLoginDate(e.target.value)} />
          </div>
        )}
        {stageOrder >= 3 && (
          <div className="field">
            <label htmlFor="lf-sanction-date">Sanction Date</label>
            <input id="lf-sanction-date" type="date" value={sanctionDate} onChange={(e) => setSanctionDate(e.target.value)} />
          </div>
        )}
        {stageOrder >= 4 && (
          <div className="field">
            <label htmlFor="lf-disbursal-date">Disbursal Date</label>
            <input id="lf-disbursal-date" type="date" value={disbursalDate} onChange={(e) => setDisbursalDate(e.target.value)} />
          </div>
        )}
        {PROPERTY_LOANS.has(selectedLoanTypeName) && stageOrder >= 6 && (
          <div className="field">
            <label htmlFor="lf-transaction-date">Transaction Date</label>
            <input id="lf-transaction-date" type="date" value={transactionDate} onChange={(e) => setTransactionDate(e.target.value)} />
          </div>
        )}

        <div className="field col-span-2">
          <label htmlFor="lf-remark">Remark / Note <span className="opt">(optional)</span></label>
          <input id="lf-remark" type="text" maxLength={FIELD_LIMITS.remark} placeholder="Additional context or follow-up note" value={remark} onChange={(e) => setRemark(e.target.value)} />
          <span className="char-counter">{remark.length} / {FIELD_LIMITS.remark}</span>
        </div>
      </div>

      <div className="form-actions">
        {onClose && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          {loading ? <span className="spinner" /> : isEdit ? 'Save Lead' : 'Create Lead'}
        </button>
      </div>
    </form>
  );
}
