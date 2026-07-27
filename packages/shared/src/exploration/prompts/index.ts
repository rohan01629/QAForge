export function buildClassifySitePrompt(input: {
  url: string;
  title: string;
  textSample: string;
  navLabels: string[];
}): string {
  return `You are a QA website classifier. Respond with JSON only:
{"category":"<ONE_OF_ENUM>","modules":["..."],"confidence":0.0,"primaryGoal":"..."}

ENUM categories:
E_COMMERCE,TRAVEL,HEALTHCARE,BANKING,LEARNING,PORTFOLIO,BLOG,CRM,DASHBOARD,SAAS,REAL_ESTATE,FOOD_DELIVERY,HOTEL_BOOKING,TICKET_BOOKING,SOCIAL_MEDIA,UNKNOWN

URL: ${input.url}
Title: ${input.title}
Nav: ${input.navLabels.join(' | ')}
Text sample:
${input.textSample.slice(0, 2500)}`;
}

export function buildDecideNextPrompt(input: {
  goals: string[];
  category: string;
  url: string;
  visitedCount: number;
  maxSteps: number;
  step: number;
  allowCheckout: boolean;
  candidates: Array<{ id: string; kind: string; rationale: string; risk: string }>;
}): string {
  return `You are an exploratory QA agent deciding the next safe UI action.
Return JSON only:
{"actionId":"<id or null>","stop":false,"stopReason":"","rationale":""}

Rules:
- Prefer low-risk actions that advance goals.
- Never choose Pay / Confirm Order / Delete / Transfer money.
- allowCheckout=${input.allowCheckout} — if false, stop before payment.
- Avoid repeating the same page forever.
- If no useful candidate remains, stop=true.

Goals: ${JSON.stringify(input.goals)}
Category: ${input.category}
Current URL: ${input.url}
Step: ${input.step}/${input.maxSteps}
Visited pages: ${input.visitedCount}
Candidates:
${JSON.stringify(input.candidates.slice(0, 25), null, 2)}`;
}

export function buildSummarizeBugsPrompt(input: {
  bugs: unknown[];
  timelineSummary: string;
}): string {
  return `Improve bug titles/severity if needed. Return JSON array of bugs with fields title,severity,suggestedFix.
Bugs: ${JSON.stringify(input.bugs).slice(0, 6000)}
Timeline: ${input.timelineSummary.slice(0, 2000)}`;
}
