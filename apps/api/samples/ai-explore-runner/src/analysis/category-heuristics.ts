import type { WebsiteCategory } from '../types';

const KEYWORD_TO_CATEGORY: Array<{ category: WebsiteCategory; keywords: string[] }> = [
  { category: 'TRAVEL', keywords: ['flight', 'hotel', 'train', 'bus', 'cab', 'holiday', 'trip', 'makemytrip'] },
  { category: 'HOTEL_BOOKING', keywords: ['hotel', 'resort', 'check-in', 'check-out', 'room'] },
  { category: 'E_COMMERCE', keywords: ['cart', 'add to cart', 'checkout', 'shop', 'wishlist'] },
  { category: 'FOOD_DELIVERY', keywords: ['restaurant', 'delivery', 'menu', 'cuisine'] },
  { category: 'LEARNING', keywords: ['course', 'lesson', 'enroll', 'curriculum'] },
  { category: 'BANKING', keywords: ['account', 'transfer', 'banking', 'loan'] },
  { category: 'HEALTHCARE', keywords: ['doctor', 'clinic', 'appointment', 'pharmacy'] },
  { category: 'REAL_ESTATE', keywords: ['property', 'bedroom', 'rent', 'listing'] },
  { category: 'TICKET_BOOKING', keywords: ['ticket', 'concert', 'seats'] },
  { category: 'SOCIAL_MEDIA', keywords: ['follow', 'like', 'feed', 'friends'] },
  { category: 'CRM', keywords: ['lead', 'pipeline', 'contact', 'opportunity'] },
  { category: 'DASHBOARD', keywords: ['dashboard', 'analytics', 'admin'] },
  { category: 'SAAS', keywords: ['workspace', 'billing', 'subscription'] },
  { category: 'BLOG', keywords: ['blog', 'article', 'posted'] },
  { category: 'PORTFOLIO', keywords: ['portfolio', 'my work', 'resume'] },
];

export const CATEGORY_GOALS: Record<WebsiteCategory, string[]> = {
  TRAVEL: [
    'Open Hotels or Flights module',
    'Fill destination / cities',
    'Search and open a result',
    'Verify details page',
  ],
  HOTEL_BOOKING: [
    'Search hotels for a city',
    'Apply a filter if available',
    'Open a listing',
    'Verify details',
  ],
  E_COMMERCE: [
    'Search a product',
    'Open product details',
    'Add to cart if safe',
    'Open cart (stop before payment)',
  ],
  FOOD_DELIVERY: [
    'Search restaurant or food',
    'Open a restaurant',
    'Add an item',
    'Open cart',
  ],
  LEARNING: ['Browse courses', 'Open a course details page'],
  DASHBOARD: [
    'Open primary navigation items',
    'Use search/filter if available',
    'Open a details or report view',
  ],
  SAAS: [
    'If a product picker shows Continue / Open / Launch, enter the app under test',
    'Skip Contact Sales / Buy / demo request CTAs',
    'Explore main navigation',
    'Open a primary workspace/module',
    'Open settings if present',
  ],
  CRM: ['Open contacts/leads', 'Open a record', 'Use search if available'],
  BANKING: ['Open accounts/overview', 'Avoid transfers/payments'],
  HEALTHCARE: ['Browse services', 'Open a details page'],
  REAL_ESTATE: ['Search location', 'Open a listing'],
  TICKET_BOOKING: ['Search events', 'Open a result'],
  SOCIAL_MEDIA: ['Browse feed/profile', 'Avoid posting'],
  BLOG: ['Open a post', 'Verify article content'],
  PORTFOLIO: ['Open projects/about/contact'],
  UNKNOWN: [
    'Sign in if a login form is shown and credentials are available',
    'On product pickers prefer Continue / Open / Launch over Contact Sales',
    'Open primary navigation / menu items',
    'Use search if available',
    'Open a details page from a list or card',
    'Fill a safe visible form and continue',
  ],
};

export function inferCategoryFromText(text: string): {
  category: WebsiteCategory;
  confidence: number;
  modules: string[];
} {
  const hay = text.toLowerCase();
  let best: WebsiteCategory = 'UNKNOWN';
  let bestScore = 0;
  const modules = new Set<string>();

  for (const row of KEYWORD_TO_CATEGORY) {
    let score = 0;
    for (const kw of row.keywords) {
      if (hay.includes(kw)) {
        score += 1;
        modules.add(kw);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = row.category;
    }
  }

  return {
    category: best,
    confidence: bestScore === 0 ? 0.25 : Math.min(0.95, 0.35 + bestScore * 0.12),
    modules: [...modules].slice(0, 12),
  };
}
