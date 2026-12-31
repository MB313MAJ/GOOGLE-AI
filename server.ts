import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { cosineSimilarity, similarityToPercent } from './src/utils/math.ts';
import {
  MAX_DOCUMENT_BYTES,
  normalizeMediaMimeType,
  resolveDocumentFormat,
} from './src/utils/documentTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared default v1 client for standard models (gemini-helium, gemini-embedding-2, deep-research agent)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for Nano Banana 3 advanced capabilities (layered SVG, transparency, upscaling)
const imageBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 300_000,
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES },
});

// In-memory embedding cache keyed by SHA-256 hash to avoid recomputing identical items
const embeddingCache = new Map<string, number[]>();

interface ApiErrorPayload {
  status: number;
  error: string;
  requiresPaidKey?: boolean;
  code?: string;
}

function classifyGeminiError(err: unknown, contextLabel: string): ApiErrorPayload {
  const rawMessage = err instanceof Error ? err.message : String(err || 'خطأ غير متوقع');
  const statusMatch =
    (typeof err === 'object' && err !== null && 'status' in err && Number((err as { status?: unknown }).status)) ||
    0;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      error: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم. يرجى ضبطه في إعدادات الأسرار (Settings > Secrets).',
      code: 'MISSING_API_KEY',
    };
  }

  const lower = rawMessage.toLowerCase();
  if (
    statusMatch === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('billing') ||
    lower.includes('paid')
  ) {
    return {
      status: 429,
      error: `يتطلب "${contextLabel}" مفتاح API مدفوعاً أو تجاوزت الحصة المتاحة حالياً. يمكنك تفعيل مفتاح مدفوع من لوحة Settings > Secrets.`,
      requiresPaidKey: true,
      code: 'RESOURCE_EXHAUSTED',
    };
  }

  if (statusMatch === 403 || lower.includes('permission_denied')) {
    return {
      status: 403,
      error: `ليس لديك صلاحية لاستخدام "${contextLabel}" بهذا المفتاح. يرجى التحقق من مفتاح API في لوحة Settings > Secrets.`,
      requiresPaidKey: true,
      code: 'PERMISSION_DENIED',
    };
  }

  if (lower.includes('api_key_invalid') || lower.includes('invalid api key')) {
    return {
      status: 400,
      error: 'مفتاح API غير صالح. يرجى التأكد من المفتاح في لوحة Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }

  if (statusMatch === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      error: `النموذج المطلوب لخدمة "${contextLabel}" غير متاح حالياً (${rawMessage}).`,
      code: 'NOT_FOUND',
    };
  }

  return {
    status: statusMatch >= 400 && statusMatch < 600 ? statusMatch : 500,
    error: `حدث خطأ أثناء تنفيذ "${contextLabel}": ${rawMessage}`,
    code: 'UPSTREAM_ERROR',
  };
}

interface CitationItem {
  url: string;
  title?: string;
}

interface InteractionStepLike {
  type?: string;
  summary?: Array<{ type?: string; text?: string }>;
  content?: Array<{
    type?: string;
    text?: string;
    data?: string;
    mime_type?: string;
    annotations?: Array<{
      type?: string;
      url?: string;
      title?: string;
    }>;
  }>;
}

function extractCitationsFromSteps(steps: InteractionStepLike[] | undefined): CitationItem[] {
  const seen = new Set<string>();
  const citations: CitationItem[] = [];
  for (const step of steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              citations.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return citations;
}

function extractFullOutputText(steps: InteractionStepLike[] | undefined, fallback?: string): string {
  let combined = '';
  for (const step of steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text' && block.text) {
          combined += (combined ? '\n\n' : '') + block.text;
        }
      }
    }
  }
  return combined || fallback || '';
}

function extractThoughtsFromSteps(steps: InteractionStepLike[] | undefined): string[] {
  const thoughts: string[] = [];
  for (const step of steps ?? []) {
    if (step.type === 'thought' && Array.isArray(step.summary)) {
      const text = step.summary
        .filter((c) => c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('')
        .trim();
      if (text) thoughts.push(text);
    }
  }
  return thoughts;
}

function extractImagesFromSteps(steps: InteractionStepLike[] | undefined): Array<{ dataUrl: string; mimeType: string }> {
  const images: Array<{ dataUrl: string; mimeType: string }> = [];
  for (const step of steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'image' && block.data) {
          const mimeType = block.mime_type || 'image/png';
          images.push({ dataUrl: `data:${mimeType};base64,${block.data}`, mimeType });
        }
      }
    }
  }
  return images;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function extractOfficeText(buffer: Buffer, kind: 'docx' | 'xlsx' | 'pptx'): Promise<string> {
  if (kind === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').trim();
  }
  if (kind === 'xlsx') {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const parts: string[] = [];
    for (const sheetName of workbook.SheetNames.slice(0, 12)) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
      if (csv.trim()) {
        parts.push(`=== ورقة: ${sheetName} ===\n${csv.slice(0, 18000)}`);
      }
    }
    return parts.join('\n\n').trim();
  }
  // PPTX slide text extraction via JSZip
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });
  const slides: string[] = [];
  for (const slidePath of slideFiles) {
    const xml = await zip.files[slidePath].async('string');
    const matches = xml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) || [];
    const lines = matches
      .map((tag) => decodeXmlEntities(tag.replace(/<[^>]+>/g, '')).trim())
      .filter(Boolean);
    const num = slidePath.match(/slide(\d+)\.xml/i)?.[1] || '?';
    if (lines.length > 0) {
      slides.push(`=== شريحة ${num} ===\n${lines.join('\n')}`);
    }
  }
  return slides.join('\n\n').trim();
}

const app = express();
app.use(express.json({ limit: '25mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

// 1. Chat & Google Search Grounding (gemini-helium)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, useSearch } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      useSearch?: boolean;
    };

    const trimmed = typeof message === 'string' ? message.trim() : '';
    if (!trimmed) {
      res.status(400).json({ error: 'يرجى كتابة رسالة أو سؤال قبل الإرسال.' });
      return;
    }

    const inputItems: Array<{ type: 'user_input' | 'model_output'; content: Array<{ type: 'text'; text: string }> }> = [];
    if (Array.isArray(history)) {
      for (const turn of history.slice(-12)) {
        if (!turn?.content || typeof turn.content !== 'string') continue;
        inputItems.push({
          type: turn.role === 'assistant' ? 'model_output' : 'user_input',
          content: [{ type: 'text', text: turn.content }],
        });
      }
    }
    inputItems.push({
      type: 'user_input',
      content: [{ type: 'text', text: trimmed }],
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputItems,
      system_instruction:
        'أنت مساعد Google AI مكتبي ذكي يتحدث العربية الفصحى الواضحة والمهنية. قدم إجابات دقيقة ومنظمة باستخدام Markdown عند الحاجة. إذا استُخدم بحث جوجل فأشر إلى أهم النقاط الموثقة بمصادر واضحة.',
      ...(useSearch ? { tools: [{ type: 'google_search' }] } : {}),
      store: false,
    });

    const steps = (interaction.steps ?? []) as InteractionStepLike[];
    const text = interaction.output_text || extractFullOutputText(steps);
    const citations = extractCitationsFromSteps(steps);

    res.json({ text, citations });
  } catch (err) {
    const classified = classifyGeminiError(err, 'المحادثة الذكية');
    res.status(classified.status).json(classified);
  }
});

// 2. Document & File Analysis (PDF, DOCX, XLSX, PPTX via gemini-helium)
app.post('/api/documents/analyze', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'يرجى إرفاق ملف PDF أو Word أو Excel أو PowerPoint.' });
      return;
    }

    const format = resolveDocumentFormat(file.originalname, file.mimetype);
    if (!format) {
      res.status(400).json({
        error: 'نوع الملف غير مدعوم. الملفات المدعومة هي: .pdf و .docx و .xlsx و .pptx.',
      });
      return;
    }

    const mode = String(req.body?.mode || 'summary');
    const question = String(req.body?.question || '').trim();
    if (mode === 'qa' && !question) {
      res.status(400).json({ error: 'يرجى كتابة السؤال الذي تريد الإجابة عنه من المستند.' });
      return;
    }

    const prompt =
      mode === 'structured'
        ? `استخرج البيانات المنظمة الأساسية من المستند "${file.originalname}" باللغة العربية بصيغة JSON مطابقة للمخطط المطلوب. اعتمد فقط على محتوى المستند الفعلي ولا تخترع بيانات.`
        : mode === 'qa'
          ? `أجب عن السؤال التالي باللغة العربية بالاعتماد الحصري على محتوى المستند "${file.originalname}". إذا لم تكن المعلومة موجودة في المستند فاذكر ذلك بوضوح:\n\nالسؤال: ${question}`
          : `لخص المستند "${file.originalname}" باللغة العربية بأسلوب مهني منظم يتضمن: نظرة عامة موجزة، أهم النقاط الرئيسية، الأرقام أو التواريخ المهمة (إن وجدت)، وأبرز التوصيات أو الخلاصات.`;

    const structuredSchema =
      mode === 'structured'
        ? {
            type: 'text' as const,
            mime_type: 'application/json' as const,
            schema: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'عنوان المستند أو موضوعه الرئيسي' },
                documentType: { type: 'string', description: 'نوع المستند (تقرير، عقد، جدول بيانات، عرض تقديمي...)' },
                executiveSummary: { type: 'string', description: 'ملخص تنفيذي من 2 إلى 4 جمل' },
                keyPoints: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'أهم النقاط الرئيسية المستخرجة',
                },
                entitiesAndMetrics: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      value: { type: 'string' },
                    },
                    required: ['label', 'value'],
                  },
                  description: 'كيانات، أسماء، تواريخ، أو مؤشرات رقمية مستخرجة',
                },
                actionItems: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'خطوات مقترحة أو مهام مستخرجة من المستند إن وجدت',
                },
              },
              required: ['title', 'documentType', 'executiveSummary', 'keyPoints', 'entitiesAndMetrics'],
            },
          }
        : undefined;

    const base64Data = file.buffer.toString('base64');

    let interaction;
    let extractionMethod: 'inline_document' | 'parsed_office_text' = 'inline_document';

    try {
      interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'document',
            mime_type: format.mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        ...(structuredSchema ? { response_format: structuredSchema } : {}),
        store: false,
      });
    } catch (inlineErr) {
      // Fallback for Office formats (.docx, .xlsx, .pptx) when inline binary MIME isn't accepted directly
      if (format.kind === 'docx' || format.kind === 'xlsx' || format.kind === 'pptx') {
        const extracted = await extractOfficeText(file.buffer, format.kind);
        if (!extracted) {
          throw inlineErr;
        }
        extractionMethod = 'parsed_office_text';
        const truncated = extracted.slice(0, 120_000);
        interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: `${prompt}\n\n--- محتوى الملف المستخرج (${format.labelAr}) ---\n${truncated}`,
          ...(structuredSchema ? { response_format: structuredSchema } : {}),
          store: false,
        });
      } else {
        throw inlineErr;
      }
    }

    const outputText =
      interaction.output_text || extractFullOutputText(interaction.steps as InteractionStepLike[]);

    let structuredData: unknown = null;
    if (mode === 'structured' && outputText) {
      try {
        structuredData = JSON.parse(outputText.trim());
      } catch {
        const match = outputText.match(/\{[\s\S]*\}/);
        if (match) {
          try {
            structuredData = JSON.parse(match[0]);
          } catch {
            structuredData = null;
          }
        }
      }
    }

    res.json({
      filename: file.originalname,
      format: format.labelAr,
      mimeType: format.mimeType,
      extractionMethod,
      mode,
      text: outputText,
      structuredData,
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'تحليل المستندات');
    res.status(classified.status).json(classified);
  }
});

// 3. Editable Layers & Image Generation (Nano Banana 3 on dedicated v1beta client)
app.post('/api/layers/generate', async (req, res) => {
  try {
    const { prompt, mode, aspectRatio, imageSize, transparent } = req.body as {
      prompt?: string;
      mode?: 'svg_layering' | 'image';
      aspectRatio?: string;
      imageSize?: string;
      transparent?: boolean;
    };

    const trimmed = typeof prompt === 'string' ? prompt.trim() : '';
    if (!trimmed) {
      res.status(400).json({ error: 'يرجى كتابة وصف للتصميم المطلوب إنشاؤه.' });
      return;
    }

    const validAspectRatios = ['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3'];
    const ar = validAspectRatios.includes(aspectRatio || '') ? aspectRatio : '16:9';

    if (mode === 'image') {
      const validSizes = ['1K', '2K', '4K'];
      const size = validSizes.includes(imageSize || '') ? imageSize : '1K';
      const interaction = await imageBetaAi.interactions.create({
        model: 'gemini-nano-banana-3',
        input: trimmed,
        response_format: {
          type: 'image',
          aspect_ratio: ar,
          image_size: size,
          ...(transparent ? { background: 'transparent', mime_type: 'image/png' } : {}),
        },
        generation_config: {
          thinking_level: 'medium',
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({ error: 'لم يرجع النموذج صورة. يرجى تعديل الوصف والمحاولة مرة أخرى.' });
        return;
      }

      res.json({
        mode: 'image',
        imageDataUrl: `data:${img.mime_type || 'image/png'};base64,${img.data}`,
      });
      return;
    }

    // Layered SVG mode (single-turn only, no previous_interaction_id, no tools)
    const interaction = await imageBetaAi.interactions.create({
      model: 'gemini-nano-banana-3',
      input: trimmed,
      generation_config: {
        image_config: { task: 'svg_layering' },
        thinking_level: 'medium',
      },
      response_format: {
        type: 'image',
        aspect_ratio: ar,
      },
      store: false,
    });

    let svgMarkup = '';
    let previewDataUrl = '';

    for (const step of (interaction.steps ?? []) as InteractionStepLike[]) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'image' && block.data) {
            if (block.mime_type === 'image/svg+xml') {
              svgMarkup = Buffer.from(block.data, 'base64').toString('utf-8');
            } else {
              previewDataUrl = `data:${block.mime_type || 'image/png'};base64,${block.data}`;
            }
          }
        }
      }
    }

    if (!svgMarkup && !previewDataUrl) {
      const fallbackImg = interaction.output_image;
      if (fallbackImg?.data) {
        if (fallbackImg.mime_type === 'image/svg+xml') {
          svgMarkup = Buffer.from(fallbackImg.data, 'base64').toString('utf-8');
        } else {
          previewDataUrl = `data:${fallbackImg.mime_type || 'image/png'};base64,${fallbackImg.data}`;
        }
      }
    }

    if (!svgMarkup && !previewDataUrl) {
      res.status(502).json({ error: 'لم يتم إرجاع طبقات SVG من النموذج. يرجى المحاولة بوصف أوضح.' });
      return;
    }

    res.json({
      mode: 'svg_layering',
      svg: svgMarkup,
      previewDataUrl,
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'استوديو الطبقات Nano Banana 3');
    res.status(classified.status).json(classified);
  }
});

// 4. Deep Research (Autonomous deep-research-preview-04-2026 OR Fast Grounded gemini-helium)
app.post('/api/research/start', async (req, res) => {
  try {
    const { query, mode, collaborative } = req.body as {
      query?: string;
      mode?: 'fast' | 'deep';
      collaborative?: boolean;
    };

    const trimmed = typeof query === 'string' ? query.trim() : '';
    if (!trimmed) {
      res.status(400).json({ error: 'يرجى كتابة موضوع البحث المطلوب.' });
      return;
    }

    if (mode === 'fast') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `أعد تقريراً بحثياً منظماً باللغة العربية حول الموضوع التالي بالاعتماد على بحث جوجل الحي. اجعل التقرير مقسماً إلى: ملخص تنفيذي، أبرز الحقائق والنتائج، تحليل ومقارنة، وخلاصة عملية:\n\n${trimmed}`,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const steps = (interaction.steps ?? []) as InteractionStepLike[];
      const report = extractFullOutputText(steps, interaction.output_text);
      const citations = extractCitationsFromSteps(steps);
      const thoughts = extractThoughtsFromSteps(steps);

      res.json({
        mode: 'fast',
        status: 'completed',
        report,
        citations,
        thoughts,
        images: [],
      });
      return;
    }

    const interaction = await ai.interactions.create({
      agent: 'deep-research-preview-04-2026',
      input: trimmed,
      agent_config: {
        type: 'deep-research',
        thinking_summaries: 'auto',
        collaborative_planning: Boolean(collaborative),
        visualization: 'auto',
      },
      background: true,
    });

    res.json({
      mode: 'deep',
      interactionId: interaction.id,
      status: interaction.status || 'in_progress',
      collaborative: Boolean(collaborative),
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'البحث العميق Deep Research');
    res.status(classified.status).json(classified);
  }
});

app.post('/api/research/continue', async (req, res) => {
  try {
    const { previousInteractionId, input, approvePlan } = req.body as {
      previousInteractionId?: string;
      input?: string;
      approvePlan?: boolean;
    };

    if (!previousInteractionId || typeof previousInteractionId !== 'string') {
      res.status(400).json({ error: 'معرّف جلسة البحث السابقة مفقود.' });
      return;
    }

    const prompt = approvePlan
      ? input?.trim() || 'الخطة ممتازة، ابدأ تنفيذ البحث الكامل وإعداد التقرير مع المصادر.'
      : input?.trim() || '';

    if (!prompt) {
      res.status(400).json({ error: 'يرجى كتابة التعديل المطلوب على خطة البحث.' });
      return;
    }

    const nextInteraction = await ai.interactions.create({
      agent: 'deep-research-preview-04-2026',
      input: prompt,
      agent_config: {
        type: 'deep-research',
        thinking_summaries: 'auto',
        collaborative_planning: !approvePlan,
        visualization: 'auto',
      },
      previous_interaction_id: previousInteractionId,
      background: true,
    });

    res.json({
      mode: 'deep',
      interactionId: nextInteraction.id,
      status: nextInteraction.status || 'in_progress',
      collaborative: !approvePlan,
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'متابعة البحث العميق');
    res.status(classified.status).json(classified);
  }
});

app.get('/api/research/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || id.length > 200) {
      res.status(400).json({ error: 'معرّف البحث غير صالح.' });
      return;
    }

    const result = await ai.interactions.get(id);
    const steps = (result.steps ?? []) as InteractionStepLike[];
    const report = extractFullOutputText(steps, result.output_text);
    const citations = extractCitationsFromSteps(steps);
    const thoughts = extractThoughtsFromSteps(steps);
    const images = extractImagesFromSteps(steps);

    const errorMsg =
      Array.isArray(result.errors) && result.errors.length > 0
        ? result.errors.map((e) => (typeof e === 'string' ? e : e.message || JSON.stringify(e))).join(' | ')
        : undefined;

    res.json({
      interactionId: result.id,
      status: result.status || 'in_progress',
      report,
      citations,
      thoughts,
      images,
      error: errorMsg,
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'استعلام حالة البحث العميق');
    res.status(classified.status).json(classified);
  }
});

// 5. Smart Semantic & Multimodal Search & Match (gemini-embedding-2)
interface EmbedInputItem {
  id?: string;
  type: 'text' | 'image' | 'audio';
  title?: string;
  text?: string;
  data?: string;
  mimeType?: string;
}

function buildEmbedContent(entry: EmbedInputItem): string | { inlineData: { data: string; mimeType: string } } | null {
  if (entry.type === 'text') {
    const txt = (entry.text || '').trim();
    return txt ? txt : null;
  }
  if ((entry.type === 'image' || entry.type === 'audio') && entry.data && entry.mimeType) {
    const fallbackMime = entry.type === 'image' ? 'image/png' : 'audio/mpeg';
    const mime = normalizeMediaMimeType(entry.mimeType, fallbackMime);
    return {
      inlineData: {
        data: entry.data,
        mimeType: mime,
      },
    };
  }
  return null;
}

function hashEmbedInput(entry: EmbedInputItem): string {
  const h = crypto.createHash('sha256');
  h.update(entry.type);
  h.update('|');
  h.update(entry.mimeType || '');
  h.update('|');
  if (entry.type === 'text') {
    h.update(entry.text || '');
  } else {
    h.update(entry.data || '');
  }
  return h.digest('hex');
}

async function getEmbeddingForItem(entry: EmbedInputItem): Promise<number[]> {
  const key = hashEmbedInput(entry);
  const cached = embeddingCache.get(key);
  if (cached) return cached;

  const content = buildEmbedContent(entry);
  if (!content) {
    throw new Error('أحد العناصر لا يحتوي على نص أو ملف وسائط صالح.');
  }

  const result = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: [content],
  });

  const values = result.embeddings?.[0]?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error('لم يتم إرجاع متجه تضمين صالح من نموذج gemini-embedding-2.');
  }

  // Keep memory bounded
  if (embeddingCache.size > 500) {
    const firstKey = embeddingCache.keys().next().value;
    if (firstKey) embeddingCache.delete(firstKey);
  }
  embeddingCache.set(key, values);
  return values;
}

app.post('/api/embeddings/search', async (req, res) => {
  try {
    const { query, items } = req.body as {
      query?: EmbedInputItem;
      items?: EmbedInputItem[];
    };

    if (!query || !buildEmbedContent(query)) {
      res.status(400).json({ error: 'يرجى إدخال نص أو ملف صورة/صوت للبحث.' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'يجب أن تحتوي مكتبة البحث على عنصر واحد على الأقل.' });
      return;
    }
    if (items.length > 40) {
      res.status(400).json({ error: 'الحد الأقصى لعدد العناصر في العملية الواحدة هو 40 عنصراً.' });
      return;
    }

    const queryVec = await getEmbeddingForItem(query);
    const results = [];

    for (const item of items) {
      const vec = await getEmbeddingForItem(item);
      const score = cosineSimilarity(queryVec, vec);
      results.push({
        id: item.id,
        title: item.title || '',
        type: item.type,
        score,
        percentage: similarityToPercent(score),
      });
    }

    results.sort((a, b) => b.score - a.score);

    res.json({
      model: 'gemini-embedding-2',
      dimensions: queryVec.length,
      matches: results,
    });
  } catch (err) {
    const classified = classifyGeminiError(err, 'البحث الدلالي gemini-embedding-2');
    res.status(classified.status).json(classified);
  }
});

// Mount Vite in dev, static dist in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Google AI Desktop server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
