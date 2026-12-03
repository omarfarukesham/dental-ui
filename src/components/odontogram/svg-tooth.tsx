'use client';

import { getConditionColor } from '@/lib/constants/odontogram';
import { DerivedToothState, ToothCondition, ToothSurface } from '@/types';

interface SvgToothProps {
  fdiCode: string;
  displayLabel: string;
  state?: DerivedToothState;
  selected: boolean;
  canEdit: boolean;
  wholeToothMode: boolean;
  onSelectSurface: (fdiCode: string, surface: ToothSurface) => void;
}

export function SvgTooth({
  fdiCode,
  displayLabel,
  state,
  selected,
  canEdit,
  wholeToothMode,
  onSelectSurface,
}: SvgToothProps) {
  const wholeCond = state?.whole?.condition;
  const isMissing = wholeCond === ToothCondition.MISSING;
  const wholeColor =
    wholeCond && wholeCond !== ToothCondition.HEALTHY ? getConditionColor(wholeCond) : undefined;

  const surfaceFill = (surface: ToothSurface) => {
    if (isMissing) return '#e2e8f0';
    const cond = state?.surfaces?.[surface]?.condition;
    if (cond) return getConditionColor(cond);
    if (wholeCond === ToothCondition.CROWN || wholeCond === ToothCondition.IMPLANT) {
      return `${wholeColor}44`;
    }
    return '#ffffff';
  };

  const handleClick = (surface: ToothSurface) => {
    if (!canEdit) {
      onSelectSurface(fdiCode, ToothSurface.WHOLE);
      return;
    }
    onSelectSurface(fdiCode, wholeToothMode ? ToothSurface.WHOLE : surface);
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className={`text-[11px] font-semibold ${
          selected ? 'text-teal-600 dark:text-teal-400' : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        {displayLabel}
      </span>

      <svg
        viewBox="0 0 60 60"
        className={`h-11 w-11 transition ${
          canEdit ? 'cursor-pointer hover:scale-105' : 'cursor-default'
        } ${selected ? 'ring-2 ring-teal-500 ring-offset-1 rounded-md' : ''}`}
      >
        {/* Buccal (Top) */}
        <path
          d="M 4 4 L 56 4 L 42 18 L 18 18 Z"
          fill={surfaceFill(ToothSurface.BUCCAL)}
          stroke="#475569"
          strokeWidth="1.5"
          onClick={() => handleClick(ToothSurface.BUCCAL)}
        >
          <title>{`Tooth ${displayLabel} - Buccal`}</title>
        </path>

        {/* Lingual (Bottom) */}
        <path
          d="M 18 42 L 42 42 L 56 56 L 4 56 Z"
          fill={surfaceFill(ToothSurface.LINGUAL)}
          stroke="#475569"
          strokeWidth="1.5"
          onClick={() => handleClick(ToothSurface.LINGUAL)}
        >
          <title>{`Tooth ${displayLabel} - Lingual`}</title>
        </path>

        {/* Mesial (Left) */}
        <path
          d="M 4 4 L 18 18 L 18 42 L 4 56 Z"
          fill={surfaceFill(ToothSurface.MESIAL)}
          stroke="#475569"
          strokeWidth="1.5"
          onClick={() => handleClick(ToothSurface.MESIAL)}
        >
          <title>{`Tooth ${displayLabel} - Mesial`}</title>
        </path>

        {/* Distal (Right) */}
        <path
          d="M 56 4 L 56 56 L 42 42 L 42 18 Z"
          fill={surfaceFill(ToothSurface.DISTAL)}
          stroke="#475569"
          strokeWidth="1.5"
          onClick={() => handleClick(ToothSurface.DISTAL)}
        >
          <title>{`Tooth ${displayLabel} - Distal`}</title>
        </path>

        {/* Occlusal (Center) */}
        <path
          d="M 18 18 L 42 18 L 42 42 L 18 42 Z"
          fill={surfaceFill(ToothSurface.OCCLUSAL)}
          stroke="#475569"
          strokeWidth="1.5"
          onClick={() => handleClick(ToothSurface.OCCLUSAL)}
        >
          <title>{`Tooth ${displayLabel} - Occlusal`}</title>
        </path>

        {/* Whole-tooth border highlight */}
        {wholeColor && !isMissing && (
          <rect
            x="2"
            y="2"
            width="56"
            height="56"
            rx="4"
            fill="none"
            stroke={wholeColor}
            strokeWidth="3"
            className="pointer-events-none"
          />
        )}

        {/* Missing tooth X overlay */}
        {isMissing && (
          <g className="pointer-events-none" stroke="#475569" strokeWidth="3">
            <line x1="6" y1="6" x2="54" y2="54" />
            <line x1="54" y1="6" x2="6" y2="54" />
          </g>
        )}
      </svg>
    </div>
  );
}
