import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

type VercelReq = IncomingMessage & { body?: unknown };

async function readJsonBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      sendJson(res, 500, {
        error: 'GEMINI_API_KEY is missing. Add GEMINI_API_KEY in Vercel Project Settings > Environment Variables and redeploy.',
      });
      return;
    }

    const payload = await readJsonBody(req);
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const currency = typeof payload.currency === 'string' ? payload.currency : 'INR';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this monthly expense snapshot for a young earner and produce sharp, concrete, practical insights grounded in the exact numbers:\n${JSON.stringify(payload)}`,
      config: {
        systemInstruction: `You are a practical personal finance analyst for young earners.
Do not give vague platitudes. Reference exact categories, merchant names, amounts, and budget percentages from the provided JSON.
Currency code is ${currency}.`,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'One-sentence factual summary of the month spending.' },
            insights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Short 3-6 word insight heading' },
                  detail: { type: Type.STRING, description: 'Concrete 1-2 sentence explanation citing numbers' },
                  severity: { type: Type.STRING, description: 'info, warning, or alert' },
                },
                required: ['title', 'detail', 'severity'],
              },
            },
            savingsTip: { type: Type.STRING, description: 'One concrete weekly action to curb overspending' },
          },
          required: ['headline', 'insights', 'savingsTip'],
        },
      },
    });

    const report = JSON.parse((response.text ?? '{}').trim());
    sendJson(res, 200, report);
  } catch (error) {
    console.error('Error in Vercel /api/insights:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate monthly insights.';
    sendJson(res, 500, { error: message });
  }
}
