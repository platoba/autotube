import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = resolve(__dirname, '..');

config({ path: resolve(PROJECT_ROOT, '.env') });

export const cfg = {
  // LLM
  llmApiUrl: process.env.LLM_API_URL || 'http://localhost:11434/api/generate',
  llmModel: process.env.LLM_MODEL || 'qwen2.5',

  // YouTube
  ytClientId: process.env.YOUTUBE_CLIENT_ID || '',
  ytClientSecret: process.env.YOUTUBE_CLIENT_SECRET || '',
  ytRedirectUri: process.env.YOUTUBE_REDIRECT_URI || 'http://localhost:3000/oauth2callback',

  // Data sources
  partnermaticToken: process.env.PARTNERMATIC_TOKEN || '${process.env.PARTNERMATIC_TOKEN}',
  linkhaitoToken: process.env.LINKHAITO_TOKEN || '${process.env.LINKHAITAO_TOKEN}',

  // TTS
  ttsVoice: process.env.TTS_VOICE || 'en-US-AriaNeural',
  ttsRate: process.env.TTS_RATE || '+0%',

  // Video
  videoWidth: parseInt(process.env.VIDEO_WIDTH || '1920'),
  videoHeight: parseInt(process.env.VIDEO_HEIGHT || '1080'),
  bgmPath: resolve(PROJECT_ROOT, process.env.BGM_PATH || 'assets/bgm.mp3'),

  // Paths
  outputDir: resolve(PROJECT_ROOT, 'output'),
  assetsDir: resolve(PROJECT_ROOT, 'assets'),
  tokenPath: resolve(PROJECT_ROOT, '.youtube-token.json'),
} as const;
