import type { Product } from '../types.js';
import { cfg } from '../config.js';

interface PartnerMaticCoupon {
  id: string;
  store_name: string;
  title: string;
  description: string;
  code?: string;
  url: string;
  image_url?: string;
  category?: string;
  commission_rate?: number;
  original_price?: number;
  sale_price?: number;
}

interface LinkHaiTaoProduct {
  id: string;
  name: string;
  brand: string;
  price: number;
  original_price?: number;
  commission: number;
  image: string;
  link: string;
  coupon?: string;
  category?: string;
}

/**
 * Fetch deals from PartnerMatic API.
 */
export async function fetchPartnerMatic(): Promise<Product[]> {
  console.log('→ Fetching from PartnerMatic...');
  try {
    const res = await fetch('https://api.partnermatic.com/api/coupon', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cfg.partnermaticToken}`,
      },
      body: JSON.stringify({ limit: 50 }),
    });

    if (!res.ok) {
      console.log(`  ⚠ PartnerMatic API returned ${res.status}`);
      return [];
    }

    const data = await res.json() as { data?: PartnerMaticCoupon[] };
    const coupons = data.data || [];
    console.log(`  ✓ Got ${coupons.length} coupons from PartnerMatic`);

    return coupons
      .filter(c => c.image_url && c.sale_price)
      .map(c => ({
        id: `pm-${c.id}`,
        name: c.title,
        brand: c.store_name,
        price: c.sale_price || 0,
        originalPrice: c.original_price,
        currency: 'USD',
        commissionRate: c.commission_rate || 0,
        couponCode: c.code,
        imageUrl: c.image_url!,
        productUrl: c.url,
        affiliateUrl: c.url,
        category: c.category || 'General',
        features: c.description ? [c.description] : [],
        source: 'partnermatic' as const,
      }));
  } catch (e) {
    console.log(`  ⚠ PartnerMatic fetch failed: ${e}`);
    return [];
  }
}

/**
 * Fetch deals from LinkHaiTao API.
 */
export async function fetchLinkHaiTao(): Promise<Product[]> {
  console.log('→ Fetching from LinkHaiTao...');
  try {
    const res = await fetch('https://api.linkhaito.com/api/v1/products', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${cfg.linkhaitoToken}`,
      },
    });

    if (!res.ok) {
      console.log(`  ⚠ LinkHaiTao API returned ${res.status}`);
      return [];
    }

    const data = await res.json() as { products?: LinkHaiTaoProduct[] };
    const products = data.products || [];
    console.log(`  ✓ Got ${products.length} products from LinkHaiTao`);

    return products
      .filter(p => p.image && p.price > 0)
      .map(p => ({
        id: `lht-${p.id}`,
        name: p.name,
        brand: p.brand,
        price: p.price,
        originalPrice: p.original_price,
        currency: 'USD',
        commissionRate: p.commission,
        couponCode: p.coupon,
        imageUrl: p.image,
        productUrl: p.link,
        affiliateUrl: p.link,
        category: p.category || 'General',
        features: [],
        source: 'linkhaito' as const,
      }));
  } catch (e) {
    console.log(`  ⚠ LinkHaiTao fetch failed: ${e}`);
    return [];
  }
}

/**
 * Fetch and filter high-commission products from all sources.
 * Criteria: commission > 5%, has image, known brands preferred.
 */
export async function fetchHighCommissionDeals(minCommission = 5): Promise<Product[]> {
  const [pm, lht] = await Promise.all([
    fetchPartnerMatic(),
    fetchLinkHaiTao(),
  ]);

  const all = [...pm, ...lht];
  console.log(`→ Total products fetched: ${all.length}`);

  // Filter by commission rate
  const filtered = all.filter(p => p.commissionRate >= minCommission);
  console.log(`→ After commission filter (>=${minCommission}%): ${filtered.length}`);

  // Sort: higher commission first, then by brand recognition (simple heuristic: longer brand name)
  filtered.sort((a, b) => b.commissionRate - a.commissionRate);

  return filtered;
}

/** Demo/test products for development */
export function getDemoProducts(): Product[] {
  return [
    {
      id: 'demo-1',
      name: 'Wireless Noise Cancelling Headphones',
      brand: 'Sony',
      price: 248.00,
      originalPrice: 349.99,
      currency: 'USD',
      commissionRate: 8,
      couponCode: 'SAVE20',
      imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
      productUrl: 'https://example.com/sony-headphones',
      affiliateUrl: 'https://example.com/aff/sony-headphones',
      category: 'Electronics',
      features: ['Active Noise Cancelling', '30-hour battery life', 'Hi-Res Audio'],
      source: 'partnermatic',
    },
    {
      id: 'demo-2',
      name: 'Robot Vacuum Cleaner S8 Pro',
      brand: 'Roborock',
      price: 599.99,
      originalPrice: 799.99,
      currency: 'USD',
      commissionRate: 12,
      imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800',
      productUrl: 'https://example.com/roborock-s8',
      affiliateUrl: 'https://example.com/aff/roborock-s8',
      category: 'Home',
      features: ['LiDAR Navigation', 'Auto Mop Washing', '6000Pa Suction'],
      source: 'partnermatic',
    },
    {
      id: 'demo-3',
      name: 'Portable Power Station 1000W',
      brand: 'EcoFlow',
      price: 699.00,
      originalPrice: 999.00,
      currency: 'USD',
      commissionRate: 10,
      couponCode: 'ECO100',
      imageUrl: 'https://images.unsplash.com/photo-1609592424117-6fc856e1b1b5?w=800',
      productUrl: 'https://example.com/ecoflow-1000',
      affiliateUrl: 'https://example.com/aff/ecoflow-1000',
      category: 'Outdoors',
      features: ['1024Wh Capacity', 'Fast Charging', 'Solar Compatible'],
      source: 'linkhaito',
    },
  ];
}

// CLI: run directly to test data fetching
if (process.argv[1]?.endsWith('sources.ts') || process.argv[1]?.endsWith('sources.js')) {
  const deals = await fetchHighCommissionDeals();
  if (deals.length === 0) {
    console.log('\n→ No live deals found, showing demo products:');
    const demo = getDemoProducts();
    demo.forEach(p => console.log(`  ${p.brand} ${p.name} — $${p.price} (${p.commissionRate}%)`));
  } else {
    deals.slice(0, 10).forEach(p =>
      console.log(`  ${p.brand} ${p.name} — $${p.price} (${p.commissionRate}% commission)`)
    );
  }
}
