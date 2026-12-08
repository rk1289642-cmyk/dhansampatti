export const FIELD_LIMITS = {
  fullName: 100,
  email: 150,
  passwordMin: 6,
  passwordMax: 100,
  phone: 10,
  panCard: 10,
  aadharNo: 12,
  ifscCode: 11,
  pinCode: 6,
  accountNo: 30,
  address: 300,
  officeAddress: 300,
  location: 120,
  company: 120,
  loanNumber: 50,
  remark: 500,
  comment: 1000,
  bankName: 200,
  amountMax: 1e12,
} as const;

/** Validate string lengths on API payloads; returns a readable error or null. */
export function validateMaxLengths(
  checks: Array<{ label: string; value: unknown; max: number }>
): string | null {
  for (const { label, value, max } of checks) {
    if (value === null || value === undefined) continue;
    const str = String(value).trim();
    if (str.length > max) {
      return `${label} must be at most ${max} characters.`;
    }
  }
  return null;
}
