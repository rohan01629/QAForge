"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GenerationCountMode = exports.TestCaseCoverageDepth = exports.StorageBackend = exports.ScriptLanguage = exports.LogLevel = exports.ExecutionJobStatus = exports.Severity = exports.Priority = exports.TestCaseType = exports.AiRequestStatus = exports.AiRequestType = exports.UserRole = void 0;
var UserRole;
(function (UserRole) {
    UserRole["ADMIN"] = "ADMIN";
    UserRole["QA_LEAD"] = "QA_LEAD";
    UserRole["QA_ENGINEER"] = "QA_ENGINEER";
    UserRole["VIEWER"] = "VIEWER";
})(UserRole || (exports.UserRole = UserRole = {}));
var AiRequestType;
(function (AiRequestType) {
    AiRequestType["TEST_CASE_GENERATION"] = "TEST_CASE_GENERATION";
    AiRequestType["PLAYWRIGHT_GENERATION"] = "PLAYWRIGHT_GENERATION";
    AiRequestType["BUG_REPORT_GENERATION"] = "BUG_REPORT_GENERATION";
})(AiRequestType || (exports.AiRequestType = AiRequestType = {}));
var AiRequestStatus;
(function (AiRequestStatus) {
    AiRequestStatus["PENDING"] = "PENDING";
    AiRequestStatus["PROCESSING"] = "PROCESSING";
    AiRequestStatus["COMPLETED"] = "COMPLETED";
    AiRequestStatus["FAILED"] = "FAILED";
})(AiRequestStatus || (exports.AiRequestStatus = AiRequestStatus = {}));
var TestCaseType;
(function (TestCaseType) {
    TestCaseType["POSITIVE"] = "POSITIVE";
    TestCaseType["NEGATIVE"] = "NEGATIVE";
    TestCaseType["BOUNDARY"] = "BOUNDARY";
    TestCaseType["EDGE"] = "EDGE";
    TestCaseType["SECURITY"] = "SECURITY";
    TestCaseType["PERFORMANCE"] = "PERFORMANCE";
})(TestCaseType || (exports.TestCaseType = TestCaseType = {}));
var Priority;
(function (Priority) {
    Priority["CRITICAL"] = "CRITICAL";
    Priority["HIGH"] = "HIGH";
    Priority["MEDIUM"] = "MEDIUM";
    Priority["LOW"] = "LOW";
})(Priority || (exports.Priority = Priority = {}));
var Severity;
(function (Severity) {
    Severity["BLOCKER"] = "BLOCKER";
    Severity["CRITICAL"] = "CRITICAL";
    Severity["MAJOR"] = "MAJOR";
    Severity["MINOR"] = "MINOR";
    Severity["TRIVIAL"] = "TRIVIAL";
})(Severity || (exports.Severity = Severity = {}));
var ExecutionJobStatus;
(function (ExecutionJobStatus) {
    ExecutionJobStatus["QUEUED"] = "QUEUED";
    ExecutionJobStatus["ASSIGNED"] = "ASSIGNED";
    ExecutionJobStatus["PREPARING"] = "PREPARING";
    ExecutionJobStatus["INSTALLING"] = "INSTALLING";
    ExecutionJobStatus["RUNNING"] = "RUNNING";
    ExecutionJobStatus["COLLECTING"] = "COLLECTING";
    ExecutionJobStatus["COMPLETED"] = "COMPLETED";
    ExecutionJobStatus["FAILED"] = "FAILED";
    ExecutionJobStatus["CANCELLED"] = "CANCELLED";
    ExecutionJobStatus["TIMEOUT"] = "TIMEOUT";
})(ExecutionJobStatus || (exports.ExecutionJobStatus = ExecutionJobStatus = {}));
var LogLevel;
(function (LogLevel) {
    LogLevel["DEBUG"] = "DEBUG";
    LogLevel["INFO"] = "INFO";
    LogLevel["WARN"] = "WARN";
    LogLevel["ERROR"] = "ERROR";
})(LogLevel || (exports.LogLevel = LogLevel = {}));
var ScriptLanguage;
(function (ScriptLanguage) {
    ScriptLanguage["TYPESCRIPT"] = "TYPESCRIPT";
})(ScriptLanguage || (exports.ScriptLanguage = ScriptLanguage = {}));
var StorageBackend;
(function (StorageBackend) {
    StorageBackend["LOCAL"] = "LOCAL";
    StorageBackend["MINIO"] = "MINIO";
    StorageBackend["S3"] = "S3";
})(StorageBackend || (exports.StorageBackend = StorageBackend = {}));
var TestCaseCoverageDepth;
(function (TestCaseCoverageDepth) {
    TestCaseCoverageDepth["STANDARD"] = "STANDARD";
    TestCaseCoverageDepth["COMPREHENSIVE"] = "COMPREHENSIVE";
})(TestCaseCoverageDepth || (exports.TestCaseCoverageDepth = TestCaseCoverageDepth = {}));
var GenerationCountMode;
(function (GenerationCountMode) {
    GenerationCountMode["AUTO"] = "AUTO";
    GenerationCountMode["CUSTOM"] = "CUSTOM";
})(GenerationCountMode || (exports.GenerationCountMode = GenerationCountMode = {}));
//# sourceMappingURL=index.js.map