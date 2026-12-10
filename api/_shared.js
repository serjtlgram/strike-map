const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SITE_URL = 'https://sanctions-two.vercel.app';
const SUPPORTED_LANGS = ['en', 'ru', 'uk'];
const VALID_SECTIONS = ['npz', 'wb', 'ozon'];

let cachedStrikeStore = null;
let cachedIndexHtml = null;

function parseRuDateToIso(dateStr) {
    if (!dateStr) return null;
    const parts = String(dateStr).trim().split('.');
    if (parts.length !== 3) return null;
    const [dd, mm, yyyy] = parts;
    if (!/^\d{2}$/.test(dd) || !/^\d{2}$/.test(mm) || !/^\d{4}$/.test(yyyy)) return null;
    return `${yyyy}-${mm}-${dd}`;
}

function loadStrikeData() {
    if (cachedStrikeStore) return cachedStrikeStore;
    const dataPath = path.join(process.cwd(), 'data.js');
    const rawCode = fs.readFileSync(dataPath, 'utf8');
    const strikes = vm.runInNewContext(`${rawCode}\n;strikeData;`, {});
    if (!Array.isArray(strikes)) {
        throw new Error('strikeData is not an array');
    }

    const byId = new Map();
    let latestIsoDate = '2026-12-09';
    let maxNumericDate = -1;

    for (const item of strikes) {
        if (!item || item.id === undefined || item.id === null) continue;
        byId.set(String(item.id), item);
        const iso = parseRuDateToIso(item.date);
        if (iso) {
            const numeric = Number(iso.replace(/-/g, ''));
            if (numeric > maxNumericDate) {
                maxNumericDate = numeric;
                latestIsoDate = iso;
            }
        }
    }

    cachedStrikeStore = {
        strikes,
        byId,
        latestIsoDate,
        totalCount: strikes.length
    };
    return cachedStrikeStore;
}

function loadIndexHtml() {
    if (cachedIndexHtml) return cachedIndexHtml;
    const indexPath = path.join(process.cwd(), 'index.html');
    cachedIndexHtml = fs.readFileSync(indexPath, 'utf8');
    return cachedIndexHtml;
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function truncateText(str, maxLen = 160) {
    const clean = String(str || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLen) return clean;
    return clean.slice(0, maxLen - 3).trimEnd() + '...';
}

function getStrikePhotos(strike) {
    if (!strike) return [];
    const list = [];
    if (Array.isArray(strike.images)) {
        for (const src of strike.images) {
            if (src && !String(src).toLowerCase().endsWith('.mp4')) {
                list.push(String(src).replace(/^\/+/, ''));
            }
        }
    }
    if (strike.image && !String(strike.image).toLowerCase().endsWith('.mp4')) {
        const clean = String(strike.image).replace(/^\/+/, '');
        if (!list.includes(clean)) list.push(clean);
    }
    return list;
}

function getFirstPhotoUrl(strike) {
    const photos = getStrikePhotos(strike);
    if (photos.length > 0) {
        return `${SITE_URL}/${photos[0]}`;
    }
    return `${SITE_URL}/og-image.jpg`;
}

module.exports = {
    SITE_URL,
    SUPPORTED_LANGS,
    VALID_SECTIONS,
    parseRuDateToIso,
    loadStrikeData,
    loadIndexHtml,
    escapeHtml,
    escapeXml,
    truncateText,
    getStrikePhotos,
    getFirstPhotoUrl
};
