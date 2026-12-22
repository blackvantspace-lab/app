export const REFERRAL_CODE_LENGTH = 8;
export const REFERRAL_COOKIE_NAME = "bv_ref";

/** Normalize and validate an 8-char uppercase alphanumeric referral code. */
export function normalizeReferralCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const code = input.trim().toUpperCase();
  return /^[A-Z0-9]{8}$/.test(code) ? code : null;
}

export function affiliateLink(code: string, base = "https://www.blackvant.space"): string {
  return `${base.replace(/\/$/, "")}/register?ref=${encodeURIComponent(code)}`;
}
