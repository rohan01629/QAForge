export const ollamaConfig = () => ({
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    defaultModel: process.env.OLLAMA_DEFAULT_MODEL ?? 'llama3',
    codeModel: process.env.OLLAMA_CODE_MODEL ?? 'qwen2.5-coder',
    fallbackModel: process.env.OLLAMA_FALLBACK_MODEL ?? 'deepseek-coder',
    /** Max wait for a single Ollama /api/generate call (local CPU models can be slow). */
    timeoutMs: Number(process.env.OLLAMA_TIMEOUT_MS ?? 900_000),
  },
});
