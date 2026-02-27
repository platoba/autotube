import type { Product, VideoTemplate } from '../types.js';

/** Template-based script generation (no LLM needed) */

const CHANNEL_NAME = 'Smart Deals Daily';

const hooks: Record<VideoTemplate, (p: Product) => string> = {
  deal: (p) => `Stop scrolling! ${p.brand} just dropped an insane deal you don't want to miss.`,
  review: (p) => `Is the ${p.name} actually worth it? Let's find out in 60 seconds.`,
  'coupon-roundup': () => `I found the best coupon codes this week. Let's save you some money.`,
};

const intros: Record<VideoTemplate, string> = {
  deal: `Welcome back to ${CHANNEL_NAME}, where we find the best deals so you don't have to.`,
  review: `Hey, welcome to ${CHANNEL_NAME}. Quick, honest reviews — no fluff.`,
  'coupon-roundup': `Welcome to ${CHANNEL_NAME}. Every week, we round up working coupon codes.`,
};

function formatPrice(p: Product): string {
  const sym = p.currency === 'USD' ? '$' : p.currency;
  const current = `${sym}${p.price.toFixed(2)}`;
  if (p.originalPrice && p.originalPrice > p.price) {
    const pct = Math.round((1 - p.price / p.originalPrice) * 100);
    return `${current} (was ${sym}${p.originalPrice.toFixed(2)} — that's ${pct}% off!)`;
  }
  return current;
}

function dealSegment(p: Product): string {
  const lines = [
    `Next up, the ${p.name} by ${p.brand}.`,
    `Right now it's going for ${formatPrice(p)}.`,
  ];
  if (p.features.length > 0) {
    lines.push(`Here's what makes it stand out: ${p.features.slice(0, 3).join(', ')}.`);
  }
  if (p.couponCode) {
    lines.push(`Use code ${p.couponCode} at checkout for an extra discount.`);
  }
  lines.push(`I'll leave the link in the description below.`);
  return lines.join(' ');
}

function reviewSegment(p: Product): string {
  const lines = [
    `The ${p.name} from ${p.brand} is priced at ${formatPrice(p)}.`,
    p.features.length > 0
      ? `Key features include: ${p.features.join(', ')}.`
      : `It's a solid option in the ${p.category} category.`,
    `Overall, if you're looking for a reliable ${p.category.toLowerCase()} product, this one's worth checking out.`,
    `Link in the description.`,
  ];
  return lines.join(' ');
}

function couponSegment(p: Product): string {
  if (!p.couponCode) {
    return `${p.brand} ${p.name} — currently ${formatPrice(p)}. Link below.`;
  }
  return `${p.brand} ${p.name} — use code ${p.couponCode} to get it for ${formatPrice(p)}. Link below.`;
}

const segmentGenerators: Record<VideoTemplate, (p: Product) => string> = {
  deal: dealSegment,
  review: reviewSegment,
  'coupon-roundup': couponSegment,
};

const ctas: Record<VideoTemplate, string> = {
  deal: `If any of these deals caught your eye, check the links in the description. And smash that subscribe button so you never miss a deal.`,
  review: `If this review helped, give it a thumbs up and subscribe for more quick reviews.`,
  'coupon-roundup': `All codes and links are in the description. Subscribe and hit the bell so you get next week's codes first.`,
};

const outros: Record<VideoTemplate, string> = {
  deal: `Thanks for watching ${CHANNEL_NAME}. See you in the next one!`,
  review: `That's it for today. See you in the next review!`,
  'coupon-roundup': `Happy saving! See you next week.`,
};

export function buildTitle(template: VideoTemplate, products: Product[]): string {
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  switch (template) {
    case 'deal':
      return products.length === 1
        ? `🔥 ${products[0].brand} ${products[0].name} — INSANE Deal! ${today}`
        : `🔥 Top ${products.length} Deals You Can't Miss — ${today}`;
    case 'review':
      return `${products[0].name} Review — Worth It in 2026?`;
    case 'coupon-roundup':
      return `💰 Best Coupon Codes This Week — ${today}`;
  }
}

export function buildDescription(products: Product[]): string {
  const lines = [
    `🔗 Product Links (affiliate):`,
    ...products.map((p, i) => `${i + 1}. ${p.name} — ${p.affiliateUrl}`),
    '',
    `⚠️ Some links are affiliate links. We may earn a small commission at no extra cost to you.`,
    '',
    `#deals #coupons #savemoney #bestdeals`,
  ];
  return lines.join('\n');
}

export function buildTags(products: Product[]): string[] {
  const base = ['deals', 'coupons', 'save money', 'best deals', 'discount', 'shopping'];
  const brandTags = [...new Set(products.map(p => p.brand.toLowerCase()))];
  const catTags = [...new Set(products.map(p => p.category.toLowerCase()))];
  return [...base, ...brandTags, ...catTags].slice(0, 30);
}

export function generateDisplayText(p: Product): string {
  const price = p.currency === 'USD' ? `$${p.price.toFixed(2)}` : `${p.currency} ${p.price.toFixed(2)}`;
  return p.couponCode
    ? `${p.name} — ${price} | Code: ${p.couponCode}`
    : `${p.name} — ${price}`;
}

export { hooks, intros, ctas, outros, segmentGenerators, CHANNEL_NAME };
