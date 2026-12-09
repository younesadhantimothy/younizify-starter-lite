/**
 * Plans and what they unlock. Edit this file to change your pricing; the
 * API (feature gates, limits, checkout amounts) and the admin's pricing
 * table both read it.
 *
 * Stripe needs a Price per plan and interval: put their ids in the
 * STRIPE_PRICE_* environment variables. PayMongo charges the `php` amounts
 * below directly, so it needs no setup in its dashboard.
 */

export const FEATURES = ['custom-branding', 'api-access', 'priority-support', 'audit-log'] as const;
export type Feature = (typeof FEATURES)[number];

export type BillingInterval = 'month' | 'year';
export const BILLING_INTERVALS: readonly BillingInterval[] = ['month', 'year'];

export const PLAN_IDS = ['free', 'starter', 'pro'] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type PaidPlanId = Exclude<PlanId, 'free'>;

export interface PlanPrice {
  /** US cents, charged through Stripe. */
  usd: number;
  /** Centavos, charged through PayMongo. */
  php: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  features: readonly Feature[];
  limits: {
    /** Members per organization, including pending invitations. `null` means unlimited. */
    members: number | null;
  };
  /** Free plan has no prices. */
  prices: Record<BillingInterval, PlanPrice> | null;
  /** Days of free trial a new organization can start once, without a card. 0 to disable. */
  trialDays: number;
  highlighted?: boolean;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'For trying things out',
    features: [],
    limits: { members: 3 },
    prices: null,
    trialDays: 0,
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    description: 'For small teams getting started',
    features: ['custom-branding'],
    limits: { members: 10 },
    prices: { month: { usd: 1900, php: 99900 }, year: { usd: 19000, php: 999000 } },
    trialDays: 14,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    description: 'For growing businesses',
    features: ['custom-branding', 'api-access', 'priority-support', 'audit-log'],
    limits: { members: null },
    prices: { month: { usd: 4900, php: 279900 }, year: { usd: 49000, php: 2799000 } },
    trialDays: 14,
    highlighted: true,
  },
};

export const DEFAULT_PLAN: PlanId = 'free';

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && (PLAN_IDS as readonly string[]).includes(value);
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return isPlanId(value) && value !== 'free';
}

export function planHasFeature(planId: PlanId, feature: Feature): boolean {
  return PLANS[planId].features.includes(feature);
}

/** Formats an amount in minor units, e.g. formatMoney(1900, 'usd') → "$19". */
export function formatMoney(minor: number, currency: 'usd' | 'php'): string {
  const value = minor / 100;
  return new Intl.NumberFormat(currency === 'usd' ? 'en-US' : 'en-PH', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}
