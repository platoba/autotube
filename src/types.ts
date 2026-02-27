/** Product data from affiliate networks */
export interface Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  originalPrice?: number;
  currency: string;
  commissionRate: number;
  couponCode?: string;
  imageUrl: string;
  productUrl: string;
  affiliateUrl: string;
  category: string;
  features: string[];
  source: 'partnermatic' | 'linkhaito';
}

/** Generated video script */
export interface VideoScript {
  title: string;
  description: string;
  tags: string[];
  hook: string;           // Opening hook (first 5 seconds)
  intro: string;          // Channel intro
  segments: ScriptSegment[];
  cta: string;            // Call to action
  outro: string;          // Closing
  fullText: string;       // Combined narration text
}

export interface ScriptSegment {
  productName: string;
  narration: string;
  displayText: string;    // On-screen text overlay
  duration?: number;      // Estimated seconds
}

/** Pipeline job status */
export interface PipelineJob {
  id: string;
  product: Product;
  status: 'pending' | 'scripting' | 'tts' | 'composing' | 'uploading' | 'done' | 'error';
  scriptPath?: string;
  audioPath?: string;
  videoPath?: string;
  thumbnailPath?: string;
  youtubeId?: string;
  error?: string;
  startedAt: string;
  completedAt?: string;
}

export type VideoTemplate = 'deal' | 'review' | 'coupon-roundup';
