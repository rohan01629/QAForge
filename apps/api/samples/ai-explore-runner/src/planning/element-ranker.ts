import type { CandidateAction } from '../types';

/** Prefer role/name/testid over css/text */
export class ElementRanker {
  rank(candidates: CandidateAction[]): CandidateAction[] {
    const weight = (c: CandidateAction) => {
      switch (c.locatorHint.strategy) {
        case 'testid':
          return 40;
        case 'role':
          return 35;
        case 'label':
          return 30;
        case 'text':
          return 15;
        case 'css':
          return 10;
        default:
          return 5;
      }
    };
    return [...candidates].sort((a, b) => weight(b) - weight(a));
  }
}
