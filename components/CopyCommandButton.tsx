'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useLocale } from './LocaleProvider';

export interface CopyCommandButtonProps {
    command: string;
    variant?: 'inline' | 'terminal';
    label?: string;
    className?: string;
}

export function CopyCommandButton({
    command,
    variant = 'inline',
    label,
    className,
}: CopyCommandButtonProps) {
    const { t } = useLocale();
    const [copied, setCopied] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    const handleCopy = useCallback(
        async (event: React.MouseEvent<HTMLButtonElement>) => {
            event.preventDefault();
            event.stopPropagation();

            let success = false;
            try {
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    await navigator.clipboard.writeText(command);
                    success = true;
                }
            } catch {
                success = false;
            }

            if (!success) {
                try {
                    const textarea = document.createElement('textarea');
                    textarea.value = command;
                    textarea.setAttribute('readonly', '');
                    textarea.style.position = 'fixed';
                    textarea.style.opacity = '0';
                    document.body.appendChild(textarea);
                    textarea.select();
                    success = document.execCommand('copy');
                    document.body.removeChild(textarea);
                } catch {
                    success = false;
                }
            }

            setCopied(true);
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
            timerRef.current = setTimeout(() => {
                setCopied(false);
            }, 1800);
        },
        [command]
    );

    if (variant === 'terminal') {
        const isMultiline = command.includes('\n');
        return (
            <div
                className={clsx(
                    'flex justify-between gap-2 bg-code-bg border border-border rounded-md px-3 py-2.5',
                    isMultiline ? 'items-start' : 'items-center',
                    className
                )}
            >
                <div
                    className={clsx(
                        'flex gap-2 min-w-0 flex-1 overflow-x-auto',
                        isMultiline ? 'items-start' : 'items-center'
                    )}
                >
                    <span
                        className={clsx(
                            'text-xs font-mono text-text-muted select-none shrink-0',
                            isMultiline && 'leading-relaxed'
                        )}
                        aria-hidden="true"
                    >
                        $
                    </span>
                    {isMultiline ? (
                        <pre className="text-xs font-mono text-status-emerald whitespace-pre leading-relaxed m-0">
                            <code>{command}</code>
                        </pre>
                    ) : (
                        <code className="text-xs font-mono text-status-emerald whitespace-nowrap">
                            {command}
                        </code>
                    )}
                </div>
                <button
                    type="button"
                    onClick={handleCopy}
                    aria-label={
                        copied
                            ? t('copy.copiedCommandAria')
                            : t('copy.copyCommandAria', { command })
                    }
                    className={clsx(
                        'inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border transition-colors shrink-0 cursor-pointer whitespace-nowrap',
                        copied
                            ? 'bg-status-emerald-soft border-status-emerald-border text-status-emerald'
                            : 'bg-surface border-border hover:border-border-strong hover:bg-surface-hover text-text-secondary hover:text-text-primary'
                    )}
                >
                    <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                        {copied ? 'check' : 'content_copy'}
                    </span>
                    <span>{copied ? t('copy.copied') : label ?? t('copy.copy')}</span>
                </button>
                <span className="sr-only" aria-live="polite">
                    {copied ? t('copy.copiedLiveRegion') : ''}
                </span>
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={handleCopy}
            title={copied ? t('copy.copiedToast') : t('copy.copyTitle', { command })}
            aria-label={
                copied
                    ? t('copy.copiedCommandAria')
                    : t('copy.copyCommandAria', { command })
            }
            className={clsx(
                'inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-mono border transition-colors shrink-0 cursor-pointer whitespace-nowrap',
                copied
                    ? 'bg-status-emerald-soft border-status-emerald-border text-status-emerald'
                    : 'bg-background/70 border-border hover:border-border-strong hover:bg-surface-hover text-text-muted hover:text-text-primary',
                className
            )}
        >
            <span className="material-icons-outlined text-[13px]" aria-hidden="true">
                {copied ? 'check' : 'content_copy'}
            </span>
            {label && <span>{copied ? t('copy.copied') : label}</span>}
        </button>
    );
}
