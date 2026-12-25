import { useId } from 'react';

export interface HouseMonogramProps {
  /** Height in pixels when numeric (aspect ratio 80:56). Defaults to 36. */
  size?: number;
  className?: string;
  /** Accessible title announced to screen readers. */
  title?: string;
  /** Visual finish for the interlocking crest. Defaults to 'gold'. */
  variant?: 'gold' | 'ivory' | 'muted';
}

/**
 * Interlocking serif "KCL" luxury crest monogram.
 * Pure vector geometry so strokes stay crisp across platforms and resolutions.
 */
export function HouseMonogram({
  size = 36,
  className,
  title = 'KCL',
  variant = 'gold',
}: HouseMonogramProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `kcl-mono-grad-${uid}`;
  const maskId = `kcl-mono-mask-${uid}`;
  const height = size;
  const width = Math.round((size * 80) / 56);

  const stops =
    variant === 'ivory'
      ? [
          { offset: '0%', color: '#FAF8F3' },
          { offset: '50%', color: '#ECE7DC' },
          { offset: '100%', color: '#C6C0B4' },
        ]
      : variant === 'muted'
        ? [
            { offset: '0%', color: '#C8C2B7' },
            { offset: '55%', color: '#A8A49B' },
            { offset: '100%', color: '#7D7970' },
          ]
        : [
            { offset: '0%', color: '#F2DBA2' },
            { offset: '34%', color: '#D4B064' },
            { offset: '68%', color: '#A6823C' },
            { offset: '100%', color: '#E3C67E' },
          ];

  return (
    <svg
      viewBox="0 0 80 56"
      width={width}
      height={height}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="6" x2="70" y2="50" gradientUnits="userSpaceOnUse">
          {stops.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
          ))}
        </linearGradient>

        {/* True transparency weave so K and L pass gracefully behind the central C */}
        <mask id={maskId}>
          <rect x="0" y="0" width="80" height="56" fill="#FFFFFF" />
          <path
            d="M49.5 14.2C47.0 11.4 43.7 9.9 39.8 9.9C30.4 9.9 24.4 17.6 24.4 28C24.4 38.4 30.5 46.1 40.0 46.1C44.2 46.1 47.4 44.5 50.0 41.3"
            stroke="#000000"
            strokeWidth="5.4"
            strokeLinecap="round"
            fill="none"
          />
        </mask>
      </defs>

      {/* Subtle architectural hairline frame ticks */}
      <line x1="8" y1="4.5" x2="72" y2="4.5" stroke={`url(#${gradId})`} strokeWidth="0.6" opacity="0.32" />
      <line x1="8" y1="51.5" x2="72" y2="51.5" stroke={`url(#${gradId})`} strokeWidth="0.6" opacity="0.32" />
      <polygon points="40,2.5 41.8,4.5 40,6.5 38.2,4.5" fill={`url(#${gradId})`} opacity="0.72" />
      <polygon points="40,49.5 41.8,51.5 40,53.5 38.2,51.5" fill={`url(#${gradId})`} opacity="0.72" />

      {/* Left K & Right L (masked where the central C sweeps over them) */}
      <g mask={`url(#${maskId})`} fill={`url(#${gradId})`}>
        {/* K — vertical Roman stem with bracketed serifs */}
        <path d="M10.2 13.8H19.4V14.8C17.2 15.0 16.5 15.7 16.5 17.6V38.4C16.5 40.3 17.2 41.0 19.4 41.2V42.2H10.2V41.2C12.4 41.0 13.1 40.3 13.1 38.4V17.6C13.1 15.7 12.4 15.0 10.2 14.8V13.8Z" />
        {/* K — upper diagonal + top serif */}
        <path d="M16.1 28.4L26.8 16.8C27.5 16.0 27.6 15.3 25.5 14.8V13.8H32.5V14.8C30.4 15.1 29.5 15.9 28.1 17.4L19.9 26.2L16.1 28.4Z" />
        {/* K — lower kicking leg + bottom serif */}
        <path d="M18.4 26.0L21.5 24.4L30.8 39.0C31.7 40.4 32.5 41.0 34.4 41.2V42.2H26.2V41.2C27.8 41.0 28.0 40.5 27.3 39.4L18.4 26.0Z" />

        {/* L — vertical Roman stem with bracketed serifs and sweeping base */}
        <path d="M46.6 13.8H56.0V14.8C53.6 15.0 52.9 15.7 52.9 17.6V38.7C52.9 40.1 53.5 40.5 55.2 40.5H61.8C65.4 40.5 67.2 39.1 68.5 34.8H69.6L68.6 42.2H46.6V41.2C48.8 41.0 49.5 40.3 49.5 38.4V17.6C49.5 15.7 48.8 15.0 46.6 14.8V13.8Z" />
      </g>

      {/* Central grand C — classical contrast stroke with sculpted finial serifs */}
      <g fill={`url(#${gradId})`}>
        <path d="M49.9 11.4L50.8 18.8H49.7C48.5 14.0 45.2 11.2 40.5 11.2C32.4 11.2 27.6 17.8 27.6 28.0C27.6 38.3 32.7 44.7 40.9 44.7C45.6 44.7 48.8 42.1 50.8 37.9L51.9 38.5C49.8 43.9 45.5 46.8 39.4 46.8C29.4 46.8 22.8 39.2 22.8 28.0C22.8 16.9 29.7 9.2 39.8 9.2C43.1 9.2 45.7 10.2 47.2 11.4C47.9 12.0 48.6 11.8 49.1 11.0L49.9 11.4Z" />
        {/* Delicate inner crest flourish arc echoing engraved monogram work */}
        <path
          d="M39.9 13.4C33.8 13.4 30.1 19.2 30.1 28.0C30.1 36.8 33.9 42.6 40.2 42.6"
          stroke={`url(#${gradId})`}
          strokeWidth="0.55"
          opacity="0.45"
        />
      </g>
    </svg>
  );
}

export default HouseMonogram;
