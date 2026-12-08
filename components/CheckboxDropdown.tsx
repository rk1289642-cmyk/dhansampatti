'use client';

import { useState, useRef, useEffect } from 'react';
import { ChannelPartner } from './lead-types';

interface CheckboxDropdownProps {
  options: ChannelPartner[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
}

export default function CheckboxDropdown({
  options,
  selectedIds,
  onChange,
  placeholder = 'Select channel partners',
}: CheckboxDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = options.filter((o) =>
    o.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  function toggleId(id: string) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  const label =
    selectedIds.length === 0
      ? placeholder
      : selectedIds.length <= 2
        ? options
            .filter((o) => selectedIds.includes(o.id))
            .map((o) => o.name)
            .join(', ')
        : `${selectedIds.length} channel partners selected`;

  return (
    <div className="multi-select" ref={wrapRef}>
      <button
        type="button"
        className="multi-select-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: selectedIds.length ? 'var(--text-primary)' : 'var(--text-muted)' }}>
          {label}
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="multi-select-panel">
          <input
            type="text"
            className="multi-select-search"
            placeholder="Search partner..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
            <button
              type="button"
              style={{ border: 'none', background: 'none', color: 'var(--accent)', fontWeight: 600 }}
              onClick={() => onChange(options.map((o) => o.id))}
            >
              Select all
            </button>
            <button
              type="button"
              style={{ border: 'none', background: 'none', color: 'var(--text-muted)' }}
              onClick={() => onChange([])}
            >
              Clear
            </button>
          </div>
          <div className="multi-select-list">
            {filtered.length === 0 ? (
              <div style={{ padding: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                No channel partners found.
              </div>
            ) : (
              filtered.map((opt) => (
                <label key={opt.id} className="multi-select-option">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(opt.id)}
                    onChange={() => toggleId(opt.id)}
                  />
                  <span>{opt.name}</span>
                </label>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
