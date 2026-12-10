const {
    SITE_URL,
    SUPPORTED_LANGS,
    VALID_SECTIONS,
    parseRuDateToIso,
    loadStrikeData,
    loadIndexHtml,
    escapeHtml,
    truncateText,
    getFirstPhotoUrl
} = require('./_shared');

const SECTION_META = {
    home: {
        en: {
            title: 'Deep Strike Map — Struck Military, Oil & Industrial Facilities in Russia (OSINT)',
            description: 'Interactive OSINT map of {count}+ struck military, oil refining, energy, and industrial facilities in Russia with geolocation, dates, photos, and videos.'
        },
        ru: {
            title: 'Карта ударов по РФ — Поражённые военные, НПЗ и промышленные объекты (OSINT)',
            description: 'Интерактивная OSINT-карта {count}+ ударов по военным объектам, НПЗ, нефтебазам, заводам ВПК, аэродромам и складам в России с фото, видео и геолокацией.'
        },
        uk: {
            title: 'Карта ударів по РФ — Уражені військові, НПЗ та промислові об’єкти (OSINT)',
            description: 'Інтерактивна OSINT-карта {count}+ ударів по військових об’єктах, НПЗ, нафтобазах, заводах ВПК, аеродромах та складах у Росії з фото, відео та геолокацією.'
        }
    },
    npz: {
        en: {
            title: '35 Largest Russian Oil Refineries (NPZ) — Strike Status & Capacity | Deep Strike Map',
            description: 'Ranking of the 35 largest Russian oil refineries by refining capacity (~317.7M tons/yr), drone strike status, and operational impact.'
        },
        ru: {
            title: '35 крупнейших НПЗ России — карта ударов, статус и мощность | Карта ударов',
            description: 'Рейтинг 35 крупнейших нефтеперерабатывающих заводов России по мощности переработки (~317.7 млн т/год), статус поражения и вывода из строя.'
        },
        uk: {
            title: '35 найбільших НПЗ Росії — карта ударів, статус та потужність | Карта ударів',
            description: 'Рейтинг 35 найбільших нафтопереробних заводів Росії за потужністю переробки (~317.7 млн т/рік), статус ураження та виведення з ладу.'
        }
    },
    wb: {
        en: {
            title: 'Largest Wildberries Warehouses in Russia — Strike & Fire Status | Deep Strike Map',
            description: 'Tracking the largest Wildberries fulfillment centers in Russia (45,000+ m²) by area, strike status, fires, and operational disruptions.'
        },
        ru: {
            title: 'Крупнейшие склады Wildberries в России — статус ударов и пожаров | Карта ударов',
            description: 'Мониторинг крупнейших логистических центров и складов Wildberries от 45 000 м²: площадь, статус поражения и пожаров.'
        },
        uk: {
            title: 'Найбільші склади Wildberries у Росії — статус ударів та пожеж | Карта ударів',
            description: 'Моніторинг найбільших логістичних центрів і складів Wildberries від 45 000 м²: площа, статус ураження та пожеж.'
        }
    },
    ozon: {
        en: {
            title: 'Largest Ozon Warehouses in Russia — Strike & Fire Status | Deep Strike Map',
            description: 'Tracking the largest Ozon fulfillment centers in Russia (45,000+ m²) by area, strike status, fires, and operational disruptions.'
        },
        ru: {
            title: 'Крупнейшие склады Ozon в России — статус ударов и пожаров | Карта ударов',
            description: 'Мониторинг крупнейших фулфилмент-центров и складов Ozon от 45 000 м²: площадь, статус поражения и пожаров.'
        },
        uk: {
            title: 'Найбільші склади Ozon у Росії — статус ударів та пожеж | Карта ударів',
            description: 'Моніторинг найбільших фулфілмент-центрів і складів Ozon від 45 000 м²: площа, статус ураження та пожеж.'
        }
    }
};

const OG_LOCALE = {
    en: 'en_US',
    ru: 'ru_RU',
    uk: 'uk_UA'
};

function buildUrlForRoute(lang, section, id) {
    const prefix = lang ? `/${lang}` : '';
    if (id) return `${SITE_URL}${prefix}/strike/${id}`;
    if (section) return `${SITE_URL}${prefix}/${section}`;
    return `${SITE_URL}${prefix}/`;
}

function buildSeoHead({ lang, effectiveLang, section, strike, totalCount, latestIsoDate, notFoundId }) {
    if (notFoundId) {
        const title = 'Facility Not Found (404) | Deep Strike Map';
        return [
            `<title>${escapeHtml(title)}</title>`,
            `<meta name="description" content="Requested strike record was not found.">`,
            `<meta name="robots" content="noindex, follow">`,
            `<link rel="canonical" href="${SITE_URL}/">`
        ].join('\n    ');
    }

    let title;
    let description;
    let ogType = 'website';
    let ogImage = `${SITE_URL}/og-image.jpg`;
    let canonicalUrl;
    let hreflangEn;
    let hreflangRu;
    let hreflangUk;
    let hreflangDefault;
    let jsonLdGraph = [];

    if (strike) {
        const loc = strike[effectiveLang] || strike.en || strike.ru || {};
        const target = loc.target || `Strike #${strike.id}`;
        const region = loc.region || '';
        const dateStr = strike.date || '';
        const isoDate = parseRuDateToIso(dateStr) || latestIsoDate;

        title = `${target}${dateStr ? ' (' + dateStr + ')' : ''}${region ? ' — ' + region : ''} | Deep Strike Map`;
        description = truncateText(loc.details || `${target} — ${region}`, 160);
        ogType = 'article';
        ogImage = getFirstPhotoUrl(strike);

        canonicalUrl = buildUrlForRoute(lang || effectiveLang, null, strike.id);
        hreflangEn = buildUrlForRoute('en', null, strike.id);
        hreflangRu = buildUrlForRoute('ru', null, strike.id);
        hreflangUk = buildUrlForRoute('uk', null, strike.id);
        hreflangDefault = buildUrlForRoute('en', null, strike.id);

        const articleSchema = {
            '@type': 'NewsArticle',
            headline: title,
            description,
            datePublished: isoDate,
            dateModified: isoDate,
            inLanguage: effectiveLang,
            image: [ogImage],
            mainEntityOfPage: canonicalUrl,
            author: {
                '@type': 'Organization',
                name: 'Deep Strike Map (OSINT)'
            },
            publisher: {
                '@type': 'Organization',
                name: 'Deep Strike Map',
                logo: {
                    '@type': 'ImageObject',
                    url: `${SITE_URL}/icon-512.png`
                }
            }
        };

        if (typeof strike.lat === 'number' && typeof strike.lng === 'number') {
            articleSchema.contentLocation = {
                '@type': 'Place',
                name: region || target,
                geo: {
                    '@type': 'GeoCoordinates',
                    latitude: strike.lat,
                    longitude: strike.lng
                }
            };
        }

        const breadcrumbSchema = {
            '@type': 'BreadcrumbList',
            itemListElement: [
                {
                    '@type': 'ListItem',
                    position: 1,
                    name: 'Deep Strike Map',
                    item: buildUrlForRoute(lang || effectiveLang, null, null)
                },
                {
                    '@type': 'ListItem',
                    position: 2,
                    name: target,
                    item: canonicalUrl
                }
            ]
        };

        jsonLdGraph = [articleSchema, breadcrumbSchema];
    } else if (section && SECTION_META[section]) {
        const meta = SECTION_META[section][effectiveLang] || SECTION_META[section].en;
        title = meta.title;
        description = meta.description;

        canonicalUrl = buildUrlForRoute(lang || null, section, null);
        hreflangEn = buildUrlForRoute('en', section, null);
        hreflangRu = buildUrlForRoute('ru', section, null);
        hreflangUk = buildUrlForRoute('uk', section, null);
        hreflangDefault = buildUrlForRoute(null, section, null);

        jsonLdGraph = [
            {
                '@type': 'WebPage',
                '@id': `${canonicalUrl}#webpage`,
                url: canonicalUrl,
                name: title,
                description,
                inLanguage: effectiveLang,
                dateModified: latestIsoDate
            },
            {
                '@type': 'Dataset',
                '@id': `${SITE_URL}/#dataset`,
                name: 'OSINT Dataset of Struck Industrial and Military Facilities in Russia',
                url: SITE_URL,
                dateModified: latestIsoDate
            }
        ];
    } else {
        const meta = SECTION_META.home[effectiveLang] || SECTION_META.home.en;
        title = meta.title;
        description = meta.description.replace('{count}', String(totalCount));

        canonicalUrl = buildUrlForRoute(lang || null, null, null);
        hreflangEn = buildUrlForRoute('en', null, null);
        hreflangRu = buildUrlForRoute('ru', null, null);
        hreflangUk = buildUrlForRoute('uk', null, null);
        hreflangDefault = `${SITE_URL}/`;

        jsonLdGraph = [
            {
                '@type': 'WebSite',
                '@id': `${SITE_URL}/#website`,
                url: `${SITE_URL}/`,
                name: 'Deep Strike Map — Struck Facilities in Russia',
                inLanguage: ['en', 'ru', 'uk']
            },
            {
                '@type': 'WebApplication',
                '@id': `${SITE_URL}/#app`,
                name: 'Deep Strike Map',
                url: canonicalUrl,
                applicationCategory: 'ReferenceApplication',
                operatingSystem: 'All',
                inLanguage: ['en', 'ru', 'uk'],
                description
            },
            {
                '@type': 'Dataset',
                '@id': `${SITE_URL}/#dataset`,
                name: 'OSINT Dataset of Struck Industrial and Military Facilities in Russia',
                description,
                url: canonicalUrl,
                dateModified: latestIsoDate,
                inLanguage: ['en', 'ru', 'uk'],
                spatialCoverage: {
                    '@type': 'Place',
                    name: 'Russia'
                }
            }
        ];
    }

    const altLocales = SUPPORTED_LANGS
        .filter((l) => l !== effectiveLang)
        .map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`)
        .join('\n    ');

    const jsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': jsonLdGraph
    }).replace(/</g, '\\u003c');

    return [
        `<title>${escapeHtml(title)}</title>`,
        `<meta name="description" content="${escapeHtml(description)}">`,
        `<meta name="robots" content="index, follow, max-image-preview:large">`,
        `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`,
        `<link rel="alternate" hreflang="en" href="${escapeHtml(hreflangEn)}">`,
        `<link rel="alternate" hreflang="ru" href="${escapeHtml(hreflangRu)}">`,
        `<link rel="alternate" hreflang="uk" href="${escapeHtml(hreflangUk)}">`,
        `<link rel="alternate" hreflang="x-default" href="${escapeHtml(hreflangDefault)}">`,
        `<meta property="og:type" content="${ogType}">`,
        `<meta property="og:site_name" content="Deep Strike Map">`,
        `<meta property="og:title" content="${escapeHtml(title)}">`,
        `<meta property="og:description" content="${escapeHtml(description)}">`,
        `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
        `<meta property="og:image" content="${escapeHtml(ogImage)}">`,
        `<meta property="og:locale" content="${OG_LOCALE[effectiveLang] || 'en_US'}">`,
        altLocales,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${escapeHtml(title)}">`,
        `<meta name="twitter:description" content="${escapeHtml(description)}">`,
        `<meta name="twitter:image" content="${escapeHtml(ogImage)}">`,
        `<script type="application/ld+json">${jsonLd}</script>`
    ].join('\n    ');
}

function buildNoscriptBlock({ effectiveLang, section, strike, strikes, notFoundId }) {
    if (notFoundId) {
        return [
            '<noscript>',
            '    <main style="padding:24px;max-width:900px;margin:0 auto;font-family:sans-serif;">',
            '        <h1>Strike record not found</h1>',
            '        <p><a href="/">Return to Deep Strike Map</a></p>',
            '    </main>',
            '</noscript>'
        ].join('\n    ');
    }

    if (strike) {
        const loc = strike[effectiveLang] || strike.en || strike.ru || {};
        const photo = getFirstPhotoUrl(strike);
        const navPrefix = `/${effectiveLang}`;
        return [
            '<noscript>',
            '    <article style="padding:24px;max-width:900px;margin:0 auto;font-family:sans-serif;line-height:1.6;">',
            `        <h1>${escapeHtml(loc.target || '')}</h1>`,
            `        <p><strong>${escapeHtml(strike.date || '')}</strong> — ${escapeHtml(loc.region || '')}</p>`,
            loc.category ? `        <p>Category: ${escapeHtml(loc.category)}</p>` : '',
            loc.weapon ? `        <p>Weapon: ${escapeHtml(loc.weapon)}</p>` : '',
            strike.distance !== undefined && strike.distance !== null ? `        <p>Distance from front line: ~${escapeHtml(String(strike.distance))} km</p>` : '',
            `        <p>${escapeHtml(loc.details || '')}</p>`,
            loc.source ? `        <p>Source: ${escapeHtml(loc.source)}</p>` : '',
            photo && !photo.endsWith('/og-image.jpg') ? `        <p><img src="${escapeHtml(photo)}" alt="${escapeHtml(loc.target || '')}" style="max-width:100%;height:auto;"></p>` : '',
            `        <p><a href="${navPrefix}/">All facilities on Deep Strike Map</a></p>`,
            '    </article>',
            '</noscript>'
        ].filter(Boolean).join('\n    ');
    }

    const navPrefix = `/${effectiveLang}`;
    const meta = (section && SECTION_META[section] ? SECTION_META[section][effectiveLang] : SECTION_META.home[effectiveLang]) || SECTION_META.home.en;
    const recentLinks = strikes.slice(0, 30).map((s) => {
        const loc = s[effectiveLang] || s.en || s.ru || {};
        return `<li><a href="${navPrefix}/strike/${s.id}">${escapeHtml(s.date || '')} — ${escapeHtml(loc.target || '')} (${escapeHtml(loc.region || '')})</a></li>`;
    }).join('\n            ');

    return [
        '<noscript>',
        '    <main style="padding:24px;max-width:900px;margin:0 auto;font-family:sans-serif;line-height:1.6;">',
        `        <h1>${escapeHtml(meta.title)}</h1>`,
        `        <p>${escapeHtml(meta.description.replace('{count}', String(strikes.length)))}</p>`,
        '        <nav>',
        '            <a href="/en/">English</a> | <a href="/ru/">Русский</a> | <a href="/uk/">Українська</a> |',
        `            <a href="${navPrefix}/npz">NPZ</a> | <a href="${navPrefix}/wb">Wildberries</a> | <a href="${navPrefix}/ozon">Ozon</a>`,
        '        </nav>',
        `        <ul>\n            ${recentLinks}\n        </ul>`,
        '    </main>',
        '</noscript>'
    ].join('\n    ');
}

module.exports = function handler(req, res) {
    try {
        const query = req.query || {};
        const rawLang = typeof query.lang === 'string' ? query.lang.toLowerCase() : '';
        const lang = SUPPORTED_LANGS.includes(rawLang) ? rawLang : null;
        const effectiveLang = lang || 'en';

        const rawSection = typeof query.section === 'string' ? query.section.toLowerCase() : '';
        const section = VALID_SECTIONS.includes(rawSection) ? rawSection : null;

        const rawId = typeof query.id === 'string' ? query.id.trim() : '';
        const { strikes, byId, latestIsoDate, totalCount } = loadStrikeData();
        const strike = rawId ? byId.get(rawId) || null : null;
        const notFoundId = Boolean(rawId && !strike);

        const seoHead = buildSeoHead({
            lang,
            effectiveLang,
            section,
            strike,
            totalCount,
            latestIsoDate,
            notFoundId
        });

        const noscriptBlock = buildNoscriptBlock({
            effectiveLang,
            section,
            strike,
            strikes,
            notFoundId
        });

        let html = loadIndexHtml();
        html = html.replace(/<html\s+lang="[^"]*">/i, `<html lang="${effectiveLang}">`);
        html = html.replace(
            /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/,
            `<!-- SEO_HEAD_START -->\n    ${seoHead}\n    <!-- SEO_HEAD_END -->`
        );
        html = html.replace(
            /<!-- SEO_NOSCRIPT_START -->[\s\S]*?<!-- SEO_NOSCRIPT_END -->/,
            `<!-- SEO_NOSCRIPT_START -->\n    ${noscriptBlock}\n    <!-- SEO_NOSCRIPT_END -->`
        );

        const initialRouteScript = `<script>window.__INITIAL_ROUTE__=${JSON.stringify({
            lang: lang || null,
            section: section || null,
            id: strike ? String(strike.id) : null
        })};</script>`;
        html = html.replace('</head>', `    ${initialRouteScript}\n</head>`);

        res.statusCode = notFoundId ? 404 : 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader(
            'Cache-Control',
            notFoundId ? 'public, s-maxage=300' : 'public, s-maxage=3600, stale-while-revalidate=86400'
        );
        res.end(html);
    } catch (err) {
        console.error('SEO render error:', err);
        res.statusCode = 500;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Internal Server Error');
    }
};
