export class LlmClient {
  isConfigured(): boolean {
    return Boolean(
      process.env.GROQ_API_KEY ||
        process.env.GEMINI_API_KEY ||
        process.env.OPENAI_API_KEY,
    );
  }

  async completeJson<T>(prompt: string): Promise<T | null> {
    if (process.env.GROQ_API_KEY) {
      return this.groqJson<T>(prompt);
    }
    if (process.env.GEMINI_API_KEY) {
      return this.geminiJson<T>(prompt);
    }
    if (process.env.OPENAI_API_KEY) {
      return this.openaiJson<T>(prompt);
    }
    return null;
  }

  private async groqJson<T>(prompt: string): Promise<T | null> {
    const model = process.env.GROQ_DEFAULT_MODEL || 'llama-3.3-70b-versatile';
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'Return valid JSON only. No markdown.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return this.parseJson<T>(data.choices?.[0]?.message?.content ?? '');
  }

  private async geminiJson<T>(prompt: string): Promise<T | null> {
    const model = process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.0-flash';
    const key = process.env.GEMINI_API_KEY!;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return this.parseJson<T>(text);
  }

  private async openaiJson<T>(prompt: string): Promise<T | null> {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'Return valid JSON only.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return this.parseJson<T>(data.choices?.[0]?.message?.content ?? '');
  }

  private parseJson<T>(raw: string): T | null {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned) as T;
    } catch {
      const match = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (!match) return null;
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return null;
      }
    }
  }
}
