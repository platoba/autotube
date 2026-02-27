import { execFile } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import { cfg } from '../config.js';

const execFileAsync = promisify(execFile);

/**
 * Generate speech audio from text using edge-tts (Python CLI).
 * Returns path to the generated MP3 file.
 */
export async function generateTTS(text: string, outputPath: string): Promise<string> {
  // Ensure edge-tts is available
  try {
    await execFileAsync('edge-tts', ['--version']);
  } catch {
    console.log('  → Installing edge-tts...');
    await execFileAsync('pip3', ['install', 'edge-tts', '-q']);
  }

  const args = [
    '--voice', cfg.ttsVoice,
    '--rate', cfg.ttsRate,
    '--text', text,
    '--write-media', outputPath,
  ];

  console.log(`  → Generating TTS (${text.length} chars, voice: ${cfg.ttsVoice})...`);
  await execFileAsync('edge-tts', args, { maxBuffer: 10 * 1024 * 1024 });

  if (!existsSync(outputPath)) {
    throw new Error(`TTS failed: output file not created at ${outputPath}`);
  }

  console.log(`  ✓ TTS audio saved: ${outputPath}`);
  return outputPath;
}

/** List available edge-tts voices */
export async function listVoices(): Promise<string[]> {
  const { stdout } = await execFileAsync('edge-tts', ['--list-voices']);
  return stdout.split('\n').filter(l => l.startsWith('Name:'));
}
