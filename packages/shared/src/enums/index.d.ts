export declare enum UserRole {
    ADMIN = "ADMIN",
    QA_LEAD = "QA_LEAD",
    QA_ENGINEER = "QA_ENGINEER",
    VIEWER = "VIEWER"
}
export declare enum AiRequestType {
    TEST_CASE_GENERATION = "TEST_CASE_GENERATION",
    PLAYWRIGHT_GENERATION = "PLAYWRIGHT_GENERATION",
    BUG_REPORT_GENERATION = "BUG_REPORT_GENERATION"
}
export declare enum AiRequestStatus {
    PENDING = "PENDING",
    PROCESSING = "PROCESSING",
    COMPLETED = "COMPLETED",
    FAILED = "FAILED"
}
export declare enum TestCaseType {
    POSITIVE = "POSITIVE",
    NEGATIVE = "NEGATIVE",
    BOUNDARY = "BOUNDARY",
    EDGE = "EDGE",
    SECURITY = "SECURITY",
    PERFORMANCE = "PERFORMANCE"
}
export declare enum Priority {
    CRITICAL = "CRITICAL",
    HIGH = "HIGH",
    MEDIUM = "MEDIUM",
    LOW = "LOW"
}
export declare enum Severity {
    BLOCKER = "BLOCKER",
    CRITICAL = "CRITICAL",
    MAJOR = "MAJOR",
    MINOR = "MINOR",
    TRIVIAL = "TRIVIAL"
}
export declare enum ExecutionJobStatus {
    QUEUED = "QUEUED",
    ASSIGNED = "ASSIGNED",
    PREPARING = "PREPARING",
    INSTALLING = "INSTALLING",
    RUNNING = "RUNNING",
    COLLECTING = "COLLECTING",
    COMPLETED = "COMPLETED",
    FAILED = "FAILED",
    CANCELLED = "CANCELLED",
    TIMEOUT = "TIMEOUT"
}
export declare enum LogLevel {
    DEBUG = "DEBUG",
    INFO = "INFO",
    WARN = "WARN",
    ERROR = "ERROR"
}
export declare enum ScriptLanguage {
    TYPESCRIPT = "TYPESCRIPT"
}
export declare enum StorageBackend {
    LOCAL = "LOCAL",
    MINIO = "MINIO",
    S3 = "S3"
}
export declare enum TestCaseCoverageDepth {
    STANDARD = "STANDARD",
    COMPREHENSIVE = "COMPREHENSIVE"
}
export declare enum GenerationCountMode {
    AUTO = "AUTO",
    CUSTOM = "CUSTOM"
}
