import React, { useId } from 'react';
import { cn } from '@/lib/utils';

export interface LogoProps {
    className?: string;
    iconClassName?: string;
    wordmarkClassName?: string;
    showWordmark?: boolean;
    size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
    sm: { icon: 'size-6', text: 'text-base' },
    md: { icon: 'size-7', text: 'text-lg' },
    lg: { icon: 'size-9', text: 'text-xl' },
};

export const LogoMark: React.FC<{ className?: string }> = ({ className }) => {
    const uid = useId().replace(/:/g, '');
    const bgId = `zy-bg-${uid}`;
    const borderId = `zy-bd-${uid}`;
    const topId = `zy-top-${uid}`;
    const diagId = `zy-diag-${uid}`;
    const botId = `zy-bot-${uid}`;

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            fill="none"
            className={cn(
                'shrink-0 transition-transform duration-300 group-hover:scale-105',
                className
            )}
            aria-hidden="true"
        >
            <defs>
                <linearGradient
                    id={bgId}
                    x1="6"
                    y1="4"
                    x2="58"
                    y2="60"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#090F1D" />
                    <stop offset="100%" stopColor="#111C33" />
                </linearGradient>
                <linearGradient
                    id={borderId}
                    x1="4"
                    y1="4"
                    x2="60"
                    y2="60"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#34D399" stopOpacity="0.65" />
                    <stop
                        offset="100%"
                        stopColor="#38BDF8"
                        stopOpacity="0.65"
                    />
                </linearGradient>
                <linearGradient
                    id={topId}
                    x1="15"
                    y1="20"
                    x2="47"
                    y2="20"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
                <linearGradient
                    id={diagId}
                    x1="44"
                    y1="20"
                    x2="20"
                    y2="44"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#6EE7B7" />
                    <stop offset="50%" stopColor="#2DD4BF" />
                    <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
                <linearGradient
                    id={botId}
                    x1="17"
                    y1="44"
                    x2="49"
                    y2="44"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop offset="0%" stopColor="#06B6D4" />
                    <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
            </defs>

            {/* Sleek dark squircle container */}
            <rect
                x="3"
                y="3"
                width="58"
                height="58"
                rx="16"
                fill={`url(#${bgId})`}
                stroke={`url(#${borderId})`}
                strokeWidth="2"
            />

            {/* Top & bottom relational entity wings */}
            <path
                d="M19 20H44"
                stroke={`url(#${topId})`}
                strokeWidth="7.6"
                strokeLinecap="round"
            />
            <path
                d="M20 44H45"
                stroke={`url(#${botId})`}
                strokeWidth="7.6"
                strokeLinecap="round"
            />

            {/* Subtle depth cutout under the diagonal bridge */}
            <path
                d="M44 20L20 44"
                stroke="#090F1D"
                strokeWidth="10.4"
                strokeLinecap="round"
                strokeOpacity="0.55"
            />

            {/* Glowing diagonal foreign-key Z-bridge */}
            <path
                d="M44 20L20 44"
                stroke={`url(#${diagId})`}
                strokeWidth="7.6"
                strokeLinecap="round"
            />

            {/* Schema primary/foreign anchor nodes */}
            <circle cx="19" cy="20" r="3.9" fill="#090F1D" />
            <circle cx="19" cy="20" r="2.2" fill="#ECFDF5" />
            <circle cx="45" cy="44" r="3.9" fill="#090F1D" />
            <circle cx="45" cy="44" r="2.2" fill="#F0F9FF" />
        </svg>
    );
};

export const Logo: React.FC<LogoProps> = ({
    className,
    iconClassName,
    wordmarkClassName,
    showWordmark = true,
    size = 'md',
}) => {
    const dimensions = SIZE_MAP[size];

    return (
        <span
            className={cn(
                'group inline-flex select-none items-center gap-2.5 font-primary',
                className
            )}
        >
            <LogoMark className={cn(dimensions.icon, iconClassName)} />
            {showWordmark && (
                <span
                    className={cn(
                        'font-extrabold tracking-tight text-foreground',
                        dimensions.text,
                        wordmarkClassName
                    )}
                >
                    <span>Zyn</span>
                    <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 bg-clip-text text-transparent">
                        Erdx
                    </span>
                </span>
            )}
        </span>
    );
};
