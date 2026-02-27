import type { Product, VideoScript, VideoTemplate, ScriptSegment } from '../types.js';
import { cfg } from '../config.js';
import {
  hooks, intros, ctas, outros, segmentGenerators,
  buildTitle, buildDescription, buildTags, generateDisplayText,
} from './templates.js';

/**
 * Try LLM-based generation, fall back to template.
 */
async function tryLLM(prompt: string): Promise<string | null> {
  try {
    const res = await fetch(cfg.llmApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: cfg.llmModel,
        prompt,
        stream: false,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json() as { response?: string };
    return data.response?.trim() || null;
  } catch {
    return null;
  }
}

function buildLLMPrompt(template: VideoTemplate, products: Product[]): string {
  const productList = products.map((p, i) =>
    `${i + 1}. ${p.brand} ${p.name} — $${p.price} (was $${p.originalPrice || p.price}), features: ${p.features.join(', ')}${p.couponCode ? `, coupon: ${p.couponCode}` : ''}`
  ).join('\n');

  return `You are a YouTube script writer for a deals/review channel. Write a natural, engaging video script.

Template type: ${template}
Products:
${productList}

Requirements:
- Hook (attention-grabbing first sentence)
- Brief intro
- One segment per product (30-60 seconds each)
- Call to action (subscribe + check links)
- Outro
- Tone: friendly, enthusiastic but not fake
- Total length: ${products.length * 45 + 30} seconds of speech

Output format (plain text, sections separated by ---):
HOOK: ...
INTRO: ...
SEGMENT 1: ...
SEGMENT 2: ...
CTA: ...
OUTRO: ...`;
}

function parseLLMScript(raw: string, products: Product[]): Partial<VideoScript> | null {
  try {
    const sections: Record<string, string> = {};
    const lines = raw.split('\n');
    let currentKey = '';
    for (const line of lines) {
      const match = line.match(/^(HOOK|INTRO|SEGMENT \d+|CTA|OUTRO):\s*(.*)/i);
      if (match) {
        currentKey = match[1].toUpperCase();
        sections[currentKey] = match[2];
      } else if (currentKey && line.trim()) {
        sections[currentKey] += ' ' + line.trim();
      }
    }
    if (!sections['HOOK']) return null;

    const segments: ScriptSegment[] = products.map((p, i) => ({
      productName: p.name,
      narration: sections[`SEGMENT ${i + 1}`] || '',
      displayText: generateDisplayText(p),
    }));

    return {
      hook: sections['HOOK'],
      intro: sections['INTRO'] || '',
      segments,
      cta: sections['CTA'] || '',
      outro: sections['OUTRO'] || '',
    };
  } catch {
    return null;
  }
}

/**
 * Generate a video script for given products.
 * Tries LLM first, falls back to template-based generation.
 */
export async function generateScript(
  products: Product[],
  template: VideoTemplate = 'deal'
): Promise<VideoScript> {
  // Try LLM
  const prompt = buildLLMPrompt(template, products);
  const llmResult = await tryLLM(prompt);
  let partial: Partial<VideoScript> | null = null;
  if (llmResult) {
    partial = parseLLMScript(llmResult, products);
    if (partial) console.log('  ✓ LLM script generated');
  }

  // Fallback to template
  if (!partial) {
    console.log('  → Using template-based script (LLM unavailable or failed)');
    partial = {
      hook: hooks[template](products[0]),
      intro: intros[template],
      segments: products.map(p => ({
        productName: p.name,
        narration: segmentGenerators[template](p),
        displayText: generateDisplayText(p),
      })),
      cta: ctas[template],
      outro: outros[template],
    };
  }

  const fullText = [
    partial.hook,
    partial.intro,
    ...partial.segments!.map(s => s.narration),
    partial.cta,
    partial.outro,
  ].filter(Boolean).join('\n\n');

  return {
    title: buildTitle(template, products),
    description: buildDescription(products),
    tags: buildTags(products),
    hook: partial.hook!,
    intro: partial.intro!,
    segments: partial.segments!,
    cta: partial.cta!,
    outro: partial.outro!,
    fullText,
  };
}
