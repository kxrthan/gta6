# Vercel Preview Readiness & Technical Hardening Report

**Project:** GTA 6 Fan Hub  
**Website:** [https://gta6fanpage.com](https://gta6fanpage.com)  
**Location:** `D:\gta`  
**Framework:** Next.js 14.2.35 (App Router)  
**Database:** Remote Bluehost MySQL (`sh01064.bluehost.com` / `vxkkprmy_gta6_blog`)  
**Deployment Target:** Vercel (Preview Deployment)  
**Verification Date:** November 2026  
**Final Status:** **READY FOR VERCEL PREVIEW**

---

## 1. Executive Summary & Verdict

Following the blocker identification in Step 6.1 (which blocked full production deployment due to shared hosting IP restrictions and serverless ephemeral storage), the application has undergone targeted technical hardening in **Step 6.2** to prepare it for a **safe, isolated Vercel Preview Deployment**.

### Key Changes Implemented:
1. **Eliminated Ephemeral Filesystem Uploads:** Implemented an extensible storage provider abstraction in `lib/storage.js` supporting Cloudinary REST API, remote Bluehost upload endpoint, and Vercel Blob. Local filesystem writes are blocked on Vercel to prevent silent file loss, safely returning HTTP 503 if remote storage is unconfigured.
2. **Distributed & Resilient Rate Limiting:** Upgraded `lib/rateLimit.js` with native Upstash Redis REST API pipeline integration (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`). When Redis credentials are not present, it falls back seamlessly to an in-memory sliding window cache with diagnostic logging.
3. **Resolved Robots.txt vs. Noindex Indexing Conflict:** Resolved the Google Search Central conflict where blocking `/admin` in `robots.txt` prevented search crawlers from reading the `<meta name="robots" content="noindex">` directive. Allowed `/admin` in `app/robots.js` while adding HTTP headers `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` in `next.config.mjs` for `/admin/:path*` and `/api/:path*`.
4. **Hardened Database Write Failure Handling:** Prevented "fake successes" on serverless instances. Admin write operations (`/api/posts`, `/api/vehicles`, `/api/cheats`) now verify MySQL persistence and return HTTP 503 if the database is unreachable on Vercel, while public read routes maintain resilient static and local JSON/MD fallbacks.
5. **Verified Production Build:** Verified clean Next.js 14.2.35 compilation (`npm run build`) with zero linting, routing, or type errors across 24 prerendered and dynamic routes.

**VERDICT: READY FOR VERCEL PREVIEW**

---

## 2. Filesystem Upload Remediation (`lib/storage.js`)

### The Problem
On Vercel, serverless Lambda executions run in ephemeral read-only containers. Any files written to `public/images/posts/` disappear when the serverless container is recycled.

### The Solution: Modular Storage Provider Abstraction
Created `lib/storage.js` and refactored `app/api/upload/route.js`.

```
                    ┌─────────────────────────┐
                    │   POST /api/upload      │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │  Server-side Validation │
                    │ - 5MB size limit        │
                    │ - Forbidden extensions  │
                    │ - Magic bytes inspection│
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │    uploadMedia() in     │
                    │     lib/storage.js      │
                    └────────────┬────────────┘
         ┌───────────────────────┼────────────────────────┐
         │                       │                        │
┌────────▼──────────┐ ┌──────────▼──────────┐ ┌───────────▼───────────┐
│  Cloudinary REST  │ │  Remote Bluehost    │ │     Vercel Blob       │
│  (No heavy SDK)   │ │  Upload Endpoint    │ │       REST API        │
└───────────────────┘ └─────────────────────┘ └───────────────────────┘
         │                       │                        │
         └───────────────────────┬────────────────────────┘
                                 │ (If running on Vercel and none configured)
                      ┌──────────▼──────────┐
                      │ HTTP 503 Diagnostic │
                      │ Storage Error       │
                      └─────────────────────┘
                                 │ (If running in local development)
                      ┌──────────▼──────────┐
                      │ Local Filesystem    │
                      │ Storage Fallback    │
                      └─────────────────────┘
```

#### Security & Validation Features:
- **Magic Bytes Validation:** Enforces strict header checks (`JPEG`, `PNG`, `WebP`, `AVIF`) to block disguised scripts or executables.
- **Forbidden Extensions:** Rejects `.php`, `.phtml`, `.exe`, `.sh`, `.bat`, `.cmd`, `.js`, `.py`, `.svg`, `.html`, etc.
- **Database Metadata Logging:** Successfully uploaded media files are cataloged in the Bluehost MySQL `media` table.
- **Safe Fallback:** If `process.env.VERCEL === '1'` and no remote storage is configured, the API returns:
  ```json
  {
    "error": "Persistent storage not configured.",
    "message": "Persistent remote storage is not configured for Vercel deployment..."
  }
  ```
  with HTTP status `503 Service Unavailable`.

---

## 3. Rate Limiting Enhancement (`lib/rateLimit.js`)

### The Problem
In-memory rate limit stores in serverless environments are isolated to individual function instances. An attacker or crawler hitting different serverless containers can bypass local in-memory counters.

### The Solution: Upstash Redis REST Integration
Updated `lib/rateLimit.js` to support distributed rate limiting via the Upstash Redis REST pipeline:
- **HTTP Pipeline Execution:** Issues atomic `INCR` and `TTL` in a single HTTP POST request to avoid network latency.
- **Automatic Fallback:** If `UPSTASH_REDIS_REST_URL` or `UPSTASH_REDIS_REST_TOKEN` are omitted (or during Redis network timeouts), it gracefully falls back to the in-memory sliding window limiter.
- **Endpoint Limits Preserved:**
  - `auth_login`: 5 attempts per 15 minutes (`app/api/auth/login/route.js`)
  - `contact`: 5 dispatches per hour (`app/api/contact/route.js`)
  - `newsletter_sub`: 10 subscriptions per hour (`app/api/subscribers/route.js`)

---

## 4. Admin SEO & Robots.txt Disallow Resolution

### The Problem
Google Search Central documentation explicitly warns:
> *"If a URL is blocked with robots.txt, Google cannot crawl it to see the `noindex` directive, and the page might still appear in search results if other pages link to it."*

Previously, `app/robots.js` had `disallow: ['/admin', '/admin/', '/api/']`. This prevented search bots from discovering the `<meta name="robots" content="noindex">` tag on `/admin`.

### The Resolution
1. **Robots.txt (`app/robots.js`):**
   - Removed `/admin` from `disallow`.
   - Maintained `disallow: ['/api/']`.
2. **HTTP Response Headers (`next.config.mjs`):**
   - Added `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` for all requests matching:
     - `/admin/:path*`
     - `/api/:path*`
3. **HTML Metadata (`app/admin/layout.js`):**
   - Maintained `<meta name="robots" content="noindex, nofollow, nocache">` with complete `googleBot` snippet/preview exclusions.

**Result:** When search bots crawl `/admin`, they receive both the HTTP `X-Robots-Tag` header and the HTML `noindex` meta tag, prompting immediate and permanent exclusion from search engine indices.

---

## 5. Database Write vs Read Fallback Matrix

| Route | Method | Bluehost MySQL Active | Bluehost MySQL Down / Blocked |
|---|---|---|---|
| `/vehicles` | GET | Fetches live data merged with local specs | **Falls back to `data/vehicles.json` (200 OK)** |
| `/cheats` | GET | Fetches live cheats from `cheats` table | **Falls back to `data/cheats.json` (200 OK)** |
| `/blog`, `/news` | GET | Fetches live published posts | **Falls back to `content/posts/*.mdx` (200 OK)** |
| `/blog/[slug]` | GET | Fetches article by slug from DB | **Falls back to disk MDX (200 OK)** |
| `/api/upload` | POST | Inserts media record into DB | Storage upload succeeds; DB log warns safely |
| `/api/posts` | POST/DELETE | Persists post to `posts` table | **Returns HTTP 503 Database Unavailable on Vercel** |
| `/api/vehicles` | POST/DELETE | Persists vehicle to `vehicles` table | **Returns HTTP 503 Database Unavailable on Vercel** |
| `/api/cheats` | POST/DELETE | Persists cheat to `cheats` table | **Returns HTTP 503 Database Unavailable on Vercel** |

---

## 6. Environment Variables Checklist for Vercel

To configure the preview deployment on Vercel, set the following environment variables in the Vercel Project Settings:

### Essential Variables
| Variable | Description | Example / Note |
|---|---|---|
| `NEXT_PUBLIC_BASE_URL` | Canonical domain for sitemap and metadata | `https://gta6fanpage.com` (or preview URL) |
| `NODE_ENV` | Runtime environment | `production` |
| `JWT_SECRET` | Secret for admin authentication tokens | Strong random 64-char string |
| `ADMIN_PASSWORD_HASH` | Fallback bcrypt admin password hash | Salted bcrypt hash |

### Remote Database Variables (Optional for Read-Only Preview)
| Variable | Description | Note |
|---|---|---|
| `DB_HOST` | MySQL hostname | `sh01064.bluehost.com` |
| `DB_USER` | MySQL username | `vxkkprmy_gta6user` |
| `DB_PASSWORD` | MySQL password | Secret password |
| `DB_NAME` | MySQL database | `vxkkprmy_gta6_blog` |
| `DB_PORT` | MySQL port | `3306` |

*Note: If Bluehost blocks Vercel's dynamic outbound IPs, the application automatically falls back to local data files for all public pages.*

### Media Storage Variables (One Provider Recommended)
| Variable | Description |
|---|---|
| `CLOUDINARY_CLOUD_NAME` | Cloudinary Cloud Name |
| `CLOUDINARY_API_KEY` | Cloudinary API Key |
| `CLOUDINARY_API_SECRET` | Cloudinary API Secret |
| *or* `BLOB_READ_WRITE_TOKEN` | Vercel Blob storage access token |
| *or* `BLUEHOST_UPLOAD_ENDPOINT` | Remote Bluehost PHP endpoint URL |

### Distributed Rate Limiting (Optional)
| Variable | Description |
|---|---|
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST Bearer token |

---

## 7. Build & Runtime Compatibility

- **Next.js Version:** `14.2.35`
- **React Version:** `18.3.1`
- **Node.js Engine:** `>= 18.17.0` (Explicitly added to `package.json`)
- **App Router:** Fully enabled with route handlers and static generation
- **Build Status:** Verified passing with exit code `0` (`npm run build`)
- **Bundle Sizes:**
  - Shared First Load JS: `87.3 kB`
  - Homepage (`/`): `16 kB` (First load: `181 kB`)
  - Vehicles (`/vehicles`): `6.49 kB` (First load: `146 kB`)
  - Cheats (`/cheats`): `6.21 kB` (First load: `146 kB`)
  - Blog Post (`/blog/[slug]`): `5.23 kB` (First load: `159 kB`)

---

## 8. Verification & Test Results

An automated integration script (`scripts/verify-step-6-2.js`) was executed against the running application:

```
--- STEP 6.2 PREVIEW READINESS VERIFICATION ---

[1] Testing /robots.txt:
Robots.txt status: 200
Content:
 User-Agent: *
Allow: /
Disallow: /api/

Sitemap: https://gta6fanpage.com/sitemap.xml
PASS: /admin is allowed in robots.txt (enabling crawlers to see noindex header), /api/ is disallowed.

[2] Testing X-Robots-Tag headers:
/admin X-Robots-Tag: noindex, nofollow, noarchive, nosnippet
PASS: /admin delivers X-Robots-Tag: noindex header.
/api/posts X-Robots-Tag: noindex, nofollow, noarchive, nosnippet
PASS: /api/posts delivers X-Robots-Tag: noindex header.

[3] Testing Storage Abstraction:
PASS: Correctly threw STORAGE_NOT_CONFIGURED on Vercel without storage credentials.
Local storage result: {
  url: '/images/posts/unit-test-image.jpg',
  provider: 'local_filesystem'
}
PASS: Local storage works smoothly for development.

[4] Testing Rate Limiting:
[RateLimit] Upstash Redis credentials not detected. Utilizing in-memory sliding window rate limiter.
Attempt 1: { allowed: true, remaining: 2, resetSeconds: 5 }
Attempt 2: { allowed: true, remaining: 1, resetSeconds: 5 }
Attempt 3: { allowed: true, remaining: 0, resetSeconds: 5 }
Attempt 4 (should be blocked): { allowed: false, remaining: 0, resetSeconds: 5 }
PASS: Rate limiter accurately enforces window threshold.

All Step 6.2 automated tests completed.
```

---

## 9. Next Steps for Preview Deployment

1. **Push Changes to GitHub:** Push the verified commits to the `main` branch of `https://github.com/kxrthan/gta6.git`.
2. **Connect Repository to Vercel:** In the Vercel dashboard, import the repository `kxrthan/gta6`.
3. **Configure Environment Variables:** Add `JWT_SECRET`, `NEXT_PUBLIC_BASE_URL`, and any storage/database variables into the Vercel Project Settings.
4. **Trigger Preview Build:** Deploy a preview branch or trigger a Vercel deployment preview to verify live performance on the Vercel Edge network.
5. **Verify Public Pages:** Test public pages (`/`, `/vehicles`, `/cheats`, `/blog`, `/news`, `/map`) on the `*.vercel.app` preview URL to verify static generation and UI fidelity.
