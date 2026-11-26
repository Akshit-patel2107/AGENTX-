import React from 'react';

interface AgentXLogoProps {
  collapsed?: boolean;
  compact?: boolean;
}

export const AgentXBrand: React.FC<AgentXLogoProps> = ({ collapsed = false, compact = false }) => {
  return (
    <div className="flex items-center gap-3 min-w-0 select-none">
      {/* Precision geometric A/X intelligence mark */}
      <svg
        width={compact ? 28 : 32}
        height={compact ? 28 : 32}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ax-mark-bg" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#153740" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#111720" />
          </linearGradient>
          <linearGradient id="ax-mark-stroke" x1="8" y1="8" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8BE7F1" />
            <stop offset="60%" stopColor="#49D5E6" />
            <stop offset="100%" stopColor="#8C7BFF" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="8"
          fill="url(#ax-mark-bg)"
          stroke="#283445"
          strokeWidth="1.2"
        />
        <path
          d="M9.5 22.5L16 9.5L22.5 22.5"
          stroke="#9FB0C6"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.5 11.5L20.5 20.5M20.5 11.5L11.5 20.5"
          stroke="url(#ax-mark-stroke)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="16" cy="16" r="2.2" fill="#090C11" stroke="#49D5E6" strokeWidth="1.6" />
        <circle cx="22" cy="10" r="1.5" fill="#49D5E6" />
      </svg>

      {!collapsed && (
        <div className="min-w-0 flex flex-col leading-none">
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#EDF3FC] whitespace-nowrap">
            Agent<span className="text-[#49D5E6]">X</span>
          </span>
          {!compact && (
            <span className="mt-1 text-[9px] font-medium tracking-[0.11em] text-[#6F8098] whitespace-nowrap font-mono-tech">
              ANTICIPATORY INTELLIGENCE
            </span>
          )}
        </div>
      )}
    </div>
  );
};
