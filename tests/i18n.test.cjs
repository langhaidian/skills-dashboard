require('../scripts/register-ts.cjs');

const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const ReactDOMServer = require('react-dom/server');

const {
    DEFAULT_LOCALE,
    LOCALE_STORAGE_KEY,
    translations,
    normalizeLocale,
    getHtmlLang,
    readStoredLocale,
    writeStoredLocale,
    translate,
    getCategoryLabel,
    getCategoryDescription,
} = require('../lib/i18n.ts');
const { SKILL_CATEGORIES } = require('../lib/categories.ts');
const {
    LocaleProvider,
    useLocale,
    LanguageSwitcher,
} = require('../components/LocaleProvider.tsx');

function extractPlaceholders(template) {
    const matches = template.match(/\{(\w+)\}/g) || [];
    return Array.from(new Set(matches)).sort();
}

test('zh and en dictionaries have identical key sets and non-empty strings', () => {
    const zhKeys = Object.keys(translations.zh).sort();
    const enKeys = Object.keys(translations.en).sort();

    assert.ok(zhKeys.length > 0, 'Dictionary should not be empty');
    assert.deepEqual(zhKeys, enKeys, 'zh and en dictionaries must have identical keys');

    for (const key of zhKeys) {
        assert.equal(typeof translations.zh[key], 'string', `zh[${key}] must be a string`);
        assert.equal(typeof translations.en[key], 'string', `en[${key}] must be a string`);
        assert.ok(translations.zh[key].trim().length > 0, `zh[${key}] must be non-empty`);
        assert.ok(translations.en[key].trim().length > 0, `en[${key}] must be non-empty`);
    }
});

test('zh and en translations have matching interpolation placeholders', () => {
    for (const key of Object.keys(translations.zh)) {
        const zhPlaceholders = extractPlaceholders(translations.zh[key]);
        const enPlaceholders = extractPlaceholders(translations.en[key]);
        assert.deepEqual(
            zhPlaceholders,
            enPlaceholders,
            `Placeholder mismatch for key "${key}": zh=${JSON.stringify(zhPlaceholders)} en=${JSON.stringify(enPlaceholders)}`
        );
    }
});

test('translate resolves both locales and interpolates parameters', () => {
    assert.equal(translate('zh', 'nav.dashboard'), '仪表盘');
    assert.equal(translate('en', 'nav.dashboard'), 'Dashboard');

    assert.equal(
        translate('zh', 'explorer.footerCount', { filtered: 12, total: 100 }),
        '显示 12 / 100 个 Skills'
    );
    assert.equal(
        translate('en', 'explorer.footerCount', { filtered: 12, total: 100 }),
        '12 of 100 skills'
    );

    // Unprovided placeholders are left intact rather than becoming "undefined"
    assert.equal(
        translate('en', 'explorer.footerCount', { filtered: 5 }),
        '5 of {total} skills'
    );
});

test('normalizeLocale and getHtmlLang handle variants and invalid values', () => {
    assert.equal(DEFAULT_LOCALE, 'zh');
    assert.equal(normalizeLocale('zh'), 'zh');
    assert.equal(normalizeLocale('zh-CN'), 'zh');
    assert.equal(normalizeLocale('zh-TW'), 'zh');
    assert.equal(normalizeLocale('en'), 'en');
    assert.equal(normalizeLocale('EN-US'), 'en');
    assert.equal(normalizeLocale('  en  '), 'en');
    assert.equal(normalizeLocale('fr'), 'zh');
    assert.equal(normalizeLocale(''), 'zh');
    assert.equal(normalizeLocale(null), 'zh');
    assert.equal(normalizeLocale(undefined), 'zh');
    assert.equal(normalizeLocale(123, 'en'), 'en');

    assert.equal(getHtmlLang('zh'), 'zh-CN');
    assert.equal(getHtmlLang('en'), 'en');
});

test('readStoredLocale and writeStoredLocale persist locale safely', () => {
    const backing = new Map();
    const mockStorage = {
        getItem: (k) => (backing.has(k) ? backing.get(k) : null),
        setItem: (k, v) => backing.set(k, String(v)),
    };

    // Empty storage defaults to zh
    assert.equal(readStoredLocale(mockStorage), 'zh');

    // Write and read en
    writeStoredLocale('en', mockStorage);
    assert.equal(backing.get(LOCALE_STORAGE_KEY), 'en');
    assert.equal(readStoredLocale(mockStorage), 'en');

    // Write and read zh
    writeStoredLocale('zh', mockStorage);
    assert.equal(backing.get(LOCALE_STORAGE_KEY), 'zh');
    assert.equal(readStoredLocale(mockStorage), 'zh');

    // Invalid stored value falls back cleanly
    backing.set(LOCALE_STORAGE_KEY, 'invalid-locale');
    assert.equal(readStoredLocale(mockStorage), 'zh');

    // Throwing storage does not crash
    const brokenStorage = {
        getItem: () => {
            throw new Error('storage disabled');
        },
        setItem: () => {
            throw new Error('storage disabled');
        },
    };
    assert.equal(readStoredLocale(brokenStorage), 'zh');
    assert.doesNotThrow(() => writeStoredLocale('en', brokenStorage));
});

test('getCategoryLabel and getCategoryDescription cover all SKILL_CATEGORIES', () => {
    for (const category of SKILL_CATEGORIES) {
        const { key } = category;
        const zhLabel = getCategoryLabel('zh', key);
        const enLabel = getCategoryLabel('en', key);
        const zhDesc = getCategoryDescription('zh', key);
        const enDesc = getCategoryDescription('en', key);

        assert.ok(zhLabel && zhLabel !== key, `Missing zh label for category ${key}`);
        assert.ok(enLabel && enLabel !== key, `Missing en label for category ${key}`);
        assert.ok(zhDesc.length > 0, `Missing zh description for category ${key}`);
        assert.ok(enDesc.length > 0, `Missing en description for category ${key}`);
    }

    assert.equal(getCategoryLabel('en', 'unknown-cat', 'Fallback'), 'Fallback');
    assert.equal(getCategoryDescription('en', 'unknown-cat', 'Fallback Desc'), 'Fallback Desc');
});

test('LocaleProvider, useLocale, and LanguageSwitcher render default zh locale in SSR', () => {
    function SampleConsumer() {
        const { locale, t } = useLocale();
        return React.createElement(
            'div',
            null,
            React.createElement('span', { 'data-locale': locale }, t('nav.dashboard')),
            React.createElement(LanguageSwitcher)
        );
    }

    const html = ReactDOMServer.renderToStaticMarkup(
        React.createElement(LocaleProvider, null, React.createElement(SampleConsumer))
    );

    assert.match(html, /data-locale="zh"/);
    assert.match(html, /仪表盘/);
    assert.match(html, /aria-pressed="true"[^>]*>中文</);
    assert.match(html, /aria-pressed="false"[^>]*>EN</);
});
