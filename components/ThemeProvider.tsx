'use client';

import { createContext, useContext, useEffect, useSyncExternalStore, ReactNode } from 'react';
import { useLocale } from './LocaleProvider';

export type Theme = 'dark' | 'light';

interface ThemeContextType {
    theme: Theme;
    setTheme: (next: Theme) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
    theme: 'dark',
    setTheme: () => {},
    toggleTheme: () => {},
});

const THEME_STORAGE_KEY = 'theme';
const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
    themeListeners.add(listener);
    const onStorage = (event: StorageEvent) => {
        if (event.key === THEME_STORAGE_KEY) {
            listener();
        }
    };
    window.addEventListener('storage', onStorage);
    return () => {
        themeListeners.delete(listener);
        window.removeEventListener('storage', onStorage);
    };
}

function getThemeSnapshot(): Theme {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return stored === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
}

function getServerThemeSnapshot(): Theme {
    return 'dark';
}

function applyThemeToDocument(theme: Theme) {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    root.style.colorScheme = theme;
}

export function useTheme() {
    return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    const theme = useSyncExternalStore(
        subscribeTheme,
        getThemeSnapshot,
        getServerThemeSnapshot
    );

    useEffect(() => {
        applyThemeToDocument(theme);
    }, [theme]);

    const setTheme = (next: Theme) => {
        try {
            localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
            // Ignore storage access errors in restricted environments
        }
        applyThemeToDocument(next);
        themeListeners.forEach((listener) => listener());
    };

    const toggleTheme = () => {
        setTheme(theme === 'dark' ? 'light' : 'dark');
    };

    return (
        <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function ThemeToggleButton({ className = '' }: { className?: string }) {
    const { theme, toggleTheme } = useTheme();
    const { t } = useLocale();
    const isDark = theme === 'dark';
    const label = isDark ? t('theme.switchToLight') : t('theme.switchToDark');

    return (
        <button
            type="button"
            onClick={toggleTheme}
            className={`inline-flex items-center justify-center h-7 w-7 rounded-md border border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-hover hover:border-border transition-colors ${className}`}
            title={label}
            aria-label={label}
        >
            <span className="material-icons-outlined text-[18px]" aria-hidden="true">
                {isDark ? 'light_mode' : 'dark_mode'}
            </span>
        </button>
    );
}
