export type AiProviderName = 'groq' | 'gemini' | 'ollama';

export const aiConfig = () => ({
  ai: {
    /** auto = groq if GROQ_API_KEY set, else gemini if GEMINI_API_KEY, else ollama */
    provider: (process.env.AI_PROVIDER ?? 'auto') as
      | AiProviderName
      | 'auto',
    groq: {
      apiKey: process.env.GROQ_API_KEY ?? '',
      baseUrl:
        process.env.GROQ_BASE_URL ?? 'https://api.groq.com/openai/v1',
      defaultModel:
        process.env.GROQ_DEFAULT_MODEL ?? 'llama-3.3-70b-versatile',
      codeModel:
        process.env.GROQ_CODE_MODEL ?? 'llama-3.3-70b-versatile',
      fallbackModel:
        process.env.GROQ_FALLBACK_MODEL ?? 'llama-3.1-8b-instant',
      timeoutMs: Number(process.env.GROQ_TIMEOUT_MS ?? 120_000),
    },
    gemini: {
      apiKey: process.env.GEMINI_API_KEY ?? '',
      baseUrl:
        process.env.GEMINI_BASE_URL ??
        'https://generativelanguage.googleapis.com/v1beta',
      defaultModel: process.env.GEMINI_DEFAULT_MODEL ?? 'gemini-2.0-flash',
      codeModel: process.env.GEMINI_CODE_MODEL ?? 'gemini-2.0-flash',
      fallbackModel:
        process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-2.0-flash-lite',
      timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS ?? 120_000),
    },
  },
});
