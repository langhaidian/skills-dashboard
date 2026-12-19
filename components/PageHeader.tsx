import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface PageHeaderProps {
    title: string;
    icon?: string;
    iconClassName?: string;
    badge?: ReactNode;
    description?: string;
    metadata?: ReactNode;
    actions?: ReactNode;
    className?: string;
}

export function PageHeader({
    title,
    icon,
    iconClassName,
    badge,
    description,
    metadata,
    actions,
    className,
}: PageHeaderProps) {
    return (
        <header
            className={clsx(
                'border-b border-border bg-background/90 px-5 py-3 shrink-0',
                className
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2.5">
                    {icon && (
                        <span
                            className={clsx(
                                'material-icons-outlined text-[18px] shrink-0 text-text-secondary',
                                iconClassName
                            )}
                            aria-hidden="true"
                        >
                            {icon}
                        </span>
                    )}
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-sm font-semibold tracking-tight text-text-primary truncate">
                                {title}
                            </h1>
                            {badge !== undefined && badge !== null && (
                                typeof badge === 'string' || typeof badge === 'number' ? (
                                    <span className="mono-num text-[11px] text-text-secondary bg-surface border border-border px-1.5 py-0.5 rounded">
                                        {badge}
                                    </span>
                                ) : (
                                    badge
                                )
                            )}
                        </div>
                        {description && (
                            <p className="text-xs text-text-secondary mt-0.5 truncate">
                                {description}
                            </p>
                        )}
                    </div>
                </div>

                {(metadata || actions) && (
                    <div className="flex items-center gap-3 shrink-0">
                        {metadata && (
                            <div className="mono-num text-xs text-text-secondary">
                                {metadata}
                            </div>
                        )}
                        {actions && (
                            <div className="flex items-center gap-2">
                                {actions}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </header>
    );
}
