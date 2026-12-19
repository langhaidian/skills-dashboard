'use client';

import { createContext, useContext, useEffect, useSyncExternalStore, ReactNode } from 'react';

type Theme = 'dark' | 'light';

interface ThemeContextType {
    theme: Theme;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
    theme: 'dark',
    toggleTheme: () => { },
});

const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
    themeListeners.add(listener);
    const onStorage = (event: StorageEvent) => {
        if (event.key === 'theme') {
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
        const stored = localStorage.getItem('theme');
        return stored === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
}

function getServerThemeSnapshot(): Theme {
    return 'dark';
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
        document.documentElement.className = theme;
    }, [theme]);

    const toggleTheme = () => {
        const next: Theme = theme === 'dark' ? 'light' : 'dark';
        try {
            localStorage.setItem('theme', next);
        } catch {
            // Ignore storage access errors in restricted environments
        }
        document.documentElement.className = next;
        themeListeners.forEach((listener) => listener());
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function ThemeToggleButton() {
    const { theme, toggleTheme } = useTheme();

    return (
        <button
            onClick={toggleTheme}
            className="text-text-secondary hover:text-white transition-colors p-1 rounded-md hover:bg-surface"
            title={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
        >
            {theme === 'dark' ? (
                <span className="material-icons-outlined text-[20px]">light_mode</span>
            ) : (
                <span className="material-icons-outlined text-[20px]">dark_mode</span>
            )}
        </button>
    );
}
