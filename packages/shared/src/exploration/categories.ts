import type { WebsiteCategory } from './types';

export type JourneyTemplate = {
  id: string;
  label: string;
  goals: string[];
  preferredModuleKeywords: string[];
};

export const CATEGORY_JOURNEYS: Record<WebsiteCategory, JourneyTemplate[]> = {
  TRAVEL: [
    {
      id: 'travel-hotels',
      label: 'Hotels booking happy path',
      goals: [
        'Open Hotels',
        'Enter a destination city',
        'Pick future check-in and check-out dates',
        'Search and open a hotel result',
        'Verify details page',
      ],
      preferredModuleKeywords: ['hotel', 'stay', 'accommodation'],
    },
    {
      id: 'travel-flights',
      label: 'Flights search happy path',
      goals: [
        'Open Flights',
        'Enter from/to cities',
        'Pick a future date',
        'Search results',
      ],
      preferredModuleKeywords: ['flight', 'air', 'airfare'],
    },
  ],
  HOTEL_BOOKING: [
    {
      id: 'hotel-search',
      label: 'Hotel search and details',
      goals: [
        'Search hotels for a city',
        'Apply a filter if available',
        'Open a listing',
        'Verify details',
      ],
      preferredModuleKeywords: ['hotel', 'room', 'book'],
    },
  ],
  E_COMMERCE: [
    {
      id: 'ecom-product',
      label: 'Search product to cart',
      goals: [
        'Search a product',
        'Open product details',
        'Add to cart if safe',
        'Open cart',
      ],
      preferredModuleKeywords: ['shop', 'cart', 'product', 'buy'],
    },
  ],
  FOOD_DELIVERY: [
    {
      id: 'food-order',
      label: 'Restaurant to cart',
      goals: [
        'Search restaurant or food',
        'Open a restaurant',
        'Add an item',
        'Open cart',
      ],
      preferredModuleKeywords: ['restaurant', 'food', 'menu', 'cart'],
    },
  ],
  LEARNING: [
    {
      id: 'learn-course',
      label: 'Browse and open a course',
      goals: ['Browse courses', 'Search a topic', 'Open a course details page'],
      preferredModuleKeywords: ['course', 'learn', 'enroll'],
    },
  ],
  DASHBOARD: [
    {
      id: 'dashboard-nav',
      label: 'Navigate dashboard modules',
      goals: [
        'Open primary navigation items',
        'Open create/new if available',
        'Use search/filter if available',
      ],
      preferredModuleKeywords: ['dashboard', 'create', 'new', 'search'],
    },
  ],
  SAAS: [
    {
      id: 'saas-core',
      label: 'SaaS core navigation',
      goals: ['Explore main nav', 'Open settings or profile if present'],
      preferredModuleKeywords: ['app', 'workspace', 'settings'],
    },
  ],
  CRM: [
    {
      id: 'crm-records',
      label: 'CRM list and detail',
      goals: ['Open contacts/leads', 'Search', 'Open a record'],
      preferredModuleKeywords: ['contact', 'lead', 'deal', 'customer'],
    },
  ],
  BANKING: [
    {
      id: 'banking-overview',
      label: 'Banking overview (non-destructive)',
      goals: ['Open accounts/overview', 'Avoid transfers/payments'],
      preferredModuleKeywords: ['account', 'overview', 'balance'],
    },
  ],
  HEALTHCARE: [
    {
      id: 'health-browse',
      label: 'Healthcare browse',
      goals: ['Browse services/doctors', 'Open a details page'],
      preferredModuleKeywords: ['doctor', 'appointment', 'service'],
    },
  ],
  REAL_ESTATE: [
    {
      id: 'realty-search',
      label: 'Property search',
      goals: ['Search location', 'Open a listing'],
      preferredModuleKeywords: ['property', 'buy', 'rent', 'listing'],
    },
  ],
  TICKET_BOOKING: [
    {
      id: 'tickets-search',
      label: 'Ticket search',
      goals: ['Search events/tickets', 'Open a result'],
      preferredModuleKeywords: ['ticket', 'event', 'book'],
    },
  ],
  SOCIAL_MEDIA: [
    {
      id: 'social-browse',
      label: 'Social browse (read-only)',
      goals: ['Browse feed/profile', 'Avoid posting'],
      preferredModuleKeywords: ['feed', 'profile', 'explore'],
    },
  ],
  BLOG: [
    {
      id: 'blog-read',
      label: 'Read an article',
      goals: ['Open a post', 'Verify article content'],
      preferredModuleKeywords: ['blog', 'article', 'post'],
    },
  ],
  PORTFOLIO: [
    {
      id: 'portfolio-browse',
      label: 'Browse portfolio',
      goals: ['Open projects/about/contact'],
      preferredModuleKeywords: ['project', 'about', 'contact', 'work'],
    },
  ],
  UNKNOWN: [
    {
      id: 'generic-explore',
      label: 'Generic exploratory happy path',
      goals: [
        'Identify primary CTAs',
        'Fill a visible form if present',
        'Navigate key menu items',
      ],
      preferredModuleKeywords: ['home', 'menu', 'search', 'login'],
    },
  ],
};

const KEYWORD_TO_CATEGORY: Array<{ category: WebsiteCategory; keywords: string[] }> = [
  { category: 'TRAVEL', keywords: ['flight', 'hotel', 'train', 'bus', 'cab', 'holiday', 'trip', 'makemytrip', 'booking.com'] },
  { category: 'HOTEL_BOOKING', keywords: ['hotel', 'resort', 'check-in', 'check-out', 'room'] },
  { category: 'E_COMMERCE', keywords: ['cart', 'add to cart', 'checkout', 'shop', 'sku', 'wishlist'] },
  { category: 'FOOD_DELIVERY', keywords: ['restaurant', 'delivery', 'menu', 'cuisine', 'swiggy', 'zomato'] },
  { category: 'LEARNING', keywords: ['course', 'lesson', 'enroll', 'curriculum', 'udemy'] },
  { category: 'BANKING', keywords: ['account', 'transfer', 'iban', 'banking', 'loan'] },
  { category: 'HEALTHCARE', keywords: ['doctor', 'patient', 'clinic', 'appointment', 'pharmacy'] },
  { category: 'REAL_ESTATE', keywords: ['property', 'sqft', 'bedroom', 'realtor', 'rent'] },
  { category: 'TICKET_BOOKING', keywords: ['ticket', 'concert', 'stadium', 'seats'] },
  { category: 'SOCIAL_MEDIA', keywords: ['follow', 'like', 'tweet', 'feed', 'friends'] },
  { category: 'CRM', keywords: ['lead', 'pipeline', 'contact', 'opportunity'] },
  { category: 'DASHBOARD', keywords: ['dashboard', 'analytics', 'kpi', 'admin'] },
  { category: 'SAAS', keywords: ['workspace', 'billing', 'subscription', 'tenant'] },
  { category: 'BLOG', keywords: ['blog', 'article', 'posted on', 'comments'] },
  { category: 'PORTFOLIO', keywords: ['portfolio', 'my work', 'resume', 'hire me'] },
];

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

  const confidence = bestScore === 0 ? 0.2 : Math.min(0.95, 0.35 + bestScore * 0.12);
  const journeys = CATEGORY_JOURNEYS[best] ?? CATEGORY_JOURNEYS.UNKNOWN;
  for (const j of journeys) {
    for (const kw of j.preferredModuleKeywords) modules.add(kw);
  }

  return {
    category: best,
    confidence,
    modules: [...modules].slice(0, 12),
  };
}

export function primaryJourney(category: WebsiteCategory): JourneyTemplate {
  const list = CATEGORY_JOURNEYS[category] ?? CATEGORY_JOURNEYS.UNKNOWN;
  return list[0];
}
