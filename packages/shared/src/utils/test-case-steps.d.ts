import type { TestCaseStep } from '../schemas/kaneai.schema';
export declare function formatExpectedResult(steps: TestCaseStep[]): string;
export declare function parseStoredSteps(steps: unknown): TestCaseStep[];
export declare function parseLegacyTestCaseSteps(steps: unknown, expectedResult: string): TestCaseStep[];
