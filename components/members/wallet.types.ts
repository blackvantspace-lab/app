export type WalletBalance = {
  wallet_type: string;
  balance_credits: number;
  currency: string;
};

export type TopupOrder = {
  id: string;
  usd_amount: number | null;
  amount_money: number | null;
  credits_amount: number | null;
  currency: string;
  credits: number | null;
  status: string;
  provider: string | null;
  created_at: string;
};

export type WithdrawalRecord = {
  id: string;
  amount_credits: number;
  status: string;
  payout_method: string;
  payout_address: string;
  created_at: string;
};

export type PlatformSettings = {
  min_topup_usd: number;
};
