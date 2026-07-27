export const WEBSITE_CATEGORIES = [
  'E_COMMERCE',
  'TRAVEL',
  'HEALTHCARE',
  'BANKING',
  'LEARNING',
  'PORTFOLIO',
  'BLOG',
  'CRM',
  'DASHBOARD',
  'SAAS',
  'REAL_ESTATE',
  'FOOD_DELIVERY',
  'HOTEL_BOOKING',
  'TICKET_BOOKING',
  'SOCIAL_MEDIA',
  'UNKNOWN',
] as const;

export type WebsiteCategory = (typeof WEBSITE_CATEGORIES)[number];

export type ExploreModeConfig = {
  maxSteps: number;
  maxDepth: number;
  seedGoals?: string[];
  allowCheckout: boolean;
  strategy?: 'happy_path' | 'negative' | 'mixed';
};

export type LocatorHint = {
  strategy: 'role' | 'label' | 'testid' | 'text' | 'css' | 'xpath';
  role?: string;
  name?: string;
  testId?: string;
  text?: string;
  css?: string;
  xpath?: string;
};

export type ActionKind =
  | 'click'
  | 'fill'
  | 'select'
  | 'navigate'
  | 'assert'
  | 'wait'
  | 'scroll'
  | 'press';

export type CandidateAction = {
  id: string;
  kind: ActionKind;
  rationale: string;
  locatorHint: LocatorHint;
  value?: string;
  risk: 'low' | 'medium' | 'high';
  module?: string;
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

export type NavEdge = {
  from: string;
  to: string;
  via: string;
};

export type BugSeverity = 'S1' | 'S2' | 'S3' | 'S4';

export type BugReport = {
  id: string;
  title: string;
  severity: BugSeverity;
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
  pageGraph: NavEdge[];
  bugs: BugReport[];
  coverage: {
    modulesTouched: string[];
    actionsPerformed: number;
    formsFilled: number;
    screenshots: number;
  };
  performance?: {
    pageLoadMs?: number;
    fcpMs?: number;
  };
  startedAt: string;
  completedAt: string;
};

export const DEFAULT_EXPLORE_CONFIG: ExploreModeConfig = {
  maxSteps: 25,
  maxDepth: 5,
  allowCheckout: false,
  strategy: 'happy_path',
};
