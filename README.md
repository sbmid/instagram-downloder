# Instagram Downloader API (Multi-Provider)

A lightweight REST API to download Instagram Reels, Videos, and Posts using **pure HTTPS JSON requests** (no HTML element scraping), with **multi-provider** support that can be selected manually or via automatic fallback. Ready to run locally or deploy to **Vercel** as a *Serverless Function*.

---

## <img src="https://api.iconify.design/lucide/list.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Table of Contents
- [Features](#features)
- [Provider Comparison](#provider-comparison)
- [Installation & Running Locally](#installation--running-locally)
- [API Endpoints](#api-endpoints)
- [Response Examples by Provider](#response-examples-by-provider)
- [Error Response Examples](#error-response-examples)
- [Deploy to Vercel](#deploy-to-vercel)

---

## <img src="https://api.iconify.design/lucide/sparkles.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Features
- **Pure JSON Requests**: Directly calls provider JSON API endpoints without parsing HTML elements.
- **Selectable Multi-Provider**: Choose a specific source via `?provider=...` or use `auto` to automatically fall back to the next provider if one fails.
- **Serverless Ready**: Pre-configured for Vercel (`vercel.json`).

---

## <img src="https://api.iconify.design/lucide/search.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Provider Comparison

| Provider | Description & Highlights | `mediaInfo` Fields Returned | `download` Fields Returned |
| --- | --- | --- | --- |
| `auto` *(default)* | Tries in order: `igexport` → `kol` | Matches the succeeding provider | Matches the succeeding provider |
| `igexport` | Fast single-GET request, includes suggested filename | `type`, `filename` *(optional `thumbnail`)* | `video_url` |
| `kol` | Supports Reels, Video, Thumbnail, Author, & Carousel Slides | `title`, `type`, `author`, `thumbnail` | `video_url`, `slides` *(for carousels)* |

---

## <img src="https://api.iconify.design/lucide/rocket.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Installation & Running Locally

1. Make sure **Node.js >= 18** is installed.
2. Navigate to the project folder and install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
   *(Or `npm run dev` for development mode with auto-restart.)*
4. The server will run at `http://localhost:3000`.

---

## <img src="https://api.iconify.design/lucide/radio.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> API Endpoints

### 1. Health / Status Check
```http
GET /
```
```json
{
  "message": "Multi-Provider Instagram Downloader API (Pure JSON Request) is active.",
  "endpoints": {
    "download": "/api/instagram?url=YOUR_URL&provider=auto",
    "providers": "/api/providers"
  },
  "availableProviders": ["auto", "igexport", "kol"]
}
```

### 2. List Available Providers
```http
GET /api/providers
```
```json
{
  "status": "success",
  "default": "auto",
  "providers": ["igexport", "kol"]
}
```

### 3. Download Instagram Media
```http
GET /api/instagram?url=<INSTAGRAM_URL>&provider=<PROVIDER>
```

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `url` | Yes | - | Public Instagram Reel / Post URL |
| `provider` | No | `auto` | Options: `auto`, `igexport`, `kol` |

**Example Requests:**
```bash
# Auto mode (tries igexport first, falls back to kol on failure)
curl "http://localhost:3000/api/instagram?url=https://www.instagram.com/reel/DgdXP7MBPFz/"

# Specific provider
curl "http://localhost:3000/api/instagram?url=https://www.instagram.com/reel/DgdXP7MBPFz/&provider=igexport"
curl "http://localhost:3000/api/instagram?url=https://www.instagram.com/reel/DgdXP7MBPFz/&provider=kol"
```

---

## <img src="https://api.iconify.design/lucide/package.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Response Examples by Provider

### 1. Provider `igexport` (`?provider=igexport`)
```json
{
  "status": "success",
  "provider": "igexport",
  "mediaInfo": {
    "title": null,
    "type": "video",
    "author": null,
    "thumbnail": null,
    "filename": "igexport-DgdXP7MBPFz.mp4"
  },
  "download": {
    "video_url": "https://...",
    "slides": null
  }
}
```

### 2. Provider `kol` (`?provider=kol`)
```json
{
  "status": "success",
  "provider": "kol",
  "mediaInfo": {
    "title": "Instagram Download",
    "type": "video",
    "author": "Instagram",
    "thumbnail": "https://...",
    "filename": null
  },
  "download": {
    "video_url": "https://...",
    "slides": null
  }
}
```

---

## <img src="https://api.iconify.design/lucide/alert-triangle.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Error Response Examples

- **Missing `url` parameter (`400`):**
  ```json
  {
    "status": "error",
    "message": "The 'url' parameter is required. Example: /api/instagram?url=INSTAGRAM_URL&provider=auto"
  }
  ```
- **Invalid `provider` name (`400`):**
  ```json
  {
    "status": "error",
    "code": 400,
    "message": "Provider 'invalid' is not available. Valid options: auto, igexport, kol"
  }
  ```
- **Provider failed to fetch media (`502`):**
  ```json
  {
    "status": "error",
    "provider": "igexport",
    "message": "IGExport returned no media"
  }
  ```

---

## <img src="https://api.iconify.design/lucide/globe.svg?color=%2364748b" width="20" height="20" align="absmiddle" /> Deploy to Vercel
1. Push this repository to GitHub.
2. Open [Vercel](https://vercel.com/), click **New Project**, and import this repository.
3. Click **Deploy** (routing is already configured in `vercel.json`).
