import React from 'react';

interface ProfileSectionDiagramProps {
  code: string;
  name?: string;
  widthMm?: number;
  heightMm?: number;
  color?: string;
  size?: number; // width in pixels
}

export const ProfileSectionDiagram: React.FC<ProfileSectionDiagramProps> = ({
  code,
  name = '',
  widthMm,
  heightMm,
  color = '#64748b',
  size = 48
}) => {
  const codeUpper = (code || '').toUpperCase();
  const nameUpper = (name || '').toUpperCase();

  // Render specific SVG cross-section outline path based on profile type
  const renderProfilePath = () => {
    if (codeUpper.includes('27002') || nameUpper.includes('2 TRACK OUTER')) {
      // 2-Track Outer Frame Profile shape with track grooves
      return (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 4 36 L 4 8 L 44 8 L 44 36 L 40 36 L 40 14 L 28 14 L 28 36 L 24 36 L 24 14 L 10 14 L 10 36 Z" fill="rgba(100, 116, 139, 0.15)" />
          <line x1="10" y1="20" x2="24" y2="20" strokeDasharray="2,2" strokeWidth="1" />
          <line x1="28" y1="20" x2="40" y2="20" strokeDasharray="2,2" strokeWidth="1" />
        </g>
      );
    }

    if (codeUpper.includes('27016') || nameUpper.includes('3 TRACK')) {
      // 3-Track Outer Frame shape
      return (
        <g stroke={color} fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 3 36 L 3 8 L 45 8 L 45 36 L 41 36 L 41 14 L 31 14 L 31 36 L 27 36 L 27 14 L 17 14 L 17 36 L 13 36 L 13 14 L 7 14 L 7 36 Z" fill="rgba(100, 116, 139, 0.15)" />
        </g>
      );
    }

    if (codeUpper.includes('27004') || codeUpper.includes('27011') || nameUpper.includes('SHUTTER')) {
      // Sash / Shutter Box Profile shape with glass gasket channel
      return (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="6" width="32" height="34" rx="2" fill="rgba(99, 102, 241, 0.12)" />
          <rect x="20" y="6" width="8" height="18" fill="rgba(15, 23, 42, 0.6)" />
          <line x1="8" y1="22" x2="40" y2="22" strokeWidth="1" strokeDasharray="2,2" />
        </g>
      );
    }

    if (codeUpper.includes('27005') || codeUpper.includes('27006') || nameUpper.includes('INTERLOCK')) {
      // Interlock Hook Profile shape
      return (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 10 38 L 10 8 L 26 8 L 26 24 L 38 24 L 38 32 L 30 32 L 30 14 L 18 14 L 18 38 Z" fill="rgba(168, 85, 247, 0.15)" />
        </g>
      );
    }

    if (codeUpper.includes('4001') || codeUpper.includes('4002') || nameUpper.includes('CASEMENT OUTER')) {
      // Casement L-Frame Profile shape
      return (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 8 38 L 8 8 L 24 8 L 24 22 L 40 22 L 40 38 Z" fill="rgba(59, 130, 246, 0.15)" />
        </g>
      );
    }

    if (codeUpper.includes('4003') || nameUpper.includes('MULLION')) {
      // T-Mullion Profile shape
      return (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 8 22 L 18 22 L 18 8 L 30 8 L 30 22 L 40 22 L 40 38 L 8 38 Z" fill="rgba(16, 185, 129, 0.15)" />
        </g>
      );
    }

    if (codeUpper.includes('4014') || nameUpper.includes('CLIP') || nameUpper.includes('BEAD')) {
      // Glass Bead / Clip Profile shape
      return (
        <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 12 34 L 12 12 L 34 12 L 34 26 L 24 34 Z" fill="rgba(245, 158, 11, 0.15)" />
        </g>
      );
    }

    // Default Extrusion Box profile outline
    return (
      <g stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6" width="36" height="34" rx="3" fill="rgba(100, 116, 139, 0.12)" />
        <rect x="12" y="12" width="24" height="22" strokeWidth="1" strokeDasharray="2,2" />
      </g>
    );
  };

  return (
    <div className="inline-flex items-center gap-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-1.5 rounded-lg shadow-sm">
      <svg width={size} height={size} viewBox="0 0 48 48" className="flex-shrink-0 select-none">
        {renderProfilePath()}
      </svg>
      {(widthMm || heightMm) && (
        <div className="text-[9px] font-mono leading-tight text-slate-500 font-semibold pr-1">
          {widthMm && <div>W: {widthMm}mm</div>}
          {heightMm && <div>H: {heightMm}mm</div>}
        </div>
      )}
    </div>
  );
};
