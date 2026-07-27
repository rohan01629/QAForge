export type WebsiteCategory =
  | 'E_COMMERCE'
  | 'TRAVEL'
  | 'HEALTHCARE'
  | 'BANKING'
  | 'LEARNING'
  | 'PORTFOLIO'
  | 'BLOG'
  | 'CRM'
  | 'DASHBOARD'
  | 'SAAS'
  | 'REAL_ESTATE'
  | 'FOOD_DELIVERY'
  | 'HOTEL_BOOKING'
  | 'TICKET_BOOKING'
  | 'SOCIAL_MEDIA'
  | 'UNKNOWN';

export type LocatorHint = {
  strategy: 'role' | 'label' | 'testid' | 'text' | 'css';
  role?: string;
  name?: string;
  testId?: string;
  text?: string;
  css?: string;
};

export type CandidateAction = {
  id: string;
  kind: 'click' | 'fill' | 'select' | 'wait' | 'scroll' | 'press';
  rationale: string;
  locatorHint: LocatorHint;
  value?: string;
  risk: 'low' | 'medium' | 'high';
  module?: string;
  /** Nearby card/heading text for goal matching (product pickers, etc.) */
  context?: string;
};

export type SiteProfile = {
  category: WebsiteCategory;
  modules: string[];
  confidence: number;
  title?: string;
  url: string;
};

export type PerformedAction = {
  step: number;
  action: CandidateAction;
  urlBefore: string;
  urlAfter: string;
  success: boolean;
  error?: string;
  screenshotPath?: string;
  durationMs: number;
  timestamp: string;
};

export type BugReport = {
  id: string;
  title: string;
  severity: 'S1' | 'S2' | 'S3' | 'S4';
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  module: string;
  environment: string;
  preconditions: string[];
  steps: string[];
  expected: string;
  actual: string;
  screenshotPaths: string[];
  consoleLogs: string[];
  networkLogs: string[];
  suggestedFix?: string;
  timestamp: string;
};

export type ExploreReport = {
  version: 1;
  mode: 'explore';
  baseUrl: string;
  siteProfile: SiteProfile;
  goals: string[];
  stopReason: string;
  timeline: PerformedAction[];
  visitedPages: string[];
  pageGraph: Array<{ from: string; to: string; via: string }>;
  bugs: BugReport[];
  coverage: {
    modulesTouched: string[];
    actionsPerformed: number;
    formsFilled: number;
    screenshots: number;
  };
  performance?: { pageLoadMs?: number };
  startedAt: string;
  completedAt: string;
  strategy?: string;
};

export const DESTRUCTIVE_PATTERNS =
  /\b(pay|payment|confirm order|place order|delete|remove account|transfer|withdraw|buy now)\b/i;

