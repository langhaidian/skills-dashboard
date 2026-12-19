'use client';

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import clsx from 'clsx';
import {
    DEFAULT_LOCALE,
    LOCALE_STORAGE_KEY,
    getHtmlLang,
    readStoredLocale,
    translate,
    writeStoredLocale,
    type Locale,
    type TranslationKey,
    type TranslationParams,
} from '../lib/i18n';

export interface LocaleContextType {
    locale: Locale;
    setLocale: (next: Locale) => void;
    toggleLocale: () => void;
    t: (key: TranslationKey, params?: TranslationParams) => string;
}

const LocaleContext = createContext<LocaleContextType>({
    locale: DEFAULT_LOCALE,
    setLocale: () => {},
    toggleLocale: () => {},
    t: (key, params) => translate(DEFAULT_LOCALE, key, params),
});

const localeListeners = new Set<() => void>();

function subscribeLocale(listener: () => void): () => void {
    localeListeners.add(listener);
    const onStorage = (event: StorageEvent) => {
        if (event.key === LOCALE_STORAGE_KEY) {
            listener();
        }
    };
    window.addEventListener('storage', onStorage);
    return () => {
        localeListeners.delete(listener);
        window.removeEventListener('storage', onStorage);
    };
}

function getLocaleSnapshot(): Locale {
    return readStoredLocale();
}

function getServerLocaleSnapshot(): Locale {
    return DEFAULT_LOCALE;
}

function applyLocaleToDocument(locale: Locale) {
    if (typeof document !== 'undefined') {
        document.documentElement.lang = getHtmlLang(locale);
    }
}

export function useLocale(): LocaleContextType {
    return useContext(LocaleContext);
}

export function LocaleProvider({ children }: { children: ReactNode }) {
    const locale = useSyncExternalStore(
        subscribeLocale,
        getLocaleSnapshot,
        getServerLocaleSnapshot
    );

    useEffect(() => {
        applyLocaleToDocument(locale);
    }, [locale]);

    const setLocale = useCallback((next: Locale) => {
        writeStoredLocale(next);
        applyLocaleToDocument(next);
        localeListeners.forEach((listener) => listener());
    }, []);

    const toggleLocale = useCallback(() => {
        setLocale(locale === 'zh' ? 'en' : 'zh');
    }, [locale, setLocale]);

    const t = useCallback(
        (key: TranslationKey, params?: TranslationParams) => translate(locale, key, params),
        [locale]
    );

    const value = useMemo(
        () => ({ locale, setLocale, toggleLocale, t }),
        [locale, setLocale, toggleLocale, t]
    );

    return (
        <LocaleContext.Provider value={value}>
            {children}
        </LocaleContext.Provider>
    );
}

export function LanguageSwitcher({ className = '' }: { className?: string }) {
    const { locale, setLocale, t } = useLocale();

    return (
        <div
            role="group"
            aria-label={t('locale.switchAria')}
            className={clsx(
                'inline-flex items-center h-7 rounded-md bg-surface border border-border p-0.5 shrink-0 select-none',
                className
            )}
        >
            <button
                type="button"
                onClick={() => setLocale('zh')}
                aria-pressed={locale === 'zh'}
                title={t('locale.switchToZh')}
                className={clsx(
                    'h-full px-1.5 rounded text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap leading-none',
                    locale === 'zh'
                        ? 'bg-accent-soft text-accent border border-accent/25 font-medium'
                        : 'text-text-secondary hover:text-text-primary border border-transparent'
                )}
            >
                中文
            </button>
            <button
                type="button"
                onClick={() => setLocale('en')}
                aria-pressed={locale === 'en'}
                title={t('locale.switchToEn')}
                className={clsx(
                    'h-full px-1.5 rounded text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap leading-none',
                    locale === 'en'
                        ? 'bg-accent-soft text-accent border border-accent/25 font-medium'
                        : 'text-text-secondary hover:text-text-primary border border-transparent'
                )}
            >
                EN
            </button>
        </div>
    );
}
