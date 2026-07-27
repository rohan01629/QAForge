import type { Page } from '@playwright/test';
import { inferCategoryFromText } from './category-heuristics';
import type { SiteProfile } from '../types';
import { LlmClient } from '../ai/llm-client';

export class WebsiteAnalyzer {
  constructor(private readonly llm = new LlmClient()) {}

  async analyze(page: Page): Promise<SiteProfile> {
    const url = page.url();
    const title = await page.title().catch(() => '');
    const navLabels = await page
      .locator('nav a, header a, [role="navigation"] a')
      .allTextContents()
      .catch(() => [] as string[]);
    const bodyText = await page.locator('body').innerText().catch(() => '');
    const sample = `${title}\n${navLabels.join(' ')}\n${bodyText}`.slice(0, 4000);
    const heuristic = inferCategoryFromText(sample);

    let category = heuristic.category;
    let confidence = heuristic.confidence;
    let modules = heuristic.modules;

    if (this.llm.isConfigured()) {
      try {
        const json = await this.llm.completeJson<{
          category?: string;
          modules?: string[];
          confidence?: number;
        }>(
          `Classify this website. JSON only: {"category":"TRAVEL|E_COMMERCE|...|UNKNOWN","modules":[],"confidence":0.8}\nURL:${url}\nTitle:${title}\nNav:${navLabels.slice(0, 30).join('|')}\nText:${sample.slice(0, 2000)}`,
        );
        if (json?.category) {
          category = json.category as SiteProfile['category'];
          confidence = Number(json.confidence ?? confidence);
          modules = Array.isArray(json.modules) ? json.modules : modules;
        }
      } catch {
        /* heuristic fallback */
      }
    }

    return { category, modules, confidence, title, url };
  }
}
