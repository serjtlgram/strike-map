const {
    SITE_URL,
    SUPPORTED_LANGS,
    VALID_SECTIONS,
    parseRuDateToIso,
    loadStrikeData,
    escapeXml,
    getStrikePhotos
} = require('./_shared');

function buildHreflangLinks(pathByLang) {
    return [
        ...SUPPORTED_LANGS.map(
            (l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(pathByLang[l])}"/>`
        ),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(pathByLang.default || pathByLang.en)}"/>`
    ].join('\n');
}

function urlEntry({ loc, lastmod, changefreq, priority, alternates, images = [] }) {
    const imageXml = images
        .map(
            (img) =>
                `    <image:image>\n      <image:loc>${escapeXml(img.url)}</image:loc>${
                    img.title ? `\n      <image:title>${escapeXml(img.title)}</image:title>` : ''
                }\n    </image:image>`
        )
        .join('\n');

    return [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : '',
        changefreq ? `    <changefreq>${changefreq}</changefreq>` : '',
        priority ? `    <priority>${priority}</priority>` : '',
        alternates || '',
        imageXml,
        '  </url>'
    ]
        .filter(Boolean)
        .join('\n');
}

module.exports = function handler(req, res) {
    try {
        const { strikes, latestIsoDate } = loadStrikeData();
        const entries = [];

        // 1. Home & language roots
        const homeAlternates = buildHreflangLinks({
            en: `${SITE_URL}/en/`,
            ru: `${SITE_URL}/ru/`,
            uk: `${SITE_URL}/uk/`,
            default: `${SITE_URL}/`
        });

        entries.push(
            urlEntry({
                loc: `${SITE_URL}/`,
                lastmod: latestIsoDate,
                changefreq: 'daily',
                priority: '1.0',
                alternates: homeAlternates
            })
        );
        for (const lang of SUPPORTED_LANGS) {
            entries.push(
                urlEntry({
                    loc: `${SITE_URL}/${lang}/`,
                    lastmod: latestIsoDate,
                    changefreq: 'daily',
                    priority: '1.0',
                    alternates: homeAlternates
                })
            );
        }

        // 2. Thematic sections (NPZ, WB, OZON)
        for (const section of VALID_SECTIONS) {
            const secAlternates = buildHreflangLinks({
                en: `${SITE_URL}/en/${section}`,
                ru: `${SITE_URL}/ru/${section}`,
                uk: `${SITE_URL}/uk/${section}`,
                default: `${SITE_URL}/${section}`
            });
            entries.push(
                urlEntry({
                    loc: `${SITE_URL}/${section}`,
                    lastmod: latestIsoDate,
                    changefreq: 'daily',
                    priority: '0.9',
                    alternates: secAlternates
                })
            );
            for (const lang of SUPPORTED_LANGS) {
                entries.push(
                    urlEntry({
                        loc: `${SITE_URL}/${lang}/${section}`,
                        lastmod: latestIsoDate,
                        changefreq: 'daily',
                        priority: '0.9',
                        alternates: secAlternates
                    })
                );
            }
        }

        // 3. Individual strike pages across all 3 languages
        for (const strike of strikes) {
            if (!strike || strike.id === undefined || strike.id === null) continue;
            const id = String(strike.id);
            const lastmod = parseRuDateToIso(strike.date) || latestIsoDate;
            const photos = getStrikePhotos(strike);
            const strikeAlternates = buildHreflangLinks({
                en: `${SITE_URL}/en/strike/${id}`,
                ru: `${SITE_URL}/ru/strike/${id}`,
                uk: `${SITE_URL}/uk/strike/${id}`,
                default: `${SITE_URL}/en/strike/${id}`
            });

            for (const lang of SUPPORTED_LANGS) {
                const locData = strike[lang] || strike.en || strike.ru || {};
                const images = photos.map((p) => ({
                    url: `${SITE_URL}/${p}`,
                    title: locData.target || ''
                }));
                entries.push(
                    urlEntry({
                        loc: `${SITE_URL}/${lang}/strike/${id}`,
                        lastmod,
                        changefreq: 'monthly',
                        priority: '0.7',
                        alternates: strikeAlternates,
                        images
                    })
                );
            }
        }

        const xml = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
            '        xmlns:xhtml="http://www.w3.org/1999/xhtml"',
            '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
            entries.join('\n'),
            '</urlset>'
        ].join('\n');

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
        res.end(xml);
    } catch (err) {
        console.error('Sitemap generation error:', err);
        res.statusCode = 500;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Internal Server Error');
    }
};
