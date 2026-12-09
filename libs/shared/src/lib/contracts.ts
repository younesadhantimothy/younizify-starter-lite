import type { BillingInterval, PlanId } from './plans';
import type { Role } from './roles';

/** Shapes shared by the API responses and the Angular client. */

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  /** True once the user has turned on two-factor authentication. */
  twoFactorEnabled: boolean;
  /** False for accounts that only sign in with Google or GitHub. */
  hasPassword: boolean;
  memberships: MembershipSummary[];
  /** Set while a super-admin is signed in as this user. */
  impersonator: { id: string; name: string; email: string } | null;
}

export interface MembershipSummary {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  /** Uploaded organization logo, if any. */
  organizationLogoUrl: string | null;
  role: Role;
  /** The plan in effect for this organization, for hiding gated features in the UI. */
  planId: PlanId;
}

export interface AuthResponse {
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
  user: AuthUser;
}

export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  /** Logo URL when the organization uploaded one (custom-branding). */
  logoUrl: string | null;
  createdAt: string;
}

export interface MemberDto {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: Role;
  joinedAt: string;
}

export interface InvitationDto {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  createdAt: string;
}

export type OAuthProviderId = 'google' | 'github';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'incomplete';

export interface BillingProviderInfo {
  id: string;
  /** Shown on the button, e.g. "Card (Stripe)". */
  label: string;
  currency: 'usd' | 'php';
  /** Renews automatically (Stripe) or pays one period at a time (PayMongo e-wallets). */
  recurring: boolean;
  /** Payment methods shown under the button, e.g. ["GCash", "Maya", "Card"]. */
  methods: string[];
}

export interface BillingOverview {
  /** The plan in effect right now (falls back to free when nothing is active). */
  planId: PlanId;
  subscription: {
    planId: PlanId;
    status: SubscriptionStatus;
    provider: string;
    interval: BillingInterval | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    trialEndsAt: string | null;
    /** True when the provider has a self-service portal (Stripe). */
    hasPortal: boolean;
  } | null;
  canStartTrial: boolean;
  memberCount: number;
  providers: BillingProviderInfo[];
}

export interface AdminOrgSummary {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  memberCount: number;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus | null;
  provider: string | null;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string;
  isSuperAdmin: boolean;
  emailVerified: boolean;
  createdAt: string;
  organizationCount: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Returned by /auth/login instead of tokens when the account has 2FA on. */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
}

export interface TwoFactorSetup {
  /** otpauth:// URI for authenticator apps. */
  otpauthUrl: string;
  /** The same URI as a PNG data URL, for showing a QR code. */
  qrCodeDataUrl: string;
  /** Base32 secret, for typing in by hand. */
  secret: string;
}

export interface RecoveryCodes {
  codes: string[];
}

export type ApiKeyRole = Exclude<Role, 'OWNER'>;

export interface ApiKeyDto {
  id: string;
  name: string;
  /** First characters of the key, e.g. "yz_ab12cd34", for telling keys apart. */
  prefix: string;
  role: ApiKeyRole;
  createdBy: string | null;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface CreatedApiKey extends ApiKeyDto {
  /** The full key. Shown once and never stored. */
  key: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actorType: 'user' | 'api_key' | 'system';
  actorLabel: string | null;
  impersonated: boolean;
  targetType: string | null;
  targetLabel: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface UploadTicket {
  fileId: string;
  /** PUT the file body here with the given headers. */
  uploadUrl: string;
  headers: Record<string, string>;
}

export interface OrgOverview {
  memberCount: number;
  pendingInvitations: number;
  memberLimit: number | null;
  activeApiKeys: number;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus | null;
  currentPeriodEnd: string | null;
  /** Latest audit entries; null when the plan or role can't see the audit log. */
  recentActivity: AuditLogEntry[] | null;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  /** Pass as `cursor` to get the next page; null on the last page. */
  nextCursor: string | null;
}
