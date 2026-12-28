import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const CF_TEXT_MODEL =
  process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-3.1-8b-instruct';
const CF_VISION_MODEL =
  process.env.CLOUDFLARE_VISION_MODEL || '@cf/meta/llama-3.2-11b-vision-instruct';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const CF_TIMEOUT_MS = 10_000;
const GEMINI_TIMEOUT_MS = 18_000;

// Remember Cloudflare models that returned 403 (e.g., paid-plan-only) so we fall back cleanly
const cfBlockedModels = new Set<string>();

const ALLOWED_CATEGORIES = [
  'Electronics',
  'Phones',
  'Fashion',
  'Furniture',
  'Home & Kitchen',
  'Appliances',
  'Books',
  'Sports',
  'Vehicles',
  'Toys',
  'Beauty',
  'Other',
];

const ALLOWED_CONDITIONS = [
  'Brand new',
  'Like new',
  'Good',
  'Fair',
  'For parts / repair',
];

const PROHIBITED_TERMS = [
  'firearm',
  'ammunition',
  'weapon',
  'explosive',
  'counterfeit',
  'stolen',
  'prescription drug',
  'narcotic',
  'live animal',
];

// Simple in-memory rate limiter per IP address for AI endpoints
const aiRateLimitMap = new Map<string, { count: number; resetTime: number }>();
function checkAiRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = aiRateLimitMap.get(ip);
  if (!record || now > record.resetTime) {
    aiRateLimitMap.set(ip, { count: 1, resetTime: now + 60_000 });
    return true;
  }
  if (record.count >= 15) {
    return false;
  }
  record.count++;
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getCloudflareConfig(): { accountId: string; apiToken: string } | null {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  if (
    !accountId ||
    !apiToken ||
    accountId === 'MY_CLOUDFLARE_ACCOUNT_ID' ||
    apiToken === 'MY_CLOUDFLARE_API_TOKEN'
  ) {
    return null;
  }
  return { accountId, apiToken };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  // Strip DeepSeek-style <think>...</think> reasoning blocks and markdown code fences
  const stripped = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  try {
    const direct = JSON.parse(stripped);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to substring extraction
  }

  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const candidate = stripped.slice(start, end + 1);
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  }

  throw new Error('Model response did not contain valid JSON.');
}

interface AiCallResult {
  text: string | null;
  provider?: 'cloudflare' | 'gemini';
  error?: string;
}

async function callCloudflareAI(
  prompt: string,
  imageDataUrl?: string
): Promise<AiCallResult> {
  const cfg = getCloudflareConfig();
  if (!cfg) {
    return { text: null, error: 'Cloudflare credentials are not configured.' };
  }

  const targetModel = imageDataUrl ? CF_VISION_MODEL : CF_TEXT_MODEL;
  if (cfBlockedModels.has(targetModel)) {
    return {
      text: null,
      error: `Model ${targetModel} is unavailable on the current Cloudflare plan.`,
    };
  }

  const content: Array<
    { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
  > = [{ type: 'text', text: prompt }];

  if (imageDataUrl) {
    content.push({
      type: 'image_url',
      image_url: { url: imageDataUrl },
    });
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/ai/v1/chat/completions`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CF_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: targetModel,
        messages: [
          {
            role: 'system',
            content:
              'You are a careful assistant that always responds with a single valid JSON object and no extra commentary.',
          },
          {
            role: 'user',
            content: imageDataUrl ? content : prompt,
          },
        ],
        response_format: { type: 'json_object' },
        max_tokens: 700,
        temperature: 0.3,
      }),
      signal: controller.signal,
    });

    const rawBody = await response.text();
    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const parsedErr = JSON.parse(rawBody) as {
          errors?: Array<{ message?: string; code?: number }>;
          error?: string | { message?: string };
        };
        const cfMsg =
          parsedErr.errors?.[0]?.message ||
          (typeof parsedErr.error === 'string'
            ? parsedErr.error
            : parsedErr.error?.message);
        if (cfMsg) detail += `: ${cfMsg}`;
      } catch {
        if (rawBody) detail += `: ${rawBody.slice(0, 180)}`;
      }
      if (response.status === 403) {
        cfBlockedModels.add(targetModel);
      }
      console.info(`Cloudflare Workers AI (${targetModel}) unavailable (${detail}); falling back to Gemini.`);
      return { text: null, error: `Cloudflare AI (${targetModel}) error (${detail})` };
    }

    const data = JSON.parse(rawBody) as {
      choices?: Array<{ message?: { content?: string | null } }>;
      result?: {
        response?: string;
        text?: string;
        choices?: Array<{ message?: { content?: string | null } }>;
      };
    };

    const text =
      data.choices?.[0]?.message?.content ||
      data.result?.choices?.[0]?.message?.content ||
      data.result?.response ||
      data.result?.text ||
      null;

    if (!text || !text.trim()) {
      console.warn('Cloudflare Workers AI returned empty message content.');
      return { text: null, error: 'Cloudflare AI returned an empty response.' };
    }

    return { text: text.trim(), provider: 'cloudflare' };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const msg = isAbort
      ? `Cloudflare AI request timed out after ${Math.round(CF_TIMEOUT_MS / 1000)}s.`
      : err instanceof Error
      ? err.message
      : 'Unknown Cloudflare AI error.';
    console.error('Cloudflare Workers AI fetch error:', msg);
    return { text: null, error: msg };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callGeminiInteractions(
  prompt: string,
  schema: Record<string, unknown>,
  image?: { mimeType: string; rawBase64: string }
): Promise<AiCallResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return { text: null, error: 'GEMINI_API_KEY is not configured.' };
  }

  const input = image
    ? [
        {
          type: 'image' as const,
          mime_type: image.mimeType,
          data: image.rawBase64,
        },
        {
          type: 'text' as const,
          text: prompt,
        },
      ]
    : prompt;

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error(`Gemini request timed out after ${Math.round(GEMINI_TIMEOUT_MS / 1000)}s.`)),
        GEMINI_TIMEOUT_MS
      );
    });

    const interaction = await Promise.race([
      ai.interactions.create({
        model: GEMINI_MODEL,
        input,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      }),
      timeoutPromise,
    ]);

    const text = (interaction as { output_text?: string }).output_text?.trim() || null;
    if (!text) {
      return { text: null, error: 'Gemini returned an empty response.' };
    }
    return { text, provider: 'gemini' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown Gemini error.';
    console.error('Gemini Interactions error:', msg);
    return { text: null, error: `Gemini error: ${msg.slice(0, 220)}` };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    const cfConfigured = Boolean(getCloudflareConfig());
    const geminiConfigured = Boolean(getGeminiClient());
    res.json({
      ok: true,
      aiConfigured: cfConfigured || geminiConfigured,
      cfConfigured,
      geminiConfigured,
      cfTextModel: CF_TEXT_MODEL,
      cfVisionModel: CF_VISION_MODEL,
      geminiModel: GEMINI_MODEL,
      provider: geminiConfigured
        ? 'gemini'
        : cfConfigured
        ? 'cloudflare'
        : 'none',
    });
  });

  // AI Natural Language Search Assistant endpoint
  app.post('/api/ai/natural-search', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkAiRateLimit(clientIp)) {
      return res.status(429).json({
        error: 'Rate limit exceeded for AI search. Please wait a moment.',
      });
    }

    try {
      const { query } = req.body as { query?: unknown };
      const userQuery = typeof query === 'string' ? query.trim().slice(0, 200) : '';
      if (!userQuery) {
        return res.status(400).json({ error: 'Query is required.' });
      }

      const prompt = `You are an intelligent search parser for ReUse, a campus second-hand marketplace at NUIST in Nanjing.
Convert the student's natural language search query into structured search filters in strict JSON format.
Allowed categories: All, ${ALLOWED_CATEGORIES.join(', ')}.
Conditions: All, ${ALLOWED_CONDITIONS.join(', ')}.
Listing types: all, sell, free, bundle.

User search query: "${userQuery}"

Return JSON with exact keys:
{
  "query": "clean keywords for text search",
  "category": "one of allowed categories or All",
  "maxPrice": number or null,
  "condition": "one of allowed conditions or All",
  "listingType": "all, sell, free, or bundle",
  "city": "Nanjing or All"
}`;

      const searchSchema = {
        type: 'object',
        properties: {
          query: { type: 'string' },
          category: { type: 'string' },
          maxPrice: { type: ['number', 'null'] },
          condition: { type: 'string' },
          listingType: { type: 'string' },
          city: { type: 'string' },
        },
        required: ['query', 'category', 'condition', 'listingType', 'city'],
      };

      // Prefer fast multimodal Gemini when configured; otherwise use Cloudflare Workers AI
      let result = getGeminiClient()
        ? await callGeminiInteractions(prompt, searchSchema)
        : { text: null, error: 'GEMINI_API_KEY is not configured.' };
      if (!result.text) {
        result = await callCloudflareAI(prompt);
      }

      if (!result.text) {
        // Deterministic fallback keyword search
        return res.json({
          query: userQuery,
          category: 'All',
          maxPrice: null,
          condition: 'All',
          listingType: userQuery.toLowerCase().includes('free') ? 'free' : 'all',
          city: 'All',
          fallback: true,
        });
      }

      const parsed = extractJsonObject(result.text);
      res.json({
        query: typeof parsed.query === 'string' ? parsed.query.slice(0, 100) : userQuery,
        category:
          typeof parsed.category === 'string' && ALLOWED_CATEGORIES.includes(parsed.category)
            ? parsed.category
            : 'All',
        maxPrice:
          typeof parsed.maxPrice === 'number' && parsed.maxPrice >= 0 ? parsed.maxPrice : null,
        condition:
          typeof parsed.condition === 'string' && ALLOWED_CONDITIONS.includes(parsed.condition)
            ? parsed.condition
            : 'All',
        listingType:
          typeof parsed.listingType === 'string' &&
          ['all', 'sell', 'free', 'bundle'].includes(parsed.listingType)
            ? parsed.listingType
            : 'all',
        city: typeof parsed.city === 'string' ? parsed.city : 'All',
        provider: result.provider,
      });
    } catch (err) {
      console.error('Natural search AI error:', err);
      res.status(502).json({
        error: 'AI search parsing failed. Using standard search.',
      });
    }
  });

  // Server-side AI Listing Assistant endpoint (supports photo + text)
  app.post('/api/ai/listing-assist', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkAiRateLimit(clientIp)) {
      return res.status(429).json({
        error: 'Rate limit exceeded for AI listing assist. Please wait a moment.',
      });
    }

    try {
      const body = req.body as {
        productName?: unknown;
        notes?: unknown;
        imageBase64?: unknown;
        imageMimeType?: unknown;
      };

      const productName =
        typeof body.productName === 'string' ? body.productName.trim().slice(0, 120) : '';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
      const rawInputImage =
        typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const inputMime =
        typeof body.imageMimeType === 'string' ? body.imageMimeType.trim().toLowerCase() : '';

      if (!productName && !rawInputImage) {
        return res.status(400).json({
          error: 'Please enter a product name or attach a photo first.',
        });
      }

      const combinedText = `${productName} ${notes}`.toLowerCase();
      if (PROHIBITED_TERMS.some((term) => combinedText.includes(term))) {
        return res.status(400).json({
          error:
            'This item appears to violate ReUse community safety guidelines for prohibited items.',
        });
      }

      // Validate and normalize optional uploaded photo
      let imageDataUrl: string | undefined;
      let geminiImage: { mimeType: string; rawBase64: string } | undefined;

      if (rawInputImage) {
        const validMimes = ['image/jpeg', 'image/png', 'image/webp'];
        const dataUrlMatch = rawInputImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        const mimeType = dataUrlMatch ? dataUrlMatch[1].toLowerCase() : inputMime;
        const rawBase64 = dataUrlMatch ? dataUrlMatch[2] : rawInputImage;

        if (!validMimes.includes(mimeType)) {
          return res.status(400).json({
            error: 'Unsupported image format. Please use JPEG, PNG, or WebP.',
          });
        }
        if (rawBase64.length > 4_500_000) {
          return res.status(400).json({
            error: 'Image is too large for AI analysis. Please upload a smaller photo.',
          });
        }
        imageDataUrl = `data:${mimeType};base64,${rawBase64}`;
        geminiImage = { mimeType, rawBase64 };
      }

      const prompt = `Help a university student draft an honest, accurate second-hand marketplace listing for ReUse at NUIST (Nanjing University of Information Science and Technology).
Product name input: "${productName || 'Not typed — identify the clearly visible item from the attached photo'}"
Seller notes: "${notes || 'None provided'}"
Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}.

Rules:
- If an image is attached, describe only what is clearly visible (item type, color, apparent style). Never invent brands, specs, storage sizes, purchase history, defects, or prices.
- If the image is unclear or doesn't clearly show a specific brand/model, use a clean generic product name rather than guessing.
- Suggest a concise, clear title (max 80 chars).
- Write a friendly, practical, honest description (2-4 sentences) mentioning visible details and reminding buyers to inspect at a safe campus meetup.
- Do NOT claim you tested or verified authenticity or internal condition.
- Choose the single best matching category from the allowed categories list.
- Provide 4 to 8 lowercase search keywords.

Return valid JSON only:
{
  "suggestedTitle": "...",
  "suggestedDescription": "...",
  "suggestedCategory": "...",
  "keywords": ["tag1", "tag2"]
}`;

      const listingSchema = {
        type: 'object',
        properties: {
          suggestedTitle: { type: 'string' },
          suggestedDescription: { type: 'string' },
          suggestedCategory: { type: 'string' },
          keywords: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'suggestedTitle',
          'suggestedDescription',
          'suggestedCategory',
          'keywords',
        ],
      };

      // Prefer fast multimodal Gemini (verified 1.2s text / 2.6s photo); fall back to Cloudflare free-tier models
      const geminiResult = getGeminiClient()
        ? await callGeminiInteractions(prompt, listingSchema, geminiImage)
        : { text: null, error: 'GEMINI_API_KEY is not configured.' };
      let finalResult = geminiResult;
      let cfResult: AiCallResult = { text: null };

      if (!finalResult.text) {
        cfResult = await callCloudflareAI(prompt, imageDataUrl);
        finalResult = cfResult;
      }

      if (!finalResult.text) {
        const errors = [geminiResult.error, cfResult.error].filter(Boolean).join(' | ');
        console.error('All AI providers failed:', errors);
        return res.status(502).json({
          error:
            errors ||
            'AI listing assistant is currently unavailable. Please check your AI API keys and model access.',
          cfError: cfResult.error,
          geminiError: geminiResult.error,
          unavailable: true,
        });
      }

      const parsed = extractJsonObject(finalResult.text);
      const suggestedCategoryRaw =
        typeof parsed.suggestedCategory === 'string' ? parsed.suggestedCategory.trim() : '';
      const safeCategory = ALLOWED_CATEGORIES.includes(suggestedCategoryRaw)
        ? suggestedCategoryRaw
        : 'Other';
      const suggestedTitle =
        typeof parsed.suggestedTitle === 'string' && parsed.suggestedTitle.trim()
          ? parsed.suggestedTitle.trim().slice(0, 120)
          : productName || 'Student Item';
      const suggestedDescription =
        typeof parsed.suggestedDescription === 'string'
          ? parsed.suggestedDescription.trim().slice(0, 1800)
          : '';
      const keywords = Array.isArray(parsed.keywords)
        ? parsed.keywords
            .filter((k): k is string => typeof k === 'string')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean)
            .slice(0, 10)
        : [];

      res.json({
        suggestedTitle,
        suggestedDescription,
        suggestedCategory: safeCategory,
        keywords,
        provider: finalResult.provider,
        disclaimer: `Draft generated by ${
          finalResult.provider === 'cloudflare'
            ? `Cloudflare Workers AI (${imageDataUrl ? CF_VISION_MODEL : CF_TEXT_MODEL})`
            : `ReUse AI (${GEMINI_MODEL})`
        }. Please review and verify all details and item condition before publishing.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error.';
      console.error('AI listing assist error:', msg);
      res.status(502).json({
        error: `Could not complete AI draft: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReUse server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
