import { GoogleGenAI } from '@google/genai';

export const AI_MODELS = {
  ARCHITECT: 'gemini-4-hydrogen',
  ACTORS: 'gemini-4-hydrogen',
  MORSE: 'gemini-4-hydrogen',
  AUDITOR: 'gemini-4-hydrogen',
  EVALUATOR: 'gemini-4-hydrogen',
} as const;

let cachedClient: GoogleGenAI | null = null;

export function isGeminiReady(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim() !== '' && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  if (!isGeminiReady()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Configure it in AI Studio Settings > Secrets to enable live AI interrogations, MORSE analysis, and The Case Forge.'
    );
    (err as Error & { code?: string }).code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}
