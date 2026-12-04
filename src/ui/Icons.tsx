import type { ElementType } from '../data/types';
import { ELEMENT_META } from '../data/types';

export function ElementIcon({
  element,
  size = 20,
  className = '',
}: {
  element: ElementType;
  size?: number;
  className?: string;
}) {
  const color = ELEMENT_META[element].color;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {element === 'sun' && (
        <>
          <polygon
            points="12,2 14.6,8.2 21,6.5 16.5,12 21,17.5 14.6,15.8 12,22 9.4,15.8 3,17.5 7.5,12 3,6.5 9.4,8.2"
            fill={color}
            stroke="#0d0818"
            strokeWidth="1.6"
          />
          <circle cx="12" cy="12" r="3" fill="#fff6d6" />
        </>
      )}
      {element === 'fire' && (
        <>
          <path
            d="M12.6 2.5C15.5 6 19 9.2 19 13.8C19 17.8 15.9 21 12 21C8.1 21 5 17.8 5 13.8C5 10.6 7.1 7.6 9.1 5.6C9.2 7.8 10.3 9 11.4 9.5C10.9 7.2 11.4 4.5 12.6 2.5Z"
            fill={color}
            stroke="#0d0818"
            strokeWidth="1.6"
          />
          <path
            d="M12 12.2C13.6 13.8 14.5 15.3 14.5 16.8C14.5 18.2 13.4 19.3 12 19.3C10.6 19.3 9.5 18.2 9.5 16.8C9.5 15.3 10.4 13.8 12 12.2Z"
            fill="#ffe0a3"
          />
        </>
      )}
      {element === 'shadow' && (
        <>
          <path
            d="M16.8 4.2C11.4 4.6 7.5 8.6 7.5 13.6C7.5 17.6 10.3 20.5 14.8 20.8C9.2 21.8 4 17.7 4 12C4 6.5 8.8 2.4 14.6 3.2C15.4 3.3 16.1 3.7 16.8 4.2Z"
            fill={color}
            stroke="#0d0818"
            strokeWidth="1.6"
          />
          <polygon points="16.5,8 17.8,10.8 20.6,12 17.8,13.2 16.5,16 15.2,13.2 12.4,12 15.2,10.8" fill="#efe2ff" />
        </>
      )}
      {element === 'storm' && (
        <>
          <polygon
            points="13.8,2.2 5.2,13.2 11.3,13.2 9.8,21.8 18.8,10.6 12.6,10.6"
            fill={color}
            stroke="#0d0818"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon points="13.2,5.5 8.2,12 12.2,12 11.4,17.2 15.8,11.6 11.9,11.6" fill="#d9fbff" />
        </>
      )}
      {element === 'nature' && (
        <>
          <path
            d="M12 3C15.5 6.8 18.8 10.2 18.8 14.5C18.8 18 15.8 20.8 12 20.8C8.2 20.8 5.2 18 5.2 14.5C5.2 10.2 8.5 6.8 12 3Z"
            fill={color}
            stroke="#0d0818"
            strokeWidth="1.6"
          />
          <path d="M12 7V19M12 12.5L15.4 10M12 15.2L8.6 12.8" stroke="#0d2618" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {element === 'arcane' && (
        <>
          <polygon
            points="12,2.2 15.5,8.5 21.8,12 15.5,15.5 12,21.8 8.5,15.5 2.2,12 8.5,8.5"
            fill={color}
            stroke="#0d0818"
            strokeWidth="1.6"
          />
          <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#ffe0ef" />
        </>
      )}
    </svg>
  );
}

export function EmberDunesLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="select-none pointer-events-none">
      <svg
        width={compact ? 172 : 340}
        height={compact ? 46 : 82}
        viewBox="0 0 396 94"
        fill="none"
        aria-label="Ember Dunes"
      >
        {/* Decorative Maghrebi Zellige Star Crest */}
        <g transform="translate(36, 46)">
          <polygon
            points="0,-28 7,-12 24,-18 13,-3 28,6 11,11 16,27 0,16 -16,27 -11,11 -28,6 -13,-3 -24,-18 -7,-12"
            fill="#ffc247"
            stroke="#0d0818"
            strokeWidth="2.4"
          />
          <polygon
            points="0,-14 4,-4 14,0 4,4 0,14 -4,4 -14,0 -4,-4"
            fill="#ff7a3d"
            stroke="#0d0818"
            strokeWidth="1.6"
          />
          <circle cx="0" cy="0" r="4" fill="#fff4d6" />
        </g>

        {/* Wordmark */}
        <text
          x="74"
          y="50"
          fill="#f7efe4"
          stroke="#0d0818"
          strokeWidth="5"
          paintOrder="stroke fill"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: '40px',
            letterSpacing: '0.03em',
          }}
        >
          EMBER DUNES
        </text>

        {/* Brass filigree underline */}
        <path
          d="M76 62 L374 62"
          stroke="#ffc247"
          strokeWidth="2"
          strokeOpacity="0.78"
        />
        <polygon points="76,62 81,58 86,62 81,66" fill="#ffc247" />
        <polygon points="374,62 369,58 364,62 369,66" fill="#ffc247" />
        <text
          x="104"
          y="80"
          fill="#e2d1e8"
          style={{
            fontFamily: "var(--font-body)",
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.28em',
          }}
        >
          DESERT FUSION ROGUELITE
        </text>
      </svg>
    </div>
  );
}

export function CoinIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#ffc247" stroke="#0d0818" strokeWidth="2" />
      <polygon points="12,6.5 14,10 17.5,12 14,14 12,17.5 10,14 6.5,12 10,10" fill="#fff1c4" />
    </svg>
  );
}

export function DashIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 15.5L13 5.5L11.8 11.2L20 8.5L11 18.5L12.2 12.8L4 15.5Z"
        fill="#f7efe4"
        stroke="#0d0818"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
