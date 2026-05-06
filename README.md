# AutoTube 🎬

> Fully automated YouTube channel: AI scripts → TTS voiceover → video compositing → auto upload. Zero manual effort.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)

## What It Does

AutoTube is an end-to-end pipeline that automatically creates and uploads YouTube videos. Feed it product data, and it handles everything: writing the script, generating voiceover, compositing the video, creating thumbnails, and uploading to YouTube.

**Product Data → AI Script → TTS Voice → Video + Thumbnail → YouTube Upload**

## Pipeline

```
┌─────────────┐    ┌──────────┐    ┌──────────┐    ┌───────────┐    ┌──────────┐
│ Data Source  │ →  │  Script  │ →  │   TTS    │ →  │  Video    │ →  │ YouTube  │
│ (Affiliate  │    │ Generator│    │ (edge-   │    │ Composer  │    │ Upload   │
│  APIs)      │    │          │    │  tts)    │    │ (FFmpeg)  │    │ (API v3) │
└─────────────┘    └──────────┘    └──────────┘    └───────────┘    └──────────┘
```

## Features

- 🤖 **AI Script Generation** — Template-based with LLM fallback
- 🗣️ **TTS Voiceover** — Edge-TTS (free, 300+ voices) or ElevenLabs
- 🎥 **Video Compositing** — FFmpeg Ken Burns effect + subtitles + background music
- 🖼️ **Auto Thumbnails** — Sharp-generated with product image + price tag + title
- 📤 **YouTube Upload** — OAuth2 + auto title/description/tags/category
- 📊 **Affiliate Integration** — Product links in video descriptions
- ⏰ **Cron Scheduling** — Daily automated video production

## Video Types

1. **"Best Deals Today"** — Daily curated deals from affiliate networks
2. **"Product Review"** — AI-generated product comparisons
3. **"Coupon Codes"** — Weekly coupon roundup videos

## Quick Start

```bash
git clone https://github.com/platoba/autotube.git
cd autotube

npm install
pip install edge-tts  # TTS engine

cp .env.example .env
# Add YouTube OAuth credentials

# Generate a single video
npx ts-node src/pipeline.ts

# Or run daily cron
npm run cron
```

## Requirements

- Node.js 18+
- FFmpeg installed
- Python 3.8+ (for edge-tts)
- YouTube Data API v3 credentials
- Product images (auto-fetched from affiliate APIs)

## Configuration

```env
YOUTUBE_CLIENT_ID=your_client_id
YOUTUBE_CLIENT_SECRET=your_client_secret
YOUTUBE_REFRESH_TOKEN=your_refresh_token
PARTNERMATIC_TOKEN=your_token
LINKHAITAO_TOKEN=your_token
TTS_VOICE=en-US-AriaNeural
```

## Revenue Model

- 💵 YouTube AdSense ($2-8 CPM)
- 🔗 Affiliate commissions (links in description)
- 📈 Estimated: $500-5,000/month at scale

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **TTS**: edge-tts (Microsoft, free)
- **Video**: FFmpeg
- **Thumbnails**: Sharp
- **Upload**: YouTube Data API v3
- **Data**: PartnerMatic + LinkHaiTao APIs

## License

MIT © 2026

## Related AI resources

For video creators looking for free AI tools, writing assistants, and API credits, [yangmao.ai](https://yangmao.ai/en/) maintains a bilingual AI free-tier database and task-based AI tool directory.

