import sharp from 'sharp';
import { existsSync } from 'fs';
import { resolve } from 'path';
import type { Product } from '../types.js';
import { cfg } from '../config.js';

/**
 * Generate a YouTube thumbnail (1280x720) with:
 * - Product image as background (blurred)
 * - Product image centered
 * - Big title text
 * - Price tag
 */
export async function generateThumbnail(
  product: Product,
  title: string,
  outputPath: string,
  jobDir: string,
): Promise<string> {
  console.log('  → Generating thumbnail...');

  const W = 1280;
  const H = 720;

  // Try to use downloaded product image
  const imgPath = resolve(jobDir, 'images', 'product_0.jpg');
  let productImg: Buffer;

  if (existsSync(imgPath)) {
    productImg = await sharp(imgPath)
      .resize(500, 500, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
  } else {
    // Placeholder
    productImg = await sharp({
      create: { width: 500, height: 500, channels: 4, background: { r: 100, g: 100, b: 200, alpha: 255 } },
    }).png().toBuffer();
  }

  // Price text
  const priceStr = product.currency === 'USD' ? `$${product.price.toFixed(2)}` : `${product.currency}${product.price}`;
  const discount = product.originalPrice
    ? `${Math.round((1 - product.price / product.originalPrice) * 100)}% OFF`
    : '';

  // Truncate title for thumbnail
  const shortTitle = title.length > 40 ? title.slice(0, 37) + '...' : title;

  // Build SVG overlay
  const svg = `
    <svg width="${W}" height="${H}">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#1a1a2e"/>
          <stop offset="100%" style="stop-color:#16213e"/>
        </linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#bg)"/>
      
      <!-- Title -->
      <text x="${W / 2}" y="100" text-anchor="middle" font-family="Arial Black, sans-serif" 
            font-size="52" font-weight="bold" fill="white">
        ${escapeXml(shortTitle)}
      </text>
      
      <!-- Price tag -->
      <rect x="${W - 320}" y="${H - 140}" width="280" height="80" rx="12" fill="#e94560"/>
      <text x="${W - 180}" y="${H - 88}" text-anchor="middle" font-family="Arial Black, sans-serif" 
            font-size="44" font-weight="bold" fill="white">
        ${escapeXml(priceStr)}
      </text>
      
      ${discount ? `
      <!-- Discount badge -->
      <rect x="30" y="30" width="220" height="70" rx="12" fill="#f5a623"/>
      <text x="140" y="78" text-anchor="middle" font-family="Arial Black, sans-serif" 
            font-size="38" font-weight="bold" fill="white">
        ${escapeXml(discount)}
      </text>
      ` : ''}
    </svg>`;

  // Compose: gradient background + product image + text overlay
  await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 26, g: 26, b: 46, alpha: 255 } },
  })
    .composite([
      { input: productImg, gravity: 'centre', top: 140 },
      { input: Buffer.from(svg), gravity: 'northwest' },
    ])
    .jpeg({ quality: 90 })
    .toFile(outputPath);

  console.log(`  ✓ Thumbnail saved: ${outputPath}`);
  return outputPath;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
