/**
 * @file index.js
 * @description Multi-Provider Instagram Downloader REST API via pure HTTPS JSON requests (no HTML element scraping), ready for Vercel Serverless.
 * @requires Node.js >= 18, express, axios, cors
 * @author Azrial Galih Prasetyo
 * @instagram @al.sebirumatahari_
 * @telegram @sbmshop
 */

const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT = 15000;

app.use(cors());
app.use(express.json());

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const decodeBase64Url = (val) => {
    if (!val) return null;
    if (/^https?:\/\//i.test(val)) return val;
    try {
        const decoded = Buffer.from(val, 'base64').toString('utf8');
        return /^https?:\/\//i.test(decoded) ? decoded : val;
    } catch {
        return val;
    }
};

const extractKolThumb = (thumb) => {
    if (!thumb) return null;
    try {
        const parsed = new URL(thumb);
        const src = parsed.searchParams.get('src');
        return src ? decodeBase64Url(src) : thumb;
    } catch {
        return thumb;
    }
};

const isImageUrl = (mediaUrl) => {
    try {
        return /\.(jpe?g|png|webp)$/i.test(new URL(mediaUrl).pathname);
    } catch {
        return false;
    }
};

// Pure HTTPS JSON providers (no HTML element scraping).
const PROVIDERS = {
    async igexport(url) {
        const { data: res } = await axios.get('https://igexport.com/api/ig-reels/', {
            params: { url },
            timeout: TIMEOUT,
            headers: { 'Accept': 'application/json', 'User-Agent': UA }
        });

        const media = res?.media;
        if (!res?.ok || !media?.videoUrl) {
            throw new Error(res?.message || res?.error || 'IGExport returned no media');
        }

        const isImg = isImageUrl(media.videoUrl);
        return {
            status: 'success',
            provider: 'igexport',
            mediaInfo: {
                title: null,
                type: isImg ? 'image' : 'video',
                author: null,
                thumbnail: media.thumbnailUrl || (isImg ? media.videoUrl : null),
                filename: media.filename ? (isImg ? media.filename.replace(/\.mp4$/i, '.jpg') : media.filename) : null
            },
            download: {
                video_url: isImg ? null : media.videoUrl,
                slides: isImg ? [{ type: 'image', quality: 'HD', url: media.videoUrl }] : null
            }
        };
    },

    async kol(url) {
        const page = await axios.get('https://kol.id/download-video/instagram', {
            timeout: TIMEOUT,
            headers: { 'User-Agent': UA }
        });

        const cookies = (page.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
        const token = page.data.match(/name="_token"[^>]*value="([^"]+)"/)?.[1]
            || page.data.match(/name="csrf-token"[^>]*content="([^"]+)"/)?.[1];

        if (!token || !cookies) {
            throw new Error('Failed to initialize KOL session token');
        }

        const headers = {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'X-Requested-With': 'XMLHttpRequest',
            'Cookie': cookies,
            'Origin': 'https://kol.id',
            'Referer': 'https://kol.id/download-video/instagram',
            'User-Agent': UA
        };

        const submit = await axios.post(
            'https://kol.id/api/v2/downloader/instagram',
            new URLSearchParams({ url, _token: token }).toString(),
            { timeout: TIMEOUT, headers }
        );

        let result = submit.data?.data;
        if (result?.status === 'queued' && result?.status_url) {
            const delayMs = Math.min((result.poll_after || 3) * 1000, 4000);
            for (let i = 0; i < 5; i++) {
                await sleep(delayMs);
                const poll = await axios.get(result.status_url, { timeout: TIMEOUT, headers });
                result = poll.data?.data;
                if (result?.status === 'completed') break;
                if (result?.status === 'failed') {
                    throw new Error(poll.data?.meta?.message || 'KOL job failed');
                }
            }
        }

        if (result?.status !== 'completed' || (!result?.video_url && !result?.slides?.length)) {
            throw new Error(submit.data?.meta?.message || 'KOL did not return completed media');
        }

        const slides = Array.isArray(result.slides) && result.slides.length
            ? result.slides.map((s) => ({
                type: s.type || 'image',
                quality: s.quality || null,
                url: s.url,
                thumbnail: extractKolThumb(s.thumbnail)
            }))
            : null;

        return {
            status: 'success',
            provider: 'kol',
            mediaInfo: {
                title: result.title || null,
                type: result.type || (slides ? 'carousel' : 'video'),
                author: result.author || null,
                thumbnail: extractKolThumb(result.thumbnail),
                filename: null
            },
            download: {
                video_url: result.video_url || null,
                slides
            }
        };
    }
};

const PROVIDER_NAMES = Object.keys(PROVIDERS);

async function fetchInstagram(url, provider = 'auto') {
    const target = provider.toLowerCase();

    if (target !== 'auto') {
        if (!PROVIDERS[target]) {
            return {
                status: 'error',
                code: 400,
                message: `Provider '${provider}' is not available. Valid options: auto, ${PROVIDER_NAMES.join(', ')}`
            };
        }
        try {
            return await PROVIDERS[target](url);
        } catch (error) {
            const detail = error.response?.data?.meta?.message || error.response?.data?.message || error.message;
            console.error(`[index.js -> fetchInstagram] Provider '${target}' failed | url=${url} | status=${error.response?.status || 'ERR'} | error=${detail}`);
            return { status: 'error', provider: target, message: detail };
        }
    }

    // Prefer 'kol' first for /p/ posts (supports multi-slide carousels), 'igexport' first for reels/videos.
    const order = /\/p\//i.test(url) ? ['kol', 'igexport'] : PROVIDER_NAMES;
    const errors = [];
    for (const name of order) {
        try {
            return await PROVIDERS[name](url);
        } catch (error) {
            const detail = error.response?.data?.meta?.message || error.response?.data?.message || error.message;
            console.error(`[index.js -> fetchInstagram] Fallback '${name}' failed | url=${url} | status=${error.response?.status || 'ERR'} | error=${detail}`);
            errors.push(`${name}: ${detail}`);
        }
    }

    return { status: 'error', message: `All providers failed (${errors.join(' | ')})` };
}

app.get('/api/instagram', async (req, res) => {
    const { url, provider = 'auto' } = req.query;
    if (!url) {
        return res.status(400).json({
            status: 'error',
            message: "The 'url' parameter is required. Example: /api/instagram?url=INSTAGRAM_URL&provider=auto"
        });
    }

    const data = await fetchInstagram(url, provider);
    if (data.status === 'error') {
        return res.status(data.code || 502).json(data);
    }
    return res.json(data);
});

app.get('/api/providers', (req, res) => {
    res.json({
        status: 'success',
        default: 'auto',
        providers: PROVIDER_NAMES
    });
});

app.get('/', (req, res) => {
    res.json({
        message: 'Multi-Provider Instagram Downloader API (Pure JSON Request) is active.',
        endpoints: {
            download: '/api/instagram?url=YOUR_URL&provider=auto',
            providers: '/api/providers'
        },
        availableProviders: ['auto', ...PROVIDER_NAMES]
    });
});

if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => console.log(`Instagram API Service On at http://localhost:${PORT}`));
}

module.exports = app;
