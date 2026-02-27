import { google } from 'googleapis';
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'fs';
import { createServer } from 'http';
import { cfg } from '../config.js';

const SCOPES = ['https://www.googleapis.com/auth/youtube.upload'];

function getOAuth2Client() {
  return new google.auth.OAuth2(cfg.ytClientId, cfg.ytClientSecret, cfg.ytRedirectUri);
}

/**
 * Interactive OAuth2 flow — opens browser for user consent.
 * Saves token to .youtube-token.json for reuse.
 */
export async function authenticate(): Promise<ReturnType<typeof getOAuth2Client>> {
  const oauth2 = getOAuth2Client();

  // Check for saved token
  if (existsSync(cfg.tokenPath)) {
    const token = JSON.parse(readFileSync(cfg.tokenPath, 'utf-8'));
    oauth2.setCredentials(token);
    console.log('✓ Using saved YouTube token');
    return oauth2;
  }

  // Generate auth URL
  const authUrl = oauth2.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
  });

  console.log('\n🔐 YouTube OAuth2 Authorization Required');
  console.log('Open this URL in your browser:\n');
  console.log(authUrl);
  console.log('\nWaiting for callback...');

  // Start local server to receive callback
  const code = await new Promise<string>((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const url = new URL(req.url!, `http://localhost:3000`);
      const code = url.searchParams.get('code');
      if (code) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<h1>✅ Authorization successful! You can close this tab.</h1>');
        server.close();
        resolve(code);
      } else {
        res.writeHead(400);
        res.end('Missing code parameter');
      }
    });
    server.listen(3000, () => console.log('  → Listening on http://localhost:3000'));
    server.on('error', reject);
  });

  const { tokens } = await oauth2.getToken(code);
  oauth2.setCredentials(tokens);
  writeFileSync(cfg.tokenPath, JSON.stringify(tokens, null, 2));
  console.log('✓ Token saved to', cfg.tokenPath);

  return oauth2;
}

interface UploadOptions {
  title: string;
  description: string;
  tags: string[];
  videoPath: string;
  thumbnailPath?: string;
  categoryId?: string;  // 22 = People & Blogs, 28 = Science & Technology
  privacyStatus?: 'public' | 'unlisted' | 'private';
}

/**
 * Upload a video to YouTube.
 */
export async function uploadToYouTube(options: UploadOptions): Promise<string> {
  const {
    title, description, tags, videoPath,
    thumbnailPath, categoryId = '22', privacyStatus = 'private',
  } = options;

  if (!existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }

  const auth = await authenticate();
  const youtube = google.youtube({ version: 'v3', auth });

  console.log(`  → Uploading video: ${title}`);

  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title: title.slice(0, 100),
        description,
        tags: tags.slice(0, 30),
        categoryId,
        defaultLanguage: 'en',
      },
      status: {
        privacyStatus,
        selfDeclaredMadeForKids: false,
      },
    },
    media: {
      body: createReadStream(videoPath),
    },
  });

  const videoId = res.data.id!;
  console.log(`  ✓ Video uploaded: https://youtube.com/watch?v=${videoId}`);

  // Upload thumbnail if provided
  if (thumbnailPath && existsSync(thumbnailPath)) {
    try {
      await youtube.thumbnails.set({
        videoId,
        media: {
          body: createReadStream(thumbnailPath),
        },
      });
      console.log('  ✓ Thumbnail uploaded');
    } catch (e) {
      console.log(`  ⚠ Thumbnail upload failed (may need verified account): ${e}`);
    }
  }

  return videoId;
}

// CLI: run auth flow directly
if (process.argv.includes('--auth')) {
  await authenticate();
}
