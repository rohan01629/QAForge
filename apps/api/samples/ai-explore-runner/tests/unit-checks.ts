/**
 * Unit-style checks for explore runner helpers (no browser).
 * Run via: npx tsx --test (or include in playwright project with grep).
 */
import { inferCategoryFromText } from '../src/analysis/category-heuristics';
import { StateManager } from '../src/navigation/state-manager';
import { ElementRanker } from '../src/planning/element-ranker';
import {
  classifyCtaIntent,
  scoreCtaIntent,
} from '../src/planning/cta-intent';
import { DESTRUCTIVE_PATTERNS, type CandidateAction } from '../src/types';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const travel = inferCategoryFromText('hotels flights trains buses trip holiday');
assert(travel.category === 'TRAVEL' || travel.category === 'HOTEL_BOOKING', 'travel category');

const state = new StateManager();
state.recordVisit('https://example.com/a');
state.recordVisit('https://example.com/a');
assert(state.shouldSkipRevisit('https://example.com/a', 2), 'revisit cap');

const ranker = new ElementRanker();
const ranked = ranker.rank([
  {
    id: '1',
    kind: 'click',
    rationale: 'css',
    locatorHint: { strategy: 'css', css: '.x' },
    risk: 'low',
  },
  {
    id: '2',
    kind: 'click',
    rationale: 'role',
    locatorHint: { strategy: 'role', role: 'button', name: 'Hotels' },
    risk: 'low',
  },
] as CandidateAction[]);
assert(ranked[0].id === '2', 'role beats css');

assert(DESTRUCTIVE_PATTERNS.test('Pay now'), 'destructive pay');
assert(!DESTRUCTIVE_PATTERNS.test('Search hotels'), 'safe search');

assert(classifyCtaIntent('Continue') === 'enter_app', 'continue is enter_app');
assert(classifyCtaIntent('Open app') === 'enter_app', 'open app is enter_app');
assert(classifyCtaIntent('Contact Sales') === 'marketing_exit', 'contact sales exit');
assert(classifyCtaIntent('Book a demo') === 'marketing_exit', 'demo is exit');

const continueScore = scoreCtaIntent({
  rationale: 'Click "Continue"',
  context: 'FracPro Live+ Data Acquisition Continue',
  kind: 'click',
  goals: ['FracPro Live+', 'explore digital solutions'],
  pageUrl: 'https://app.example.com/solutions',
});
const salesScore = scoreCtaIntent({
  rationale: 'Click "Contact Sales"',
  context: 'FracPro Core+ Contact Sales',
  kind: 'click',
  goals: ['FracPro Live+', 'explore digital solutions'],
  pageUrl: 'https://app.example.com/solutions',
});
assert(continueScore > salesScore, 'Continue outranks Contact Sales');
assert(salesScore < 0, 'Contact Sales is negative');

const rowScore = scoreCtaIntent({
  rationale: 'Select list row "27thmay MQTT_QA"',
  context: '27thmay MQTT_QA',
  kind: 'click',
  goals: ['Open primary navigation'],
  pageUrl: 'https://liveplus-qa.linqx.io/well-pad/homepage',
});
const chromeScore = scoreCtaIntent({
  rationale: 'Click "page-header-user-dropdown"',
  kind: 'click',
  goals: ['Open primary navigation'],
  pageUrl: 'https://liveplus-qa.linqx.io/well-pad/homepage',
});
assert(rowScore > chromeScore, 'row selection beats user dropdown');

console.log('explore-runner unit checks OK');
