'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from './CommandPalette';

const SIDEBAR_STORAGE_KEY = 'skills-ide-sidebar-collapsed';
const sidebarListeners = new Set<() => void>();

function subscribeSidebarCollapsed(listener: () => void): () => void {
    sidebarListeners.add(listener);
    const onStorage = (event: StorageEvent) => {
        if (event.key === SIDEBAR_STORAGE_KEY) {
            listener();
        }
    };
    window.addEventListener('storage', onStorage);
    return () => {
        sidebarListeners.delete(listener);
        window.removeEventListener('storage', onStorage);
    };
}

function getSidebarCollapsedSnapshot(): boolean {
    try {
        return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

function getServerSidebarCollapsedSnapshot(): boolean {
    return false;
}

export function AppShell({ children }: { children: React.ReactNode }) {
    const sidebarCollapsed = useSyncExternalStore(
        subscribeSidebarCollapsed,
        getSidebarCollapsedSnapshot,
        getServerSidebarCollapsedSnapshot
    );
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

    const toggleSidebarCollapsed = useCallback(() => {
        const next = !getSidebarCollapsedSnapshot();
        try {
            localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        } catch {
            // Ignore storage access errors in restricted environments
        }
        sidebarListeners.forEach((listener) => listener());
    }, []);

    // Global Cmd+K / Ctrl+K shortcut for Command Palette
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setCommandPaletteOpen((prev) => !prev);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <div className="flex h-screen w-screen overflow-hidden bg-background text-text-primary">
            <Sidebar
                collapsed={sidebarCollapsed}
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                onToggleCollapse={toggleSidebarCollapsed}
            />

            <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
                <TopBar
                    sidebarCollapsed={sidebarCollapsed}
                    onToggleSidebar={toggleSidebarCollapsed}
                    onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
                    onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />

                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                    {children}
                </div>
            </div>

            <CommandPalette
                isOpen={commandPaletteOpen}
                onClose={() => setCommandPaletteOpen(false)}
                sidebarCollapsed={sidebarCollapsed}
                onToggleSidebar={toggleSidebarCollapsed}
            />
        </div>
    );
}
