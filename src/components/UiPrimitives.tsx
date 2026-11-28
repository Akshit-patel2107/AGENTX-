import React from 'react';
import { Package } from 'lucide-react';

export interface PanelProps {
  title?: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  noPadding?: boolean;
  wrapHeader?: boolean;
}

export const Panel: React.FC<PanelProps> = ({
  title,
  subtitle,
  rightSlot,
  children,
  className = '',
  elevated = false,
  noPadding = false,
  wrapHeader = false
}) => {
  return (
    <section
      className={`rounded-[16px] border border-[#202A38] transition-colors duration-150 ${
        elevated ? 'bg-[#151D28]' : 'bg-[#111720]'
      } ${className}`}
    >
      {(title || rightSlot) && (
        <div
          className={`px-5 py-4 border-b border-[#202A38] flex justify-between gap-3 ${
            wrapHeader ? 'flex-wrap items-center' : 'items-start'
          }`}
        >
          <div className="min-w-0 flex-1">
            {title && (
              <h2 className="text-[15.5px] font-semibold text-[#EDF3FC] tracking-[-0.012em] leading-snug">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-[12.5px] text-[#8A9CB4] mt-1 leading-snug">{subtitle}</p>
            )}
          </div>
          {rightSlot && (
            <div
              className={
                wrapHeader
                  ? 'max-w-full min-w-0 flex flex-wrap items-center gap-2'
                  : 'shrink-0 flex items-center gap-2'
              }
            >
              {rightSlot}
            </div>
          )}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
};

export interface KpiCardProps {
  label: string;
  value: string;
  unit?: string;
  helper: string;
  delta?: string;
  tone?: 'default' | 'cyan' | 'green' | 'amber' | 'coral' | 'violet';
  evaluated: boolean;
  featured?: boolean;
  sparkline?: number[];
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  unit,
  helper,
  delta,
  tone = 'default',
  evaluated,
  featured = false,
  sparkline
}) => {
  const valueToneClass = !evaluated
    ? 'text-[#8496AE]'
    : tone === 'green'
      ? 'text-[#36C994]'
      : tone === 'cyan'
        ? 'text-[#49D5E6]'
        : tone === 'violet'
          ? 'text-[#B1A5FF]'
          : tone === 'amber'
            ? 'text-[#E8B45A]'
            : tone === 'coral'
              ? 'text-[#F16D78]'
              : 'text-[#EDF3FC]';

  const strokeColor =
    tone === 'green'
      ? '#36C994'
      : tone === 'cyan'
        ? '#49D5E6'
        : tone === 'violet'
          ? '#8C7BFF'
          : tone === 'amber'
            ? '#E8B45A'
            : tone === 'coral'
              ? '#F16D78'
              : '#79A8FF';

  const sparklinePath = React.useMemo(() => {
    if (!evaluated || !sparkline || sparkline.length < 2) return null;
    const min = Math.min(...sparkline);
    const max = Math.max(...sparkline);
    const span = max - min || 1;
    const w = 68;
    const h = 22;
    return sparkline
      .map((v, i) => {
        const x = (i / (sparkline.length - 1)) * w;
        const y = h - ((v - min) / span) * (h - 4) - 2;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [evaluated, sparkline]);

  return (
    <div
      className={`rounded-[16px] border border-[#202A38] p-5 flex flex-col justify-between transition-colors duration-150 hover:border-[#2C3A4E] ${
        featured && evaluated ? 'ax-kpi-highlight border-[#2C3A4E]' : 'bg-[#111720]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#A9BAD0] truncate">{label}</span>
        {delta && evaluated && (
          <span className="text-[11.5px] font-mono-tech text-[#8BE7F1] tabular-nums whitespace-nowrap">
            {delta}
          </span>
        )}
      </div>

      <div className="mt-3.5 flex items-end justify-between gap-3">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span
            className={`text-[32px] leading-none font-semibold tracking-[-0.025em] tabular-nums ${valueToneClass}`}
          >
            {evaluated ? value : '—'}
          </span>
          {evaluated && unit && (
            <span className="text-xs font-mono-tech text-[#8A9CB4]">{unit}</span>
          )}
          {!evaluated && (
            <span className="text-[12px] font-mono-tech text-[#8496AE]">Not evaluated</span>
          )}
        </div>

        {sparklinePath && (
          <svg
            width="68"
            height="22"
            viewBox="0 0 68 22"
            fill="none"
            className="shrink-0 opacity-90"
            aria-hidden="true"
          >
            <path
              d={sparklinePath}
              stroke={strokeColor}
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      <p className="mt-3 text-[12.5px] text-[#8A9CB4] leading-relaxed">{helper}</p>
    </div>
  );
};

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon
}) => {
  return (
    <div className="rounded-[16px] border border-[#202A38] bg-[#111720] px-6 py-14 text-center flex flex-col items-center justify-center">
      <div className="w-11 h-11 rounded-[12px] bg-[#151D28] border border-[#283445] flex items-center justify-center text-[#9FB0C6] mb-4">
        {icon ?? <Package className="w-5 h-5" />}
      </div>
      <h3 className="text-[16px] font-medium text-[#EDF3FC]">{title}</h3>
      <p className="mt-1.5 text-[13.5px] text-[#9FB0C6] max-w-md leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 px-4 py-2.5 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export interface ResilientProductImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const ResilientProductImage: React.FC<ResilientProductImageProps> = ({
  src,
  alt,
  className = ''
}) => {
  const [failed, setFailed] = React.useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#0B0F15] text-[#6F8098] ${className}`}
        aria-label={alt}
      >
        <Package className="w-5 h-5 mb-1 text-[#495668]" />
        <span className="text-[10px] font-mono-tech text-[#6F8098] px-2 text-center truncate max-w-full">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[#0B0F15] ${className}`}
    />
  );
};
