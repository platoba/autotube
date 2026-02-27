import { execFile } from 'child_process';
import { promisify } from 'util';
import { existsSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import { cfg } from '../config.js';
import type { VideoScript, Product } from '../types.js';

const exec = promisify(execFile);

/**
 * Download product image to local path.
 */
async function downloadImage(url: string, dest: string): Promise<void> {
  if (existsSync(dest)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download image: ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const { writeFile } = await import('fs/promises');
  await writeFile(dest, buf);
}

/**
 * Get audio duration in seconds using ffprobe.
 */
async function getAudioDuration(audioPath: string): Promise<number> {
  const { stdout } = await exec('ffprobe', [
    '-v', 'quiet',
    '-show_entries', 'format=duration',
    '-of', 'csv=p=0',
    audioPath,
  ]);
  return parseFloat(stdout.trim());
}

/**
 * Compose a video from product images + audio + subtitles.
 * Uses Ken Burns (slow zoom) effect on images, bottom subtitles.
 */
export async function composeVideo(
  script: VideoScript,
  products: Product[],
  audioPath: string,
  outputPath: string,
  jobDir: string,
): Promise<string> {
  console.log('  → Composing video with FFmpeg...');

  const W = cfg.videoWidth;
  const H = cfg.videoHeight;
  const duration = await getAudioDuration(audioPath);

  // Download product images
  const imgDir = resolve(jobDir, 'images');
  mkdirSync(imgDir, { recursive: true });

  const imagePaths: string[] = [];
  for (let i = 0; i < products.length; i++) {
    const imgPath = resolve(imgDir, `product_${i}.jpg`);
    try {
      await downloadImage(products[i].imageUrl, imgPath);
      imagePaths.push(imgPath);
    } catch (e) {
      console.log(`  ⚠ Failed to download image for ${products[i].name}, using placeholder`);
      // Create a simple placeholder with FFmpeg
      await exec('ffmpeg', [
        '-y', '-f', 'lavfi', '-i', `color=c=0x1a1a2e:s=${W}x${H}:d=1`,
        '-frames:v', '1', imgPath,
      ]);
      imagePaths.push(imgPath);
    }
  }

  // Calculate time per image
  const segCount = Math.max(imagePaths.length, 1);
  const segDuration = duration / segCount;

  // Build FFmpeg filter for Ken Burns effect + subtitles
  const inputs: string[] = [];
  const filterParts: string[] = [];

  for (let i = 0; i < imagePaths.length; i++) {
    inputs.push('-loop', '1', '-t', segDuration.toFixed(2), '-i', imagePaths[i]);
    // Ken Burns: slow zoom from 1.0x to 1.15x
    filterParts.push(
      `[${i}:v]scale=${W * 2}:${H * 2},` +
      `zoompan=z='min(zoom+0.0005,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.ceil(segDuration * 25)}:s=${W}x${H}:fps=25` +
      `[v${i}]`
    );
  }

  // Concat all video segments
  const concatInputs = imagePaths.map((_, i) => `[v${i}]`).join('');
  filterParts.push(`${concatInputs}concat=n=${imagePaths.length}:v=1:a=0[vconcat]`);

  // Build subtitle text (SRT format)
  const srtPath = resolve(jobDir, 'subtitles.srt');
  const srtContent = buildSRT(script, segDuration);
  const { writeFile } = await import('fs/promises');
  await writeFile(srtPath, srtContent);

  // Add subtitles overlay
  const subtitleStyle = 'FontSize=22,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2,MarginV=40';
  filterParts.push(
    `[vconcat]subtitles='${srtPath.replace(/'/g, "\\'")}':force_style='${subtitleStyle}'[vout]`
  );

  const filterComplex = filterParts.join(';\n');

  // Build FFmpeg command
  const ffmpegArgs = [
    '-y',
    ...inputs,
    '-i', audioPath,
    '-filter_complex', filterComplex,
    '-map', '[vout]',
    '-map', `${imagePaths.length}:a`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '23',
    '-c:a', 'aac', '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    outputPath,
  ];

  // Check if BGM exists and mix it
  if (existsSync(cfg.bgmPath)) {
    // We'd add BGM mixing here, but for MVP keep it simple
    console.log('  → BGM found, but skipping mix for MVP simplicity');
  }

  await exec('ffmpeg', ffmpegArgs, { maxBuffer: 50 * 1024 * 1024 });

  if (!existsSync(outputPath)) {
    throw new Error('FFmpeg failed: output video not created');
  }

  console.log(`  ✓ Video composed: ${outputPath}`);
  return outputPath;
}

function buildSRT(script: VideoScript, segDuration: number): string {
  const entries: string[] = [];
  let idx = 1;
  let t = 0;

  // Hook + Intro
  const introText = script.hook;
  entries.push(srtEntry(idx++, t, t + Math.min(segDuration, 8), introText));
  t += Math.min(segDuration, 8);

  // Product segments
  for (const seg of script.segments) {
    const dur = segDuration;
    entries.push(srtEntry(idx++, t, t + dur, seg.displayText));
    t += dur;
  }

  // CTA
  entries.push(srtEntry(idx++, t, t + 6, 'Links in the description! Subscribe for more deals.'));

  return entries.join('\n\n');
}

function srtEntry(idx: number, start: number, end: number, text: string): string {
  return `${idx}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${text}`;
}

function formatSrtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${ms.toString().padStart(3, '0')}`;
}

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}
