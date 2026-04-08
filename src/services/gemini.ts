import { loadConfig } from '../config.js';
import { withRetry } from '../utils/retry.js';
import { extractJson, safeJsonParse } from '../utils/helpers.js';
import logger from '../utils/logger.js';
import type { BrandVoice, CaptionSet } from '../types.js';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MODEL = 'gemini-2.0-flash';

/**
 * Generate platform-specific captions from a photo using Gemini vision
 */
export async function generateCaptions(params: {
  photoBase64: string;
  mimeType: string;
  brandVoice: BrandVoice;
  platforms: string[];
}): Promise<CaptionSet> {
  const config = loadConfig();
  const { photoBase64, mimeType, brandVoice, platforms } = params;

  const languageMap: Record<string, string> = {
    en: 'English',
    es: 'Spanish',
    both: 'bilingual English and Spanish (include both languages naturally)',
  };

  const languageInstruction = languageMap[brandVoice.language] || 'English';

  const hashtagContext = brandVoice.hashtag_sets.length > 0
    ? `\nPreferred hashtag groups: ${brandVoice.hashtag_sets.map((set) => set.join(' ')).join(' | ')}`
    : '';

  const exampleContext = brandVoice.example_posts.length > 0
    ? `\nExample posts for reference tone:\n${brandVoice.example_posts.map((p, i) => `${i + 1}. "${p}"`).join('\n')}`
    : '';

  const keywordContext = brandVoice.keywords.length > 0
    ? `\nIndustry keywords to naturally include: ${brandVoice.keywords.join(', ')}`
    : '';

  const customContext = brandVoice.custom_instructions
    ? `\nAdditional instructions: ${brandVoice.custom_instructions}`
    : '';

  const platformSpecs = platforms.map((p) => {
    switch (p) {
      case 'instagram': return '- Instagram: Up to 2200 characters. Engaging, visual description. Include up to 30 relevant hashtags.';
      case 'facebook': return '- Facebook: Narrative style, 1-3 short paragraphs. Conversational. No hashtags or minimal.';
      case 'twitter': return '- Twitter/X: Maximum 280 characters including any hashtags. Punchy, concise.';
      default: return `- ${p}: Standard social media post.`;
    }
  }).join('\n');

  const systemPrompt = `You are a social media copywriter for a ${brandVoice.industry || 'business'} targeting ${brandVoice.audience || 'general audience'}.

Tone: ${brandVoice.tone}
Language: Write in ${languageInstruction}
${hashtagContext}${exampleContext}${keywordContext}${customContext}

Look at the provided photo and create platform-specific captions.

Platform requirements:
${platformSpecs}

Respond ONLY with valid JSON in this exact format (include only the platforms requested):
{
  ${platforms.includes('instagram') ? '"instagram": { "caption": "...", "hashtags": ["#tag1", "#tag2"] },' : ''}
  ${platforms.includes('facebook') ? '"facebook": { "caption": "..." },' : ''}
  ${platforms.includes('twitter') ? '"twitter": { "caption": "..." }' : ''}
}`;

  return withRetry(async () => {
    const url = `${GEMINI_BASE}/models/${MODEL}:generateContent?key=${config.gemini.apiKey}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: systemPrompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: photoBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Gemini API failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const candidates = data['candidates'] as Array<Record<string, unknown>> | undefined;
    const content = candidates?.[0]?.['content'] as Record<string, unknown> | undefined;
    const parts = content?.['parts'] as Array<Record<string, string>> | undefined;
    const text: string = parts?.[0]?.['text'] || '';

    if (!text) {
      throw new Error('Gemini returned empty response');
    }

    const jsonStr = extractJson(text);
    const captions = safeJsonParse<CaptionSet>(jsonStr);

    if (!captions) {
      throw new Error(`Failed to parse Gemini response as JSON: ${text.substring(0, 200)}`);
    }

    logger.info({ platforms }, 'Captions generated via Gemini');
    return captions;
  }, { label: 'gemini-captions', maxAttempts: 3 });
}

/**
 * Generate text insights using Gemini (no image)
 */
export async function generateInsights(prompt: string): Promise<string> {
  const config = loadConfig();

  return withRetry(async () => {
    const url = `${GEMINI_BASE}/models/${MODEL}:generateContent?key=${config.gemini.apiKey}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1024,
        },
      }),
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Gemini insights failed (${res.status}): ${error}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const candidates = data['candidates'] as Array<Record<string, unknown>> | undefined;
    const content = candidates?.[0]?.['content'] as Record<string, unknown> | undefined;
    const parts = content?.['parts'] as Array<Record<string, string>> | undefined;
    const text: string = parts?.[0]?.['text'] || '';

    if (!text) {
      throw new Error('Gemini returned empty insights');
    }

    logger.info('Insights generated via Gemini');
    return text;
  }, { label: 'gemini-insights', maxAttempts: 2 });
}
