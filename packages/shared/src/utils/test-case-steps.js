"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatExpectedResult = formatExpectedResult;
exports.parseStoredSteps = parseStoredSteps;
exports.parseLegacyTestCaseSteps = parseLegacyTestCaseSteps;
function formatExpectedResult(steps) {
    return steps.map((s, i) => `${i + 1}. ${s.expected}`).join('\n');
}
function parseStoredSteps(steps) {
    if (!Array.isArray(steps) || steps.length === 0)
        return [];
    const first = steps[0];
    if (typeof first === 'object' && first !== null && 'action' in first) {
        return steps.map((s) => ({
            action: s.action,
            expected: s.expected ?? '',
        }));
    }
    if (typeof first === 'string') {
        return steps.map((action) => ({ action, expected: '' }));
    }
    return [];
}
function parseLegacyTestCaseSteps(steps, expectedResult) {
    const parsed = parseStoredSteps(steps);
    if (parsed.length === 0)
        return [];
    const hasExpected = parsed.some((s) => s.expected.trim());
    if (hasExpected)
        return parsed;
    const expectedLines = expectedResult
        .split('\n')
        .map((line) => line.replace(/^\d+\.\s*/, '').trim())
        .filter(Boolean);
    return parsed.map((s, i) => ({
        action: s.action,
        expected: expectedLines[i] ?? expectedResult,
    }));
}
//# sourceMappingURL=test-case-steps.js.map