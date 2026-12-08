'use client';

import { useState, useEffect, useCallback } from 'react';
import LeadForm from './LeadForm';
import UserForm from './UserForm';
import { Bank, ChannelPartner, LeadStatus, LoanType, UserRole } from './lead-types';

interface Stats {
  totalLeads: number;
  totalCPs?: number;
  totalCreated?: number;
  totalSanctioned: number;
  totalDisbursed: number;
}

interface DashboardWorkspaceProps {
  role: UserRole;
  initialStats: Stats;
}

type ActiveTab = 'lead' | 'cp' | 'user' | 'sub_dsa';

export default function DashboardWorkspace({ role, initialStats }: DashboardWorkspaceProps) {
  const [stats, setStats] = useState<Stats>(initialStats);
  const [activeTab, setActiveTab] = useState<ActiveTab>('lead');
  const [loanTypes, setLoanTypes] = useState<LoanType[]>([]);
  const [statuses, setStatuses] = useState<LeadStatus[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [channelPartners, setChannelPartners] = useState<ChannelPartner[]>([]);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/meta').then((r) => r.json()),
      role === 'admin' || role === 'user' || role === 'sub_dsa'
        ? fetch('/api/users/channel-partners?role=channel_partner').then((r) => r.json())
        : Promise.resolve([]),
    ])
      .then(([metaRes, cpRes]) => {
        if (cancelled) return;
        setLoanTypes(metaRes.loanTypes ?? []);
        setStatuses(metaRes.leadStatuses ?? []);
        setBanks(metaRes.banks ?? []);
        setChannelPartners(Array.isArray(cpRes) ? cpRes : []);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [role, refreshKey]);

  const handleSuccess = useCallback(async () => {
    setRefreshKey((k) => k + 1);
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        setStats(await res.json());
      }
    } catch {}
  }, []);

  const cards =
    role === 'channel_partner'
      ? [
          { label: 'Total Leads', value: stats.totalLeads, tone: '' },
          { label: 'Leads Created', value: stats.totalCreated ?? 0, tone: 'amber' },
          { label: 'Sanctioned', value: stats.totalSanctioned, tone: 'green' },
          { label: 'Disbursed', value: stats.totalDisbursed, tone: 'purple' },
        ]
      : [
          { label: 'Total Leads', value: stats.totalLeads, tone: '' },
          {
            label:
              role === 'user'
                ? 'Assigned Partners'
                : role === 'sub_dsa'
                  ? 'Channel Partner'
                  : 'Channel Partners',
            value: stats.totalCPs ?? 0,
            tone: 'purple',
          },
          { label: 'Sanctioned', value: stats.totalSanctioned, tone: 'green' },
          { label: 'Disbursed', value: stats.totalDisbursed, tone: 'amber' },
        ];

  const workspaceTitle =
    activeTab === 'lead'
      ? 'Add Lead'
      : activeTab === 'cp'
        ? 'Add Channel Partner'
        : activeTab === 'sub_dsa'
          ? role === 'channel_partner'
            ? 'Add User'
            : 'Add Sub-DSA'
          : 'Add User';

  const workspaceSub =
    activeTab === 'lead'
      ? 'Create a new loan lead directly from your dashboard.'
      : activeTab === 'cp'
        ? 'Onboard a new channel partner with KYC and bank details.'
        : activeTab === 'sub_dsa'
          ? role === 'channel_partner'
            ? 'Create a user working under your channel partner account.'
            : 'Create a Sub-DSA assigned to one channel partner.'
          : 'Create a user and assign channel partners.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Insights / KPI Row */}
      <div className="kpi-grid" style={{ marginBottom: 0 }}>
        {cards.map((c) => (
          <div key={c.label} className="kpi-card">
            <div>
              <div className="kpi-label">{c.label}</div>
              <div className="kpi-value">{c.value}</div>
            </div>
            <div className={`kpi-icon ${c.tone}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v18h18" />
                <path d="m19 9-5 5-4-4-3 3" />
              </svg>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Create Workspace */}
      <div className="card">
        <div className="workspace-header">
          <div>
            <h2 className="page-title" style={{ fontSize: '0.9375rem' }}>
              {workspaceTitle}
            </h2>
            <p className="page-sub" style={{ fontSize: '0.75rem' }}>
              {workspaceSub}
            </p>
          </div>

          {role !== 'sub_dsa' && (
            <div className="segmented-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'lead'}
                className={`seg-tab${activeTab === 'lead' ? ' active' : ''}`}
                onClick={() => setActiveTab('lead')}
              >
                + Add Lead
              </button>
              {(role === 'admin' || role === 'user') && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'cp'}
                  className={`seg-tab${activeTab === 'cp' ? ' active' : ''}`}
                  onClick={() => setActiveTab('cp')}
                >
                  + Add Channel Partner
                </button>
              )}
              {role === 'admin' && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'user'}
                    className={`seg-tab${activeTab === 'user' ? ' active' : ''}`}
                    onClick={() => setActiveTab('user')}
                  >
                    + Add User
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'sub_dsa'}
                    className={`seg-tab${activeTab === 'sub_dsa' ? ' active' : ''}`}
                    onClick={() => setActiveTab('sub_dsa')}
                  >
                    + Add Sub-DSA
                  </button>
                </>
              )}
              {role === 'channel_partner' && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'sub_dsa'}
                  className={`seg-tab${activeTab === 'sub_dsa' ? ' active' : ''}`}
                  onClick={() => setActiveTab('sub_dsa')}
                >
                  + Add User
                </button>
              )}
            </div>
          )}
        </div>

        <div className="workspace-body">
          {activeTab === 'lead' && (
            <LeadForm
              role={role}
              loanTypes={loanTypes}
              statuses={statuses}
              banks={banks}
              channelPartners={channelPartners}
              onSuccess={handleSuccess}
            />
          )}

          {activeTab === 'cp' && (role === 'admin' || role === 'user') && (
            <UserForm
              actorRole={role}
              fixedRole="channel_partner"
              banks={banks}
              onSuccess={handleSuccess}
            />
          )}

          {activeTab === 'user' && role === 'admin' && (
            <UserForm
              actorRole="admin"
              fixedRole="user"
              banks={banks}
              allChannelPartners={channelPartners}
              onSuccess={handleSuccess}
            />
          )}

          {activeTab === 'sub_dsa' && (role === 'admin' || role === 'channel_partner') && (
            <UserForm
              actorRole={role}
              fixedRole="sub_dsa"
              banks={banks}
              allChannelPartners={channelPartners}
              onSuccess={handleSuccess}
            />
          )}
        </div>
      </div>
    </div>
  );
}
