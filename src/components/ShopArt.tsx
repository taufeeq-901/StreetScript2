import type { SignArtId } from '../data/words';

interface ShopArtProps {
  id: SignArtId;
  className?: string;
}

/**
 * Bespoke flat SVG shopfronts and vehicles inspired by sunlit Hyderabad
 * hand-painted tin signage and street architecture.
 */
export function ShopArt({ id, className = 'w-full h-full' }: ShopArtProps) {
  const viewBox = id === 'tea' ? '0 0 280 184' : '0 0 280 168';
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      {renderArt(id)}
    </svg>
  );
}

function renderArt(id: SignArtId) {
  switch (id) {
    case 'tea':
      return (
        <g>
          {/* Warm cream interior wall with generous top/bottom framing */}
          <rect width="280" height="184" fill="#F2EAD8" />
          <rect x="0" y="146" width="280" height="38" fill="#DDD2BC" />
          {/* Striped Hyderabad chai awning */}
          <path d="M0 0 H280 V24 H0 Z" fill="#1B6B63" />
          <path d="M0 24 L20 24 L16 37 H0 Z" fill="#1B6B63" />
          <path d="M20 24 H56 L54 37 H16 Z" fill="#F7F3EB" />
          <path d="M56 24 H92 L92 37 H54 Z" fill="#C84B31" />
          <path d="M92 24 H128 L130 37 H92 Z" fill="#F7F3EB" />
          <path d="M128 24 H164 L168 37 H130 Z" fill="#1B6B63" />
          <path d="M164 24 H200 L206 37 H168 Z" fill="#F7F3EB" />
          <path d="M200 24 H236 L244 37 H206 Z" fill="#C84B31" />
          <path d="M236 24 H280 V37 H244 Z" fill="#F7F3EB" />
          {/* Shelf & spice/tea jars cleanly below awning */}
          <rect x="26" y="74" width="68" height="5" fill="#7D5234" />
          <rect x="38" y="55" width="16" height="19" rx="2" fill="#C88A1E" stroke="#1A1918" strokeWidth="2" />
          <rect x="36" y="52" width="20" height="4" rx="1" fill="#A16E14" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="64" y="59" width="18" height="15" rx="2" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
          <rect x="62" y="56" width="22" height="4" rx="1" fill="#134F49" stroke="#1A1918" strokeWidth="1.5" />
          {/* Wooden counter */}
          <rect x="18" y="130" width="244" height="54" fill="#8C5836" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="10" y="122" width="260" height="12" fill="#B67C4F" stroke="#1A1918" strokeWidth="2.5" />
          {/* Brass tea samovar / kettle */}
          <ellipse cx="78" cy="116" rx="22" ry="6" fill="#B87E1A" stroke="#1A1918" strokeWidth="2" />
          <path d="M58 116 L64 86 H92 L98 116 Z" fill="#D49A2A" stroke="#1A1918" strokeWidth="2" />
          <rect x="68" y="80" width="20" height="6" rx="2" fill="#B87E1A" stroke="#1A1918" strokeWidth="2" />
          <path d="M95 94 C110 90, 110 108, 97 108" stroke="#1A1918" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M61 94 L46 88" stroke="#1A1918" strokeWidth="4" strokeLinecap="round" />
          {/* Cup & saucer (Irani chai) */}
          <ellipse cx="166" cy="120" rx="22" ry="4.5" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M150 98 H182 V112 C182 118, 150 118, 150 112 Z" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M150 104 H182" stroke="#1B6B63" strokeWidth="3" />
          <path d="M182 101 C191 101, 191 112, 182 112" stroke="#1A1918" strokeWidth="2" fill="none" />
          {/* Second smaller cup */}
          <ellipse cx="222" cy="120" rx="16" ry="3.5" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M210 102 H234 V113 C234 118, 210 118, 210 113 Z" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M210 107 H234" stroke="#C84B31" strokeWidth="2.5" />
          {/* Steam wisps rising cleanly below the awning */}
          <path d="M161 91 C157 83, 165 77, 161 68" stroke="#C84B31" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M173 90 C169 82, 177 75, 173 65" stroke="#C84B31" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'auto':
      return (
        <g>
          {/* Warm sandstone backdrop */}
          <rect width="280" height="168" fill="#EFE7D6" />
          {/* Road & curb */}
          <rect x="0" y="128" width="280" height="40" fill="#3D3A36" />
          <rect x="0" y="124" width="280" height="6" fill="#C88A1E" />
          <rect x="18" y="148" width="38" height="4" fill="#F7F3EB" />
          <rect x="92" y="148" width="38" height="4" fill="#F7F3EB" />
          <rect x="166" y="148" width="38" height="4" fill="#F7F3EB" />
          <rect x="236" y="148" width="28" height="4" fill="#F7F3EB" />
          {/* Auto-rickshaw body (iconic green & yellow) */}
          <path
            d="M66 64 C66 48, 86 42, 128 42 H182 C202 42, 214 54, 216 74 L218 118 H60 V86 C60 76, 62 68, 66 64 Z"
            fill="#1B6B63"
            stroke="#1A1918"
            strokeWidth="2.5"
          />
          {/* Yellow roof canopy */}
          <path
            d="M62 66 C66 44, 88 38, 130 38 H184 C204 38, 214 48, 217 66 Z"
            fill="#E0A526"
            stroke="#1A1918"
            strokeWidth="2.5"
          />
          {/* Lower yellow stripe */}
          <rect x="61" y="96" width="156" height="22" fill="#E0A526" stroke="#1A1918" strokeWidth="2.5" />
          {/* Driver & passenger cutouts */}
          <path d="M74 68 H118 V92 H70 Z" fill="#F7F3EB" stroke="#1A1918" strokeWidth="2" />
          <path d="M128 68 H202 V92 H128 Z" fill="#F7F3EB" stroke="#1A1918" strokeWidth="2" />
          {/* Rear vertical pole & meter */}
          <rect x="148" y="68" width="6" height="24" fill="#1A1918" />
          <rect x="78" y="84" width="12" height="8" rx="1" fill="#C84B31" stroke="#1A1918" strokeWidth="1.5" />
          {/* Front windshield & nose */}
          <path d="M46 92 L60 70 V118 H46 Z" fill="#E0A526" stroke="#1A1918" strokeWidth="2.5" />
          <circle cx="46" cy="96" r="6" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          {/* Front & rear fenders */}
          <path d="M42 122 C42 108, 72 108, 72 122" fill="#1B6B63" stroke="#1A1918" strokeWidth="2.5" />
          <path d="M174 122 C174 106, 208 106, 208 122" fill="#1B6B63" stroke="#1A1918" strokeWidth="2.5" />
          {/* Wheels */}
          <circle cx="57" cy="126" r="14" fill="#1A1918" />
          <circle cx="57" cy="126" r="6" fill="#E8DEC8" />
          <circle cx="191" cy="126" r="14" fill="#1A1918" />
          <circle cx="191" cy="126" r="6" fill="#E8DEC8" />
          {/* Stand pole */}
          <rect x="240" y="34" width="5" height="90" fill="#1A1918" />
          <rect x="226" y="30" width="32" height="20" rx="2" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
          <text x="242" y="44" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">A</text>
        </g>
      );

    case 'bus':
      return (
        <g>
          {/* Sky & wall */}
          <rect width="280" height="168" fill="#F2EADB" />
          {/* Road */}
          <rect x="0" y="130" width="280" height="38" fill="#3D3A36" />
          <rect x="0" y="126" width="280" height="6" fill="#D4C9B6" />
          <rect x="16" y="149" width="42" height="4" fill="#F7F3EB" />
          <rect x="108" y="149" width="42" height="4" fill="#F7F3EB" />
          <rect x="200" y="149" width="42" height="4" fill="#F7F3EB" />
          {/* City bus body */}
          <rect x="24" y="42" width="228" height="82" rx="8" fill="#C84B31" stroke="#1A1918" strokeWidth="2.5" />
          {/* Cream roof & window belt */}
          <path d="M24 58 H252 V92 H24 Z" fill="#F7F3EB" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="24" y="96" width="228" height="8" fill="#E0A526" />
          {/* Destination box */}
          <rect x="38" y="46" width="54" height="10" rx="2" fill="#1A1918" />
          <rect x="44" y="49" width="32" height="4" fill="#E0A526" />
          {/* Windows */}
          <rect x="34" y="64" width="36" height="22" rx="2" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="78" y="64" width="36" height="22" rx="2" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="122" y="64" width="36" height="22" rx="2" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="166" y="64" width="36" height="22" rx="2" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="210" y="64" width="32" height="52" rx="2" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
          {/* Headlight & bumper */}
          <rect x="22" y="106" width="12" height="10" rx="2" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <rect x="18" y="118" width="240" height="8" rx="2" fill="#1A1918" />
          {/* Wheels */}
          <circle cx="78" cy="128" r="16" fill="#1A1918" />
          <circle cx="78" cy="128" r="7" fill="#E8DEC8" />
          <circle cx="188" cy="128" r="16" fill="#1A1918" />
          <circle cx="188" cy="128" r="7" fill="#E8DEC8" />
          {/* Shelter pole */}
          <rect x="260" y="24" width="4" height="102" fill="#1A1918" />
          <circle cx="262" cy="24" r="8" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
        </g>
      );

    case 'coffee':
      return (
        <g>
          <rect width="280" height="168" fill="#EFE7D8" />
          {/* Wall wainscot */}
          <rect x="0" y="116" width="280" height="52" fill="#3A2E29" />
          <rect x="0" y="110" width="280" height="10" fill="#8C5836" stroke="#1A1918" strokeWidth="2" />
          {/* Menu chalkboard */}
          <rect x="24" y="20" width="84" height="68" rx="3" fill="#2B302F" stroke="#1A1918" strokeWidth="2.5" />
          <line x1="36" y1="36" x2="94" y2="36" stroke="#F7F3EB" strokeWidth="3" strokeLinecap="round" />
          <line x1="36" y1="50" x2="80" y2="50" stroke="#E0A526" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="36" y1="62" x2="86" y2="62" stroke="#D8CFC0" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="36" y1="74" x2="68" y2="74" stroke="#D8CFC0" strokeWidth="2.5" strokeLinecap="round" />
          {/* Steel South Indian filter coffee dabara + tumbler */}
          <path d="M138 100 H188 L182 110 H144 Z" fill="#D5D2CB" stroke="#1A1918" strokeWidth="2" />
          <path d="M144 62 H182 L178 100 H148 Z" fill="#E8E5DE" stroke="#1A1918" strokeWidth="2.5" />
          <ellipse cx="163" cy="62" rx="19" ry="4" fill="#6B3F24" stroke="#1A1918" strokeWidth="2" />
          {/* Foam top */}
          <path d="M146 62 C154 54, 172 54, 180 62" fill="#F7F3EB" stroke="#1A1918" strokeWidth="1.5" />
          {/* Coffee brass filter tower */}
          <rect x="206" y="70" width="38" height="40" rx="2" fill="#C9C4BA" stroke="#1A1918" strokeWidth="2" />
          <rect x="208" y="46" width="34" height="24" rx="2" fill="#DCD7CE" stroke="#1A1918" strokeWidth="2" />
          <path d="M204 46 H246 L242 38 H208 Z" fill="#B5AFA4" stroke="#1A1918" strokeWidth="2" />
          <circle cx="225" cy="34" r="4" fill="#1A1918" />
          {/* Steam lines */}
          <path d="M156 48 C153 42, 160 36, 157 30" stroke="#C84B31" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M170 48 C167 42, 174 36, 171 30" stroke="#C84B31" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      );

    case 'mall':
      return (
        <g>
          <rect width="280" height="168" fill="#EFE8DA" />
          {/* Plaza floor */}
          <rect x="0" y="136" width="280" height="32" fill="#D4C9B6" />
          {/* Main arcade facade */}
          <rect x="34" y="20" width="212" height="122" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2.5" />
          {/* Painted terracotta fascia */}
          <rect x="34" y="20" width="212" height="24" fill="#1B6B63" stroke="#1A1918" strokeWidth="2.5" />
          {/* Vertical pilasters */}
          <rect x="34" y="44" width="18" height="98" fill="#EDE6D8" stroke="#1A1918" strokeWidth="2" />
          <rect x="228" y="44" width="18" height="98" fill="#EDE6D8" stroke="#1A1918" strokeWidth="2" />
          {/* Upper showcase windows */}
          <rect x="64" y="54" width="46" height="30" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="117" y="54" width="46" height="30" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="170" y="54" width="46" height="30" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          {/* Diagonal window shine */}
          <path d="M72 54 L64 74" stroke="#537174" strokeWidth="4" />
          <path d="M125 54 L117 74" stroke="#537174" strokeWidth="4" />
          <path d="M178 54 L170 74" stroke="#537174" strokeWidth="4" />
          {/* Canopy */}
          <rect x="52" y="92" width="176" height="10" fill="#C84B31" stroke="#1A1918" strokeWidth="2" />
          {/* Double entrance doors */}
          <rect x="108" y="102" width="64" height="40" fill="#E6EFEF" stroke="#1A1918" strokeWidth="2" />
          <line x1="140" y1="102" x2="140" y2="142" stroke="#1A1918" strokeWidth="2" />
          {/* Side display windows */}
          <rect x="64" y="108" width="34" height="26" fill="#E0A526" stroke="#1A1918" strokeWidth="2" />
          <rect x="182" y="108" width="34" height="26" fill="#E0A526" stroke="#1A1918" strokeWidth="2" />
          {/* Shopping bag icon in window */}
          <rect x="74" y="118" width="14" height="12" fill="#FFFFFF" stroke="#1A1918" strokeWidth="1.5" />
          <path d="M77 118 C77 113, 85 113, 85 118" stroke="#1A1918" strokeWidth="1.5" fill="none" />
        </g>
      );

    case 'gate':
      return (
        <g>
          <rect width="280" height="168" fill="#F2E9D8" />
          {/* Courtyard ground */}
          <rect x="0" y="138" width="280" height="30" fill="#D5C8B2" />
          {/* Side compound walls */}
          <rect x="0" y="84" width="60" height="58" fill="#E4D7C1" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="220" y="84" width="60" height="58" fill="#E4D7C1" stroke="#1A1918" strokeWidth="2.5" />
          {/* Twin pillars */}
          <rect x="52" y="34" width="28" height="108" fill="#C88A1E" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="200" y="34" width="28" height="108" fill="#C88A1E" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="46" y="26" width="40" height="10" fill="#C84B31" stroke="#1A1918" strokeWidth="2" />
          <rect x="194" y="26" width="40" height="10" fill="#C84B31" stroke="#1A1918" strokeWidth="2" />
          {/* Deccan arch spanning the pillars */}
          <path
            d="M80 38 H200 V78 C182 78, 166 56, 140 50 C114 56, 98 78, 80 78 Z"
            fill="#FFFFFF"
            stroke="#1A1918"
            strokeWidth="2.5"
          />
          <path d="M80 38 H200 V48 H80 Z" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
          {/* Iron double gate bars */}
          <rect x="86" y="86" width="52" height="54" fill="none" stroke="#1A1918" strokeWidth="3" />
          <rect x="142" y="86" width="52" height="54" fill="none" stroke="#1A1918" strokeWidth="3" />
          {[98, 110, 122, 134, 154, 166, 178].map((x) => (
            <line key={x} x1={x} y1="86" x2={x} y2="140" stroke="#1A1918" strokeWidth="2.5" />
          ))}
          <line x1="86" y1="112" x2="194" y2="112" stroke="#1A1918" strokeWidth="2.5" />
          {/* Finials */}
          <circle cx="66" cy="20" r="6" fill="#C88A1E" stroke="#1A1918" strokeWidth="2" />
          <circle cx="214" cy="20" r="6" fill="#C88A1E" stroke="#1A1918" strokeWidth="2" />
        </g>
      );

    case 'hotel':
      return (
        <g>
          <rect width="280" height="168" fill="#EFE7D8" />
          {/* Pavement */}
          <rect x="0" y="138" width="280" height="30" fill="#CFC4B0" />
          {/* Building exterior */}
          <rect x="44" y="22" width="192" height="120" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="44" y="22" width="192" height="18" fill="#C84B31" stroke="#1A1918" strokeWidth="2.5" />
          {/* Upper guest windows */}
          {[62, 102, 142, 182].map((x) => (
            <g key={x}>
              <rect x={x} y="54" width="32" height="28" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
              <line x1={x + 16} y1="54" x2={x + 16} y2="82" stroke="#F7F3EB" strokeWidth="1.5" />
            </g>
          ))}
          {/* Balcony rail */}
          <rect x="52" y="88" width="176" height="6" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
          {/* Ground tiffin counter & entrance arch */}
          <path d="M108 142 V114 C108 102, 172 102, 172 114 V142 Z" fill="#E0A526" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="60" y="106" width="34" height="30" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          <rect x="186" y="106" width="34" height="30" fill="#2F4245" stroke="#1A1918" strokeWidth="2" />
          {/* Steam plate emblem */}
          <circle cx="140" cy="124" r="10" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <circle cx="140" cy="124" r="5" fill="#C84B31" />
        </g>
      );

    case 'bank':
      return (
        <g>
          <rect width="280" height="168" fill="#EFE8DB" />
          <rect x="0" y="138" width="280" height="30" fill="#CFC4B0" />
          {/* Pediment & roof */}
          <polygon points="40,56 140,18 240,56" fill="#2F4245" stroke="#1A1918" strokeWidth="2.5" />
          <circle cx="140" cy="40" r="8" fill="#E0A526" stroke="#1A1918" strokeWidth="2" />
          {/* Main wall */}
          <rect x="48" y="56" width="184" height="82" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2.5" />
          {/* Steps */}
          <rect x="38" y="132" width="204" height="8" fill="#D5C8B2" stroke="#1A1918" strokeWidth="2" />
          <rect x="30" y="140" width="220" height="8" fill="#BFB39E" stroke="#1A1918" strokeWidth="2" />
          {/* Four pillars */}
          {[62, 102, 158, 198].map((x) => (
            <g key={x}>
              <rect x={x} y="62" width="20" height="70" fill="#F2EAD8" stroke="#1A1918" strokeWidth="2" />
              <line x1={x + 6} y1="66" x2={x + 6} y2="128" stroke="#C8BDAA" strokeWidth="2" />
              <line x1={x + 14} y1="66" x2={x + 14} y2="128" stroke="#C8BDAA" strokeWidth="2" />
            </g>
          ))}
          {/* Vault door */}
          <rect x="128" y="88" width="24" height="44" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
          <circle cx="146" cy="112" r="2.5" fill="#E0A526" />
        </g>
      );

    case 'shop':
      return (
        <g>
          <rect width="280" height="168" fill="#F2EAD8" />
          <rect x="0" y="138" width="280" height="30" fill="#D8CEBC" />
          {/* Shop awning */}
          <rect x="26" y="18" width="228" height="24" fill="#C84B31" stroke="#1A1918" strokeWidth="2.5" />
          <path d="M26 42 H71 L66 56 H20 Z" fill="#C84B31" stroke="#1A1918" strokeWidth="2" />
          <path d="M71 42 H117 L114 56 H66 Z" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M117 42 H163 L166 56 H114 Z" fill="#C84B31" stroke="#1A1918" strokeWidth="2" />
          <path d="M163 42 H209 L214 56 H166 Z" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M209 42 H254 L260 56 H214 Z" fill="#C84B31" stroke="#1A1918" strokeWidth="2" />
          {/* Interior shelves & goods */}
          <rect x="36" y="56" width="208" height="84" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="46" y="76" width="188" height="5" fill="#8C5836" />
          <rect x="46" y="102" width="188" height="5" fill="#8C5836" />
          {/* Jars and boxes */}
          <rect x="54" y="60" width="16" height="16" fill="#E0A526" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="76" y="62" width="14" height="14" fill="#1B6B63" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="96" y="58" width="18" height="18" fill="#C84B31" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="132" y="60" width="16" height="16" fill="#2F4245" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="156" y="62" width="20" height="14" fill="#E0A526" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="184" y="58" width="14" height="18" fill="#1B6B63" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="206" y="62" width="18" height="14" fill="#C84B31" stroke="#1A1918" strokeWidth="1.5" />
          {/* Display counter */}
          <rect x="36" y="110" width="208" height="30" fill="#1B6B63" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="54" y="118" width="38" height="14" fill="#E0A526" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="108" y="118" width="38" height="14" fill="#FFFFFF" stroke="#1A1918" strokeWidth="1.5" />
          <rect x="162" y="118" width="38" height="14" fill="#C84B31" stroke="#1A1918" strokeWidth="1.5" />
        </g>
      );

    case 'road':
      return (
        <g>
          <rect width="280" height="168" fill="#EFE7D6" />
          {/* Distant low buildings */}
          <rect x="18" y="68" width="44" height="58" fill="#E2D6C1" stroke="#1A1918" strokeWidth="2" />
          <rect x="218" y="60" width="48" height="66" fill="#E2D6C1" stroke="#1A1918" strokeWidth="2" />
          {/* Horizon road vanishing in perspective */}
          <polygon points="0,168 118,96 162,96 280,168" fill="#3D3A36" stroke="#1A1918" strokeWidth="2" />
          {/* Center dashed divider */}
          <polygon points="136,168 139,144 141,144 144,168" fill="#F7F3EB" />
          <polygon points="138,132 139,116 141,116 142,132" fill="#F7F3EB" />
          {/* Iconic teal highway marker board */}
          <rect x="92" y="34" width="6" height="90" fill="#1A1918" />
          <rect x="182" y="34" width="6" height="90" fill="#1A1918" />
          <rect x="74" y="22" width="132" height="44" rx="4" fill="#1B6B63" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="80" y="28" width="120" height="32" rx="2" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          {/* Directional chevron */}
          <path d="M98 44 H168" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          <path d="M158 35 L170 44 L158 53" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {/* Black/yellow milestone */}
          <path d="M226 146 V128 C226 120, 250 120, 250 128 V146 Z" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2" />
          <path d="M226 130 C226 120, 250 120, 250 130 Z" fill="#E0A526" stroke="#1A1918" strokeWidth="2" />
        </g>
      );

    case 'park':
      return (
        <g>
          <rect width="280" height="168" fill="#F2EBD9" />
          {/* Lawn strip */}
          <rect x="0" y="122" width="280" height="46" fill="#6B9062" />
          <rect x="0" y="122" width="280" height="6" fill="#4E6E47" />
          {/* Iron park fence */}
          {[22, 42, 62, 82, 198, 218, 238, 258].map((x) => (
            <line key={x} x1={x} y1="90" x2={x} y2="128" stroke="#1A1918" strokeWidth="2.5" />
          ))}
          <line x1="12" y1="98" x2="92" y2="98" stroke="#1A1918" strokeWidth="2.5" />
          <line x1="188" y1="98" x2="268" y2="98" stroke="#1A1918" strokeWidth="2.5" />
          {/* Banyan / shade trees */}
          <rect x="52" y="70" width="12" height="58" fill="#7D5234" stroke="#1A1918" strokeWidth="2" />
          <circle cx="58" cy="56" r="28" fill="#1B6B63" stroke="#1A1918" strokeWidth="2.5" />
          <circle cx="40" cy="64" r="16" fill="#2A8077" stroke="#1A1918" strokeWidth="2" />
          <rect x="216" y="74" width="12" height="54" fill="#7D5234" stroke="#1A1918" strokeWidth="2" />
          <circle cx="222" cy="60" r="26" fill="#2A8077" stroke="#1A1918" strokeWidth="2.5" />
          {/* Walking path */}
          <polygon points="108,168 124,116 156,116 172,168" fill="#E8DEC8" stroke="#1A1918" strokeWidth="2" />
          {/* Wooden park bench */}
          <rect x="114" y="102" width="52" height="10" rx="1" fill="#C88A1E" stroke="#1A1918" strokeWidth="2" />
          <rect x="112" y="116" width="56" height="8" rx="1" fill="#A66D12" stroke="#1A1918" strokeWidth="2" />
          <line x1="118" y1="102" x2="118" y2="132" stroke="#1A1918" strokeWidth="2.5" />
          <line x1="162" y1="102" x2="162" y2="132" stroke="#1A1918" strokeWidth="2.5" />
        </g>
      );

    case 'ticket':
      return (
        <g>
          <rect width="280" height="168" fill="#EFE7D8" />
          {/* Counter wall */}
          <rect x="26" y="18" width="228" height="150" fill="#FFFFFF" stroke="#1A1918" strokeWidth="2.5" />
          <rect x="26" y="18" width="228" height="22" fill="#E0A526" stroke="#1A1918" strokeWidth="2.5" />
          {/* Window grill */}
          <path d="M84 114 V68 C84 52, 196 52, 196 68 V114 Z" fill="#2F4245" stroke="#1A1918" strokeWidth="2.5" />
          {/* Vertical bars with pass-through arch */}
          {[104, 122, 140, 158, 176].map((x) => (
            <line key={x} x1={x} y1="56" x2={x} y2={x === 140 ? 86 : 114} stroke="#D8CFC0" strokeWidth="2.5" />
          ))}
          <path d="M124 114 V96 C124 88, 156 88, 156 96 V114" fill="#EFE7D8" stroke="#1A1918" strokeWidth="2" />
          {/* Counter ledge */}
          <rect x="52" y="114" width="176" height="12" fill="#C84B31" stroke="#1A1918" strokeWidth="2.5" />
          {/* Stub ticket resting on ledge */}
          <g transform="translate(106 102) rotate(-5)">
            <rect width="68" height="32" rx="3" fill="#E8DEC8" stroke="#1A1918" strokeWidth="2" />
            <line x1="48" y1="0" x2="48" y2="32" stroke="#1A1918" strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="8" y1="12" x2="38" y2="12" stroke="#C84B31" strokeWidth="3" strokeLinecap="round" />
            <line x1="8" y1="21" x2="28" y2="21" stroke="#1A1918" strokeWidth="2" strokeLinecap="round" />
            <circle cx="58" cy="16" r="4" fill="#1B6B63" />
          </g>
        </g>
      );
  }
}

/**
 * Minimal, friendly Hyderabad shopkeeper portrait (flat painted vector).
 */
export function ShopkeeperAvatar({ className = 'w-12 h-12 shrink-0' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#E8DEC8" stroke="#1A1918" strokeWidth="2" />
      {/* Shoulders & kurta collar */}
      <path d="M12 58 C14 44, 22 41, 32 41 C42 41, 50 44, 52 58" fill="#1B6B63" stroke="#1A1918" strokeWidth="2" />
      <path d="M27 41 L32 49 L37 41" fill="#F7F3EB" stroke="#1A1918" strokeWidth="1.5" />
      {/* Head */}
      <circle cx="32" cy="27" r="12" fill="#D9A77D" stroke="#1A1918" strokeWidth="2" />
      {/* Hair */}
      <path d="M20 26 C20 16, 44 16, 44 26 C40 21, 24 21, 20 26 Z" fill="#1A1918" />
      {/* Eyes */}
      <circle cx="28" cy="27" r="1.5" fill="#1A1918" />
      <circle cx="36" cy="27" r="1.5" fill="#1A1918" />
      {/* Friendly mustache & smile */}
      <path d="M26 32 C28 30, 30 30, 32 32 C34 30, 36 30, 38 32" stroke="#1A1918" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M29 34.5 Q32 36.5 35 34.5" stroke="#1A1918" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/**
 * Cheerful celebrating Hyderabad shopkeeper for the 12/12 Charminar Reached finale.
 */
export function ShopkeeperCelebrating({ className = 'w-20 h-20 shrink-0' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Warm painted circular backing */}
      <circle cx="48" cy="48" r="44" fill="#FDF6E7" stroke="#1A1918" strokeWidth="2.5" />
      {/* Static marigold & vermilion celebration accents */}
      <rect x="18" y="20" width="5" height="5" transform="rotate(45 20.5 22.5)" fill="#C88A1E" />
      <rect x="73" y="18" width="5" height="5" transform="rotate(45 75.5 20.5)" fill="#C84B31" />
      <circle cx="15" cy="36" r="2.2" fill="#1B6B63" />
      <circle cx="81" cy="34" r="2.2" fill="#C88A1E" />
      {/* Raised waving arms */}
      <path
        d="M28 60 C21 53, 18 46, 20 39"
        stroke="#1A1918"
        strokeWidth="12.5"
        strokeLinecap="round"
      />
      <path
        d="M28 60 C21 53, 18 46, 20 39"
        stroke="#1B6B63"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="20" cy="36" r="4.5" fill="#D9A77D" stroke="#1A1918" strokeWidth="1.8" />
      <path
        d="M68 60 C75 53, 78 46, 76 39"
        stroke="#1A1918"
        strokeWidth="12.5"
        strokeLinecap="round"
      />
      <path
        d="M68 60 C75 53, 78 46, 76 39"
        stroke="#1B6B63"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="76" cy="36" r="4.5" fill="#D9A77D" stroke="#1A1918" strokeWidth="1.8" />
      {/* Shoulders & kurta */}
      <path
        d="M24 85 C26 65, 36 58, 48 58 C60 58, 70 65, 72 85"
        fill="#1B6B63"
        stroke="#1A1918"
        strokeWidth="2.5"
      />
      <path d="M41 58 L48 70 L55 58" fill="#F7F3EB" stroke="#1A1918" strokeWidth="2" />
      {/* Festive marigold scarf */}
      <path
        d="M36 59 C40 66, 56 66, 60 59"
        stroke="#C84B31"
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Head */}
      <circle cx="48" cy="40" r="15.5" fill="#D9A77D" stroke="#1A1918" strokeWidth="2.5" />
      {/* Hair */}
      <path d="M33 38 C33 25, 63 25, 63 38 C57 32, 39 32, 33 38 Z" fill="#1A1918" />
      {/* Happy smiling eyes */}
      <path d="M40 39 Q42.5 36.5 45 39" stroke="#1A1918" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M51 39 Q53.5 36.5 56 39" stroke="#1A1918" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      {/* Mustache & joyful open smile */}
      <path d="M40 45 C43 43, 45.5 43, 48 45 C50.5 43, 53 43, 56 45" stroke="#1A1918" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M43 48 Q48 53.5 53 48 Z" fill="#FFFFFF" stroke="#1A1918" strokeWidth="1.6" />
    </svg>
  );
}

/**
 * Bespoke flat SVG illustration for the ? ? ? untaught challenge shopfront.
 */
export function MysteryShopArt({
  unlocked,
  className = 'w-full h-full',
}: {
  unlocked: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 280 168"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="280" height="168" fill={unlocked ? '#F4EBD6' : '#E6DFD2'} />
      <rect x="0" y="138" width="280" height="30" fill={unlocked ? '#D8CEBA' : '#CFC7B8'} />
      {/* Awning */}
      <rect x="0" y="0" width="280" height="24" fill={unlocked ? '#C84B31' : '#7B7468'} />
      <path d="M0 24 H56 L50 38 H0 Z" fill={unlocked ? '#C84B31' : '#7B7468'} />
      <path d="M56 24 H112 L108 38 H50 Z" fill="#F7F3EB" />
      <path d="M112 24 H168 L168 38 H108 Z" fill={unlocked ? '#1B6B63' : '#968E80'} />
      <path d="M168 24 H224 L230 38 H168 Z" fill="#F7F3EB" />
      <path d="M224 24 H280 V38 H230 Z" fill={unlocked ? '#C84B31' : '#7B7468'} />

      {/* Six miniature hanging painted sign tiles representing the 6 untaught signs */}
      {[34, 72, 110, 148, 186, 224].map((x, idx) => (
        <g key={x}>
          <line x1={x + 14} y1="38" x2={x + 14} y2="62" stroke="#1A1918" strokeWidth="2" />
          <rect
            x={x}
            y="62"
            width="28"
            height="34"
            rx="2"
            fill={
              unlocked
                ? idx % 3 === 0
                  ? '#1B6B63'
                  : idx % 3 === 1
                    ? '#C88A1E'
                    : '#C84B31'
                : '#B5ADA0'
            }
            stroke="#1A1918"
            strokeWidth="2"
          />
          <text
            x={x + 14}
            y="85"
            textAnchor="middle"
            fill={unlocked && idx % 3 === 1 ? '#1A1918' : '#FFFFFF'}
            fontSize="16"
            fontWeight="700"
          >
            ?
          </text>
        </g>
      ))}

      {/* Wooden display counter */}
      <rect
        x="26"
        y="116"
        width="228"
        height="52"
        fill={unlocked ? '#8C5836' : '#857E72'}
        stroke="#1A1918"
        strokeWidth="2.5"
      />
      <rect
        x="18"
        y="108"
        width="244"
        height="12"
        fill={unlocked ? '#B67C4F' : '#A1998C'}
        stroke="#1A1918"
        strokeWidth="2.5"
      />

      {/* Brass padlock when locked, open brass bell when unlocked */}
      {unlocked ? (
        <g>
          <path d="M126 108 C126 92, 154 92, 154 108 Z" fill="#E0A526" stroke="#1A1918" strokeWidth="2" />
          <circle cx="140" cy="91" r="3" fill="#1A1918" />
        </g>
      ) : (
        <g>
          <path
            d="M130 116 V108 C130 100, 150 100, 150 108 V116"
            stroke="#1A1918"
            strokeWidth="3"
            fill="none"
          />
          <rect
            x="124"
            y="114"
            width="32"
            height="24"
            rx="2"
            fill="#C88A1E"
            stroke="#1A1918"
            strokeWidth="2"
          />
          <circle cx="140" cy="124" r="3" fill="#1A1918" />
          <line x1="140" y1="127" x2="140" y2="132" stroke="#1A1918" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

/**
 * Bespoke flat painted signboard frame used when revealing a custom
 * photographed street sign or spoken name inside LessonView Step C.
 */
export function CustomSignArt({
  source,
  telugu,
  className = 'w-full h-full',
}: {
  source: 'photo' | 'say';
  telugu: string;
  className?: string;
}) {
  const accent = source === 'photo' ? '#1B6B63' : '#C84B31';
  const secondary = source === 'photo' ? '#C88A1E' : '#1B6B63';

  return (
    <svg
      viewBox="0 0 280 168"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="280" height="168" fill="#F2EAD8" />
      {/* Sunlit sandstone wall courses */}
      <line x1="0" y1="126" x2="280" y2="126" stroke="#DFD5C0" strokeWidth="2" />
      <rect x="0" y="138" width="280" height="30" fill="#D8CEBA" />
      {/* Hanging wires */}
      <line x1="76" y1="0" x2="76" y2="34" stroke="#1A1918" strokeWidth="2.5" />
      <line x1="204" y1="0" x2="204" y2="34" stroke="#1A1918" strokeWidth="2.5" />
      {/* Painted tin street plaque */}
      <rect x="28" y="34" width="224" height="92" rx="4" fill="#FFFFFF" stroke="#1A1918" strokeWidth="3" />
      <rect x="36" y="42" width="208" height="76" rx="2" fill={accent} stroke="#1A1918" strokeWidth="2" />
      {/* Corner rivets */}
      <circle cx="44" cy="50" r="2.5" fill={secondary} />
      <circle cx="236" cy="50" r="2.5" fill={secondary} />
      <circle cx="44" cy="110" r="2.5" fill={secondary} />
      <circle cx="236" cy="110" r="2.5" fill={secondary} />
      {/* Telugu lettering centered on plaque */}
      <text
        x="140"
        y="90"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={telugu.length > 8 ? '28' : '36'}
        fontWeight="700"
        fontFamily="Noto Sans Telugu, sans-serif"
      >
        {telugu}
      </text>
    </svg>
  );
}
