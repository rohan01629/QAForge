import { z } from 'zod';
import { AiRequestType, GenerationCountMode, Priority, TestCaseCoverageDepth, TestCaseType } from '../enums';
export declare const testCaseStepSchema: z.ZodObject<{
    action: z.ZodString;
    expected: z.ZodString;
}, "strip", z.ZodTypeAny, {
    action: string;
    expected: string;
}, {
    action: string;
    expected: string;
}>;
export type TestCaseStep = z.infer<typeof testCaseStepSchema>;
export declare const generateTestCasesInputSchema: z.ZodEffects<z.ZodObject<{
    userStory: z.ZodString;
    acceptanceCriteria: z.ZodArray<z.ZodString, "many">;
    businessRequirements: z.ZodOptional<z.ZodString>;
    model: z.ZodOptional<z.ZodString>;
    coverageDepth: z.ZodDefault<z.ZodOptional<z.ZodNativeEnum<typeof TestCaseCoverageDepth>>>;
    countMode: z.ZodDefault<z.ZodOptional<z.ZodNativeEnum<typeof GenerationCountMode>>>;
    targetCount: z.ZodOptional<z.ZodNumber>;
    includeTypes: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodNativeEnum<typeof TestCaseType>, "many">>>;
}, "strip", z.ZodTypeAny, {
    userStory: string;
    acceptanceCriteria: string[];
    coverageDepth: TestCaseCoverageDepth;
    countMode: GenerationCountMode;
    includeTypes: TestCaseType[];
    businessRequirements?: string | undefined;
    model?: string | undefined;
    targetCount?: number | undefined;
}, {
    userStory: string;
    acceptanceCriteria: string[];
    businessRequirements?: string | undefined;
    model?: string | undefined;
    coverageDepth?: TestCaseCoverageDepth | undefined;
    countMode?: GenerationCountMode | undefined;
    targetCount?: number | undefined;
    includeTypes?: TestCaseType[] | undefined;
}>, {
    userStory: string;
    acceptanceCriteria: string[];
    coverageDepth: TestCaseCoverageDepth;
    countMode: GenerationCountMode;
    includeTypes: TestCaseType[];
    businessRequirements?: string | undefined;
    model?: string | undefined;
    targetCount?: number | undefined;
}, {
    userStory: string;
    acceptanceCriteria: string[];
    businessRequirements?: string | undefined;
    model?: string | undefined;
    coverageDepth?: TestCaseCoverageDepth | undefined;
    countMode?: GenerationCountMode | undefined;
    targetCount?: number | undefined;
    includeTypes?: TestCaseType[] | undefined;
}>;
export type GenerateTestCasesInput = z.infer<typeof generateTestCasesInputSchema>;
export declare const generatedTestCaseSchema: z.ZodEffects<z.ZodEffects<z.ZodObject<{
    externalId: z.ZodString;
    title: z.ZodString;
    type: z.ZodNativeEnum<typeof TestCaseType>;
    precondition: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    steps: z.ZodArray<z.ZodObject<{
        action: z.ZodString;
        expected: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        action: string;
        expected: string;
    }, {
        action: string;
        expected: string;
    }>, "many">;
    priority: z.ZodNativeEnum<typeof Priority>;
    tags: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
}, "strip", z.ZodTypeAny, {
    type: TestCaseType;
    externalId: string;
    title: string;
    steps: {
        action: string;
        expected: string;
    }[];
    priority: Priority;
    tags: string[];
    precondition?: string | null | undefined;
}, {
    type: TestCaseType;
    externalId: string;
    title: string;
    steps: {
        action: string;
        expected: string;
    }[];
    priority: Priority;
    precondition?: string | null | undefined;
    tags?: string[] | undefined;
}>, {
    type: TestCaseType;
    externalId: string;
    title: string;
    steps: {
        action: string;
        expected: string;
    }[];
    priority: Priority;
    tags: string[];
    precondition?: string | null | undefined;
}, unknown>, {
    type: TestCaseType;
    externalId: string;
    title: string;
    steps: {
        action: string;
        expected: string;
    }[];
    priority: Priority;
    tags: string[];
    precondition?: string | null | undefined;
}, unknown>;
export declare const testCasesAiOutputSchema: z.ZodObject<{
    testCases: z.ZodArray<z.ZodEffects<z.ZodEffects<z.ZodObject<{
        externalId: z.ZodString;
        title: z.ZodString;
        type: z.ZodNativeEnum<typeof TestCaseType>;
        precondition: z.ZodNullable<z.ZodOptional<z.ZodString>>;
        steps: z.ZodArray<z.ZodObject<{
            action: z.ZodString;
            expected: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            action: string;
            expected: string;
        }, {
            action: string;
            expected: string;
        }>, "many">;
        priority: z.ZodNativeEnum<typeof Priority>;
        tags: z.ZodDefault<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    }, "strip", z.ZodTypeAny, {
        type: TestCaseType;
        externalId: string;
        title: string;
        steps: {
            action: string;
            expected: string;
        }[];
        priority: Priority;
        tags: string[];
        precondition?: string | null | undefined;
    }, {
        type: TestCaseType;
        externalId: string;
        title: string;
        steps: {
            action: string;
            expected: string;
        }[];
        priority: Priority;
        precondition?: string | null | undefined;
        tags?: string[] | undefined;
    }>, {
        type: TestCaseType;
        externalId: string;
        title: string;
        steps: {
            action: string;
            expected: string;
        }[];
        priority: Priority;
        tags: string[];
        precondition?: string | null | undefined;
    }, unknown>, {
        type: TestCaseType;
        externalId: string;
        title: string;
        steps: {
            action: string;
            expected: string;
        }[];
        priority: Priority;
        tags: string[];
        precondition?: string | null | undefined;
    }, unknown>, "many">;
}, "strip", z.ZodTypeAny, {
    testCases: {
        type: TestCaseType;
        externalId: string;
        title: string;
        steps: {
            action: string;
            expected: string;
        }[];
        priority: Priority;
        tags: string[];
        precondition?: string | null | undefined;
    }[];
}, {
    testCases: unknown[];
}>;
export type GeneratedTestCase = z.infer<typeof generatedTestCaseSchema>;
export type TestCasesAiOutput = z.infer<typeof testCasesAiOutputSchema>;
export declare const playwrightOptionsSchema: z.ZodObject<{
    usePageObjectModel: z.ZodDefault<z.ZodBoolean>;
    includeTestData: z.ZodDefault<z.ZodBoolean>;
    browser: z.ZodDefault<z.ZodEnum<["chromium", "firefox", "webkit"]>>;
}, "strip", z.ZodTypeAny, {
    usePageObjectModel: boolean;
    includeTestData: boolean;
    browser: "chromium" | "firefox" | "webkit";
}, {
    usePageObjectModel?: boolean | undefined;
    includeTestData?: boolean | undefined;
    browser?: "chromium" | "firefox" | "webkit" | undefined;
}>;
export declare const generatePlaywrightInputSchema: z.ZodObject<{
    testCaseIds: z.ZodArray<z.ZodString, "many">;
    baseUrl: z.ZodString;
    name: z.ZodOptional<z.ZodString>;
    model: z.ZodOptional<z.ZodString>;
    options: z.ZodDefault<z.ZodOptional<z.ZodObject<{
        usePageObjectModel: z.ZodDefault<z.ZodBoolean>;
        includeTestData: z.ZodDefault<z.ZodBoolean>;
        browser: z.ZodDefault<z.ZodEnum<["chromium", "firefox", "webkit"]>>;
    }, "strip", z.ZodTypeAny, {
        usePageObjectModel: boolean;
        includeTestData: boolean;
        browser: "chromium" | "firefox" | "webkit";
    }, {
        usePageObjectModel?: boolean | undefined;
        includeTestData?: boolean | undefined;
        browser?: "chromium" | "firefox" | "webkit" | undefined;
    }>>>;
}, "strip", z.ZodTypeAny, {
    options: {
        usePageObjectModel: boolean;
        includeTestData: boolean;
        browser: "chromium" | "firefox" | "webkit";
    };
    testCaseIds: string[];
    baseUrl: string;
    model?: string | undefined;
    name?: string | undefined;
}, {
    testCaseIds: string[];
    baseUrl: string;
    options?: {
        usePageObjectModel?: boolean | undefined;
        includeTestData?: boolean | undefined;
        browser?: "chromium" | "firefox" | "webkit" | undefined;
    } | undefined;
    model?: string | undefined;
    name?: string | undefined;
}>;
export type GeneratePlaywrightInput = z.infer<typeof generatePlaywrightInputSchema>;
export declare const playwrightAiOutputSchema: z.ZodObject<{
    name: z.ZodString;
    testFiles: z.ZodRecord<z.ZodString, z.ZodString>;
    pageObjects: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    testData: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    configSnippet: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    testFiles: Record<string, string>;
    pageObjects?: Record<string, string> | undefined;
    testData?: Record<string, unknown> | undefined;
    configSnippet?: string | undefined;
}, {
    name: string;
    testFiles: Record<string, string>;
    pageObjects?: Record<string, string> | undefined;
    testData?: Record<string, unknown> | undefined;
    configSnippet?: string | undefined;
}>;
export type PlaywrightAiOutput = z.infer<typeof playwrightAiOutputSchema>;
export declare const aiHistoryQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
} & {
    type: z.ZodOptional<z.ZodNativeEnum<typeof AiRequestType>>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    type?: AiRequestType | undefined;
}, {
    type?: AiRequestType | undefined;
    page?: number | undefined;
    limit?: number | undefined;
}>;
export type AiHistoryQuery = z.infer<typeof aiHistoryQuerySchema>;
