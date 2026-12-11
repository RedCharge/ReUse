import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
  });

  // Server-side Gemini AI Listing Assistant
  app.post('/api/ai/listing-assist', async (req, res) => {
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
      const imageBase64 =
        typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const imageMimeType =
        typeof body.imageMimeType === 'string' ? body.imageMimeType.trim() : '';

      if (!productName && !imageBase64) {
        return res.status(400).json({
          error: 'Please enter a product name or attach a photo first.',
        });
      }

      const combinedText = `${productName} ${notes}`.toLowerCase();
      if (PROHIBITED_TERMS.some((term) => combinedText.includes(term))) {
        return res.status(400).json({
          error: 'This item appears to violate ReUse community safety guidelines for prohibited items.',
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'AI listing assistant is currently unavailable because GEMINI_API_KEY is not configured. You can continue filling out your listing manually.',
          unavailable: true,
        });
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (imageBase64) {
        const validMimes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!validMimes.includes(imageMimeType)) {
          return res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
        }
        // Strip optional data URL prefix if sent
        const rawBase64 = imageBase64.includes(',')
          ? imageBase64.split(',')[1]
          : imageBase64;
        if (rawBase64.length > 4_000_000) {
          return res.status(400).json({ error: 'Image is too large for AI analysis.' });
        }
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: rawBase64,
          },
        });
      }

      parts.push({
        text: `Help a seller draft an honest, clear second-hand marketplace listing for ReUse.
Product name input: "${productName || 'See attached image'}"
Seller notes: "${notes || 'None provided'}"
Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}.

Rules:
- Suggest a concise, clear title (max 80 chars).
- Write a friendly, practical, honest description (2-4 sentences) describing likely uses and reminding buyers to inspect in person.
- Do NOT claim you inspected, tested, or verified the item's physical condition or authenticity.
- Choose the single best matching category from the allowed categories list.
- Provide 4 to 8 lowercase search keywords.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: { type: Type.STRING },
              suggestedDescription: { type: Type.STRING },
              suggestedCategory: { type: Type.STRING },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['suggestedTitle', 'suggestedDescription', 'suggestedCategory', 'keywords'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as {
        suggestedTitle?: string;
        suggestedDescription?: string;
        suggestedCategory?: string;
        keywords?: string[];
      };

      const safeCategory = ALLOWED_CATEGORIES.includes(parsed.suggestedCategory ?? '')
        ? parsed.suggestedCategory!
        : 'Other';

      res.json({
        suggestedTitle: (parsed.suggestedTitle ?? productName).slice(0, 120),
        suggestedDescription: (parsed.suggestedDescription ?? '').slice(0, 1800),
        suggestedCategory: safeCategory,
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords
              .filter((k): k is string => typeof k === 'string')
              .map((k) => k.trim().toLowerCase())
              .filter(Boolean)
              .slice(0, 10)
          : [],
        disclaimer: 'Draft generated from your input. Please review and verify all details and item condition before publishing.',
      });
    } catch (err) {
      console.error('AI listing assist error:', err);
      res.status(502).json({
        error: 'Could not reach the AI assistant right now. You can complete your listing manually.',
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
