import React, { useEffect, useState } from 'react';
import { useQuickCareStore } from '../store/useQuickCareStore';

interface DefaultQuickCareSvgProps {
  className?: string;
}

/**
 * Default QuickCare Services vector mark:
 * Teal rounded shield-heart silhouette combining a medical cross and a fast-response lightning bolt.
 */
export const DefaultQuickCareSvg: React.FC<DefaultQuickCareSvgProps> = ({
  className = 'h-8 w-8 shrink-0',
}) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="QuickCare Logo"
  >
    <defs>
      <linearGradient id="qcShieldGrad" x1="4" y1="3" x2="36" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#14b8a6" />
        <stop offset="55%" stopColor="#0f766e" />
        <stop offset="100%" stopColor="#115e59" />
      </linearGradient>
      <linearGradient id="qcBoltGrad" x1="22" y1="11" x2="31" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="100%" stopColor="#facc15" />
      </linearGradient>
    </defs>

    {/* Rounded Shield / Heart Container */}
    <path
      d="M20 3.2C15.5 3.2 12.1 5.6 8.3 6.7C6.4 7.25 5 9 5 11.1V19.6C5 28.4 11.4 34.4 18.6 37.1C19.5 37.45 20.5 37.45 21.4 37.1C28.6 34.4 35 28.4 35 19.6V11.1C35 9 33.6 7.25 31.7 6.7C27.9 5.6 24.5 3.2 20 3.2Z"
      fill="url(#qcShieldGrad)"
    />

    {/* Subtle Inner Shield Highlight */}
    <path
      d="M20 5.4C16.1 5.4 13 7.45 9.35 8.55C8.1 8.92 7.2 10.05 7.2 11.4V19.45C7.2 27.05 12.75 32.3 19.15 34.75C19.7 34.96 20.3 34.96 20.85 34.75C27.25 32.3 32.8 27.05 32.8 19.45V11.4C32.8 10.05 31.9 8.92 30.65 8.55C27 7.45 23.9 5.4 20 5.4Z"
      stroke="white"
      strokeOpacity="0.22"
      strokeWidth="1"
    />

    {/* Subtle Heart Arch Accent at Top Center */}
    <path
      d="M14.2 10.6C15.5 9.4 17.7 9.5 19.2 11L20 11.8L20.8 11C22.3 9.5 24.5 9.4 25.8 10.6"
      stroke="#99f6e4"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Clean Medical Cross */}
    <path
      d="M15.6 13.6C15.6 12.94 16.14 12.4 16.8 12.4H20.4C21.06 12.4 21.6 12.94 21.6 13.6V17.4H25.2C25.86 17.4 26.4 17.94 26.4 18.6V22.2C26.4 22.86 25.86 23.4 25.2 23.4H21.6V27.2C21.6 27.86 21.06 28.4 20.4 28.4H16.8C16.14 28.4 15.6 27.86 15.6 27.2V23.4H12C11.34 23.4 10.8 22.86 10.8 22.2V18.6C10.8 17.94 11.34 17.4 12 17.4H15.6V13.6Z"
      fill="white"
    />

    {/* Crisp Quick-Response Lightning Bolt */}
    <path
      d="M27.3 11.2L21.9 20.1H25.7L23.9 29.2L30.8 18.8H26.7L27.3 11.2Z"
      fill="url(#qcBoltGrad)"
      stroke="#0f766e"
      strokeWidth="1.15"
      strokeLinejoin="round"
    />
  </svg>
);

interface BrandLogoMarkProps {
  /** Optional explicit override (e.g. for Admin preview); defaults to live appSettings.brandLogoImage */
  customLogoOverride?: string | null;
  sizeClassName?: string;
}

/**
 * Renders the Admin-uploaded custom logo image (`h-8 w-8 rounded-lg object-contain`)
 * or falls back cleanly to the custom vector SVG mark.
 */
export const BrandLogoMark: React.FC<BrandLogoMarkProps> = ({
  customLogoOverride,
  sizeClassName = 'h-8 w-8',
}) => {
  const { appSettings } = useQuickCareStore();
  const logoSrc =
    customLogoOverride !== undefined ? customLogoOverride : appSettings.brandLogoImage;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoSrc]);

  if (logoSrc && !imgFailed) {
    return (
      <img
        src={logoSrc}
        alt="QuickCare brand logo"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClassName} rounded-lg object-contain shrink-0`}
      />
    );
  }

  return <DefaultQuickCareSvg className={`${sizeClassName} shrink-0`} />;
};
