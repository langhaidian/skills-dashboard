import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface EmptyStateProps {
    icon?: string;
    badge?: string;
    title: string;
    description: string;
    action?: ReactNode;
    secondaryAction?: ReactNode;
    className?: string;
}

export function EmptyState({
    icon = 'inbox',
    badge,
    title,
    description,
    action,
    secondaryAction,
    className,
}: EmptyStateProps) {
    return (
        <div
            className={clsx(
                'flex flex-col items-center justify-center text-center bg-surface border border-border rounded-md px-6 py-10 max-w-lg w-full mx-auto',
                className
            )}
        >
            <div className="h-11 w-11 rounded-md bg-background border border-border flex items-center justify-center mb-4 text-text-secondary">
                <span className="material-icons-outlined text-[22px]" aria-hidden="true">
                    {icon}
                </span>
            </div>

            {badge && (
                <span className="mono-label text-accent bg-accent-soft border border-accent/25 px-2 py-0.5 rounded mb-2.5">
                    {badge}
                </span>
            )}

            <h2 className="text-base font-semibold text-text-primary tracking-tight">
                {title}
            </h2>

            <p className="text-xs text-text-secondary leading-relaxed mt-1.5 max-w-sm">
                {description}
            </p>

            {(action || secondaryAction) && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                    {action}
                    {secondaryAction}
                </div>
            )}
        </div>
    );
}
