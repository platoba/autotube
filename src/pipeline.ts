import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { cfg, PROJECT_ROOT } from './config.js';
import type { Product, PipelineJob, VideoTemplate } from './types.js';
import { generateScript } from './scripts/generator.js';
import { generateTTS } from './tts/edge-tts.js';
import { composeVideo } from './video/composer.js';
import { generateThumbnail } from './video/thumbnail.js';
import { uploadToYouTube } from './upload/youtube.js';
import { fetchHighCommissionDeals, getDemoProducts } from './data/sources.js';

const LOG_PATH = resolve(cfg.outputDir, 'pipeline-log.json');

function loadLog(): PipelineJob[] {
  if (existsSync(LOG_PATH)) {
    return JSON.parse(readFileSync(LOG_PATH, 'utf-8'));
  }
  return [];
}

function saveLog(jobs: PipelineJob[]) {
  writeFileSync(LOG_PATH, JSON.stringify(jobs, null, 2));
}

/**
 * Run the full pipeline for a set of products.
 * Steps: Script → TTS → Video → Thumbnail → (optional) Upload
 */
async function runPipeline(
  products: Product[],
  template: VideoTemplate = 'deal',
  options: { upload?: boolean; batchSize?: number } = {},
): Promise<PipelineJob[]> {
  const { upload = false, batchSize = 3 } = options;
  const log = loadLog();
  const jobs: PipelineJob[] = [];

  // Group products into batches for multi-product videos
  const batches: Product[][] = [];
  for (let i = 0; i < products.length; i += batchSize) {
    batches.push(products.slice(i, i + batchSize));
  }

  console.log(`\n🎬 S3 YouTube Auto Pipeline`);
  console.log(`  Products: ${products.length} | Batches: ${batches.length} | Template: ${template}`);
  console.log('─'.repeat(60));

  for (let bi = 0; bi < batches.length; bi++) {
    const batch = batches[bi];
    const jobId = `job-${Date.now()}-${bi}`;
    const jobDir = resolve(cfg.outputDir, jobId);
    mkdirSync(jobDir, { recursive: true });

    const job: PipelineJob = {
      id: jobId,
      product: batch[0],
      status: 'pending',
      startedAt: new Date().toISOString(),
    };

    console.log(`\n📦 Batch ${bi + 1}/${batches.length}: ${batch.map(p => p.name).join(', ')}`);

    try {
      // Step 1: Generate script
      job.status = 'scripting';
      console.log('\n[1/4] Generating script...');
      const script = await generateScript(batch, template);
      const scriptPath = resolve(jobDir, 'script.json');
      writeFileSync(scriptPath, JSON.stringify(script, null, 2));
      job.scriptPath = scriptPath;
      console.log(`  ✓ Script: "${script.title}"`);

      // Step 2: TTS
      job.status = 'tts';
      console.log('\n[2/4] Generating voiceover...');
      const audioPath = resolve(jobDir, 'voiceover.mp3');
      await generateTTS(script.fullText, audioPath);
      job.audioPath = audioPath;

      // Step 3: Compose video
      job.status = 'composing';
      console.log('\n[3/4] Composing video...');
      const videoPath = resolve(jobDir, 'video.mp4');
      await composeVideo(script, batch, audioPath, videoPath, jobDir);
      job.videoPath = videoPath;

      // Generate thumbnail
      const thumbPath = resolve(jobDir, 'thumbnail.jpg');
      await generateThumbnail(batch[0], script.title, thumbPath, jobDir);
      job.thumbnailPath = thumbPath;

      // Step 4: Upload (optional)
      if (upload && cfg.ytClientId) {
        job.status = 'uploading';
        console.log('\n[4/4] Uploading to YouTube...');
        const videoId = await uploadToYouTube({
          title: script.title,
          description: script.description,
          tags: script.tags,
          videoPath,
          thumbnailPath: thumbPath,
          privacyStatus: 'private', // Safe default for MVP
        });
        job.youtubeId = videoId;
      } else {
        console.log('\n[4/4] Upload skipped (no YouTube credentials or --upload flag)');
      }

      job.status = 'done';
      job.completedAt = new Date().toISOString();
      console.log(`\n✅ Job ${jobId} complete!`);

    } catch (e: any) {
      job.status = 'error';
      job.error = e.message || String(e);
      job.completedAt = new Date().toISOString();
      console.error(`\n❌ Job ${jobId} failed: ${job.error}`);
    }

    jobs.push(job);
    log.push(job);
    saveLog(log);
  }

  // Summary
  console.log('\n' + '═'.repeat(60));
  console.log('📊 Pipeline Summary');
  const done = jobs.filter(j => j.status === 'done').length;
  const failed = jobs.filter(j => j.status === 'error').length;
  console.log(`  ✅ Success: ${done} | ❌ Failed: ${failed} | Total: ${jobs.length}`);
  jobs.forEach(j => {
    const icon = j.status === 'done' ? '✅' : '❌';
    console.log(`  ${icon} ${j.id}: ${j.product.name} → ${j.status}${j.youtubeId ? ` (${j.youtubeId})` : ''}`);
  });

  return jobs;
}

// ─── CLI Entry Point ───────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const isBatch = args.includes('--batch');
  const doUpload = args.includes('--upload');
  const useDemo = args.includes('--demo');
  const template = (args.find(a => a.startsWith('--template='))?.split('=')[1] || 'deal') as VideoTemplate;

  let products: Product[];

  if (useDemo) {
    console.log('→ Using demo products');
    products = getDemoProducts();
  } else {
    console.log('→ Fetching live deals...');
    products = await fetchHighCommissionDeals();
    if (products.length === 0) {
      console.log('→ No live deals found, falling back to demo products');
      products = getDemoProducts();
    }
  }

  if (!isBatch) {
    // Single video: top 3 products
    products = products.slice(0, 3);
  }

  await runPipeline(products, template, {
    upload: doUpload,
    batchSize: isBatch ? 3 : products.length,
  });
}

main().catch(e => {
  console.error('Pipeline fatal error:', e);
  process.exit(1);
});
