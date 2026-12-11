import type { BillingAccountCode } from '../../lib/types'

/**
 * Client-supplied account names. The backend keeps returning "Account 1" /
 * "Account 2" as `displayName`, and all API calls still use the account CODES,
 * but the operator-facing UI shows these names. Change them here only.
 */
export const ACCOUNT_NAMES: Record<BillingAccountCode, string> = {
  ACCOUNT_1: 'SP. Arul Baalaji Silks',
  ACCOUNT_2: 'Sri Laxmi Traders',
}

/** Client display name for a billing account code. */
export function accountName(code: BillingAccountCode): string {
  return ACCOUNT_NAMES[code]
}
