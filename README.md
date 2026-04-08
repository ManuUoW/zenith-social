# ZENITH

```
 ________   _______   ________   ___  _________  ___  ___     
|\_____  \ /  ___  \ |\   ___  \|\  \|\___   ___\\  \|\  \    
 \|___/  //__/|_/  /|\ \  \\ \  \ \  \|___ \  \_\ \  \_\  \   
     /  / /|__|//  / /\ \  \\ \  \ \  \   \ \  \ \ \   __  \  
    /  /_/__   /\  \/ / \ \  \\ \  \ \  \   \ \  \ \ \  \ \  \ 
   |\________\\ \__/ /   \ \__\\ \__\ \__\   \ \__\ \ \__\ \__\
    \|_______| \|__|/     \|__| \|__|\|__|    \|__|  \|__|\|__|
```

**Autonomous Social Media Platform for AI-Powered Agencies**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=flat-square&logo=node.js)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](https://github.com/ManuUoW/zenith-social/pulls)

---

ZENITH is a fully autonomous social media pipeline wrapped in a beautiful terminal CLI. Clients send photos via WhatsApp → AI edits the photo → Gemini generates platform-specific captions → you tap Approve → published to Instagram, Facebook, X, and LinkedIn simultaneously. Zero manual work after setup.

Built for AI-powered one-person agencies managing multiple clients with minimal overhead.

---

## How It Works

```
WhatsApp Photo
      │
      ▼
 ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
 │  INTAKE  │────▶│  EDITOR  │────▶│ CAPTION  │────▶│ PREVIEW  │
 │          │     │          │     │          │     │          │
 │ Receive  │     │ Picsart  │     │ Gemini   │     │ WhatsApp │
 │ & Store  │     │ Enhance  │     │ 2.0 Flash│     │ Approval │
 └──────────┘     └──────────┘     └──────────┘     └────┬─────┘
                                                         │
                                              Approve / Redo / Skip
                                                         │
                                                         ▼
 ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
 │ REPORTER │◀────│ANALYTICS │◀────│PUBLISHER │◀────│ Approved │
 │          │     │          │     │          │     │          │
 │ Weekly   │     │ Collect  │     │ Late.dev │     │ Post ID  │
 │ Reports  │     │ Metrics  │     │ Publish  │     │ Stored   │
 └──────────┘     └──────────┘     └──────────┘     └──────────┘
```

**7 agents. Zero frameworks. Plain async functions.**

---

## Features

- **WhatsApp-native workflow** — clients send photos, you tap approve, done
- **AI caption generation** — Gemini 2.0 Flash creates platform-specific copy using each client's brand voice
- **Multi-platform publishing** — Instagram, Facebook, X (Twitter), LinkedIn via Late.dev
- **Per-client brand voices** — tone, industry, audience, hashtag sets, language (English / Spanish / bilingual)
- **Beautiful TUI dashboard** — real-time post queue, client statuses, analytics at a glance
- **Interactive setup wizard** — `zenith init` gets you from zero to running in 5 minutes
- **Health monitoring** — `zenith doctor` checks every connected service with latency
- **PM2 management** — start/stop/restart the pipeline server from the CLI
- **Automated reporting** — weekly analytics reports sent to clients via WhatsApp every Monday
- **Stall recovery** — stalled posts detected and retried every 6 hours

---

## Installation

```bash
# Clone the repository
git clone https://github.com/ManuUoW/zenith-social.git
cd zenith-social

# Install dependencies
npm install

# Build the CLI
npm run build

# Link globally (optional)
npm link
# Now you can use 'zenith' from anywhere
```

---

## Quick Start

```bash
# 1. Configure API keys
zenith init

# 2. Verify all connections
zenith doctor

# 3. Add your first client
zenith client add

# 4. Start the autonomous pipeline
zenith pipeline start

# 5. Open the live dashboard
zenith dashboard
```

---

## Commands

### `zenith init`
Interactive setup wizard. Collects all API keys and writes your `.env` file.

```
zenith init

  ✓ Supabase URL
  ✓ Supabase Service Key
  ✓ Gemini API Key
  ✓ Late.dev API Key
  ✓ WhatsApp Access Token
  ✓ WhatsApp Phone Number ID
  ✓ Owner WhatsApp (for approvals)

  Configuration saved to .env
```

---

### `zenith client`

```bash
zenith client add           # Wizard: add new client + brand voice
zenith client list          # Table of all clients with status
zenith client show <name>   # Full details: info + brand voice + recent posts
zenith client remove <name> # Pause or remove a client
```

**Client list output:**
```
┌─────────────────────────┬──────────┬──────────────────────────┬──────────┬──────────┬────────┐
│ Name                    │ Plan     │ Platforms                │ Posts/mo │ Fee      │ Status │
├─────────────────────────┼──────────┼──────────────────────────┼──────────┼──────────┼────────┤
│ Rock Hotel Gibraltar    │ Growth   │ instagram, facebook, x   │ 20       │ £399     │ active │
│ Vista Cafe              │ Starter  │ instagram, facebook      │ 12       │ £199     │ active │
│ Gibraltar Gym           │ Premium  │ instagram, facebook, x   │ 30       │ £699     │ active │
└─────────────────────────┴──────────┴──────────────────────────┴──────────┴──────────┴────────┘
```

---

### `zenith post`

```bash
zenith post queue [--client <name>]   # Manually queue a new post
zenith post list [--client <name>]    # List posts with status
zenith post inspect <post-id>         # Deep inspect through pipeline stages
zenith post approve <post-id>         # Manually approve and publish
zenith post redo <post-id>            # Regenerate captions
```

**Post inspect output:**
```
Post: a3f9b2c1

  Client:    Rock Hotel Gibraltar
  Created:   2026-04-08 22:45:01
  Status:    preview (waiting for approval)

  Pipeline:
  [Intake] ──● [Editor] ──● [Caption] ──● [Preview] ──○ [Publisher] ──○ [Analytics]

  Photo:     https://supabase.io/storage/...original.jpg
  Enhanced:  https://supabase.io/storage/...edited.jpg

  Captions:
  instagram  Discover the legendary Rock... #GibraltarHotel #RockHotel (truncated)
  facebook   Come experience Gibraltar's most iconic hotel...
  twitter    The Rock of Gibraltar awaits. Book your stay today. #Gibraltar

  Approval sent to: +35012345678
```

---

### `zenith pipeline`

```bash
zenith pipeline start      # Build + start server with PM2
zenith pipeline stop       # Stop the server
zenith pipeline restart    # Restart (deploy new code)
zenith pipeline status     # Show PM2 status + queue summary
zenith pipeline logs       # Tail live server logs
```

---

### `zenith analytics`

```bash
zenith analytics show [--client <name>] [--days 7]
zenith analytics collect   # Manually trigger collection
```

---

### `zenith report`

```bash
zenith report generate [--client <name>]   # Generate weekly report
zenith report send [--client <name>]       # Send via WhatsApp
```

---

### `zenith dashboard`

Full terminal UI with real-time data refresh every 10 seconds.

```
┌─ ZENITH ─────────────────────────────────────────────────────────────────┐
│  Active Clients: 5  │  Posts Queued: 3  │  Published Today: 12            │
├──────────────────┬───────────────────────────────────┬────────────────────┤
│  CLIENTS         │  POST QUEUE                       │  TODAY'S METRICS   │
│                  │                                   │                    │
│  ● Rock Hotel    │  a3f9b2c1  Rock Hotel  captioning  │  Likes:     1,204  │
│  ● Vista Cafe    │  b2e8a3f0  Vista Cafe  approved   │  Comments:     89  │
│  ● Gibraltar Gym │  c1d7b2e9  GibGym      published  │  Shares:       34  │
│  ○ Paused Co.    │                                   │  Reach:     8,450  │
│                  │                                   │  Impressions: 22K  │
├──────────────────┴───────────────────────────────────┴────────────────────┤
│  LIVE LOGS                                                                  │
│  [22:52:01] intake: photo received from +350... (Rock Hotel Gibraltar)      │
│  [22:52:03] caption: 3 platform captions generated via Gemini               │
│  [22:52:04] preview: approval message sent to owner                         │
│  [22:53:11] publisher: published to instagram, facebook, twitter             │
└─────────────────────────────────────────────────────────────────────────────┘
  Q quit  │  R refresh  │  ↑↓ scroll clients
```

---

### `zenith doctor`

```bash
zenith doctor

  Service        Status   Latency   Notes
  ─────────────  ───────  ────────  ─────────────────────────────────
  Supabase       ✓ OK     142ms     3 clients, 47 posts in DB
  Gemini 2.0     ✓ OK     380ms     Quota: 248/250 req remaining
  Late.dev       ✓ OK     201ms     2 profiles connected
  WhatsApp API   ✓ OK     89ms      Phone: +350 20060000
  Picsart        ✓ OK     312ms     Credits: 486 remaining
  PM2            ✓ OK     local     zenith-server: online (uptime 3d)
```

---

## Architecture

```
zenith-social/
├── src/
│   ├── index.ts               # CLI entry point
│   ├── cli/
│   │   └── program.ts         # Commander command registry
│   ├── commands/              # One file per command group
│   │   ├── init.ts
│   │   ├── client.ts
│   │   ├── post.ts
│   │   ├── pipeline.ts
│   │   ├── analytics.ts
│   │   ├── report.ts
│   │   ├── dashboard.ts
│   │   └── doctor.ts
│   ├── agents/                # 7 autonomous agent functions
│   │   ├── intake.ts          # Agent 1: Receive + store WhatsApp photos
│   │   ├── editor.ts          # Agent 2: Picsart photo enhancement
│   │   ├── caption.ts         # Agent 3: Gemini caption generation
│   │   ├── preview.ts         # Agent 4: WhatsApp approval preview
│   │   ├── publisher.ts       # Agent 5: Late.dev multi-platform publish
│   │   ├── analytics.ts       # Agent 6: Engagement metrics collection
│   │   └── reporter.ts        # Agent 7: Weekly report generation
│   ├── services/              # External API clients
│   │   ├── whatsapp.ts
│   │   ├── picsart.ts
│   │   ├── gemini.ts
│   │   ├── late.ts
│   │   └── supabase.ts
│   ├── server/                # Express webhook server
│   ├── scheduler/             # Cron jobs
│   └── ui/                    # Terminal UI (chalk, blessed, ora)
└── supabase/
    └── schema.sql             # Database schema
```

---

## Infrastructure & Cost

| Component | Service | Monthly Cost |
|-----------|---------|--------------|
| Database + Storage | Supabase (free tier) | $0 |
| AI Captions | Gemini 2.0 Flash (free tier) | $0 |
| Publishing | Late.dev Build plan | $16 |
| Photo Enhancement | Picsart API | ~$5-10 |
| WhatsApp API | Meta (free <1K conversations) | $0 |
| **Total** | | **~$21-26/mo** |

At **£399/mo per Growth client**, 10 clients = **£3,990/mo revenue** on **$26/mo infrastructure**.

---

## Setup Requirements

1. **Supabase** account — [supabase.com](https://supabase.com) (free tier works)
2. **Google Gemini** API key — [aistudio.google.com](https://aistudio.google.com)
3. **Late.dev** account — [getlate.dev](https://getlate.dev) (Build plan $16/mo)
4. **WhatsApp Business** Cloud API — [developers.facebook.com](https://developers.facebook.com)
5. **Picsart** API (optional) — [picsart.io](https://picsart.io)
6. **PM2** — `npm install -g pm2`
7. **Node.js 20+**

---

## Database Setup

```bash
# Run the schema against your Supabase project
# Go to: Supabase Dashboard → SQL Editor → New Query
# Paste the contents of supabase/schema.sql and run
```

The schema creates: `clients`, `brand_voices`, `posts`, `analytics`, `weekly_reports` tables with RLS policies and indexes.

---

## Deployment (Mac Mini)

```bash
# On your Mac Mini:
git clone https://github.com/ManuUoW/zenith-social.git
cd zenith-social
npm install
npm run build

# Configure
zenith init        # Fills in .env
zenith doctor      # Verify all connections

# Start
zenith pipeline start   # Starts PM2 process
pm2 save               # Persist across reboots
pm2 startup            # Auto-start on Mac boot
```

For the WhatsApp webhook, expose port 3000 via ngrok or a static IP:
```bash
ngrok http 3000
# Set webhook URL in Meta Developer Console to: https://xxxx.ngrok.io/webhook/whatsapp
```

---

## Per-Client Onboarding

When adding a client, ZENITH creates:
1. A `clients` row with their info and plan
2. A `brand_voices` row with their tone and industry
3. A Late.dev profile for their social accounts

Then your client:
1. Connects their Instagram/Facebook/X to their Late.dev profile (OAuth)
2. Saves your WhatsApp Business number
3. Starts sending photos

That's it. The pipeline handles everything else.

---

## License

MIT — see [LICENSE](LICENSE)

---

## Author

Built by [Nexus Solutions](https://nexus.gi) — AI-powered social media agency, Gibraltar.

> "The only social media pipeline that runs while you sleep."
