"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiHistoryQuerySchema = exports.playwrightAiOutputSchema = exports.generatePlaywrightInputSchema = exports.playwrightOptionsSchema = exports.testCasesAiOutputSchema = exports.generatedTestCaseSchema = exports.generateTestCasesInputSchema = exports.testCaseStepSchema = void 0;
const zod_1 = require("zod");
const enums_1 = require("../enums");
const pagination_schema_1 = require("./pagination.schema");
exports.testCaseStepSchema = zod_1.z.object({
    action: zod_1.z.string().min(1),
    expected: zod_1.z.string().min(1),
});
exports.generateTestCasesInputSchema = zod_1.z.object({
    userStory: zod_1.z.string().min(10, 'User story must be at least 10 characters'),
    acceptanceCriteria: zod_1.z.array(zod_1.z.string().min(1)).min(1),
    businessRequirements: zod_1.z.string().optional(),
    model: zod_1.z.string().optional(),
    coverageDepth: zod_1.z
        .nativeEnum(enums_1.TestCaseCoverageDepth)
        .optional()
        .default(enums_1.TestCaseCoverageDepth.COMPREHENSIVE),
    countMode: zod_1.z
        .nativeEnum(enums_1.GenerationCountMode)
        .optional()
        .default(enums_1.GenerationCountMode.AUTO),
    targetCount: zod_1.z.number().int().min(1).max(200).optional(),
    includeTypes: zod_1.z
        .array(zod_1.z.nativeEnum(enums_1.TestCaseType))
        .optional()
        .default([
        enums_1.TestCaseType.POSITIVE,
        enums_1.TestCaseType.NEGATIVE,
        enums_1.TestCaseType.BOUNDARY,
        enums_1.TestCaseType.EDGE,
        enums_1.TestCaseType.SECURITY,
        enums_1.TestCaseType.PERFORMANCE,
    ]),
}).superRefine((data, ctx) => {
    if (data.countMode === enums_1.GenerationCountMode.CUSTOM &&
        data.targetCount == null) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: 'targetCount is required when countMode is CUSTOM',
            path: ['targetCount'],
        });
    }
});
function normalizeTestCaseRaw(raw) {
    if (!raw || typeof raw !== 'object')
        return raw;
    const tc = raw;
    if (Array.isArray(tc.steps) && tc.steps.length > 0) {
        const first = tc.steps[0];
        if (typeof first === 'string' && Array.isArray(tc.expectedResults)) {
            const actions = tc.steps;
            const expecteds = tc.expectedResults;
            tc.steps = actions.map((action, i) => ({
                action,
                expected: expecteds[i] ?? '',
            }));
            delete tc.expectedResults;
        }
        else if (first && typeof first === 'object') {
            tc.steps = tc.steps.map((s) => ({
                action: String(s.action ?? s.step ?? ''),
                expected: String(s.expected ?? s.expectedResult ?? ''),
            }));
        }
    }
    return tc;
}
exports.generatedTestCaseSchema = zod_1.z
    .preprocess(normalizeTestCaseRaw, zod_1.z.object({
    externalId: zod_1.z.string(),
    title: zod_1.z.string(),
    type: zod_1.z.nativeEnum(enums_1.TestCaseType),
    precondition: zod_1.z.string().optional().nullable(),
    steps: zod_1.z.array(exports.testCaseStepSchema).min(1),
    priority: zod_1.z.nativeEnum(enums_1.Priority),
    tags: zod_1.z.array(zod_1.z.string()).optional().default([]),
}))
    .superRefine((tc, ctx) => {
    const empty = tc.steps.find((s) => !s.action.trim() || !s.expected.trim());
    if (empty) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: 'Each step must have a non-empty action and matching expected result',
        });
    }
});
exports.testCasesAiOutputSchema = zod_1.z.object({
    testCases: zod_1.z.array(exports.generatedTestCaseSchema).min(1),
});
exports.playwrightOptionsSchema = zod_1.z.object({
    usePageObjectModel: zod_1.z.boolean().default(true),
    includeTestData: zod_1.z.boolean().default(true),
    browser: zod_1.z.enum(['chromium', 'firefox', 'webkit']).default('chromium'),
});
exports.generatePlaywrightInputSchema = zod_1.z.object({
    testCaseIds: zod_1.z.array(zod_1.z.string().uuid()).min(1),
    baseUrl: zod_1.z.string().url(),
    name: zod_1.z.string().optional(),
    model: zod_1.z.string().optional(),
    options: exports.playwrightOptionsSchema.optional().default({}),
});
exports.playwrightAiOutputSchema = zod_1.z.object({
    name: zod_1.z.string(),
    testFiles: zod_1.z.record(zod_1.z.string(), zod_1.z.string()),
    pageObjects: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional(),
    testData: zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()).optional(),
    configSnippet: zod_1.z.string().optional(),
});
exports.aiHistoryQuerySchema = pagination_schema_1.paginationQuerySchema.extend({
    type: zod_1.z.nativeEnum(enums_1.AiRequestType).optional(),
});
//# sourceMappingURL=kaneai.schema.js.map