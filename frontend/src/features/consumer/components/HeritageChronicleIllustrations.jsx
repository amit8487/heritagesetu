/**
 * Custom inline editorial heritage illustrations and fine-line craft icons
 * built to match HeritageSetu's ivory, terracotta, forest, and antique-gold palette.
 */

export function GangaYamunaWatermark({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1200 920"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      {/* Subtle cartographic parallels and guild meridian arcs */}
      <g stroke="#bb9655" strokeWidth="1" opacity="0.22">
        <path d="M40 160 C 310 120, 620 210, 1160 140" strokeDasharray="4 6" />
        <path d="M60 470 C 400 430, 760 520, 1140 440" strokeDasharray="4 6" />
        <path d="M80 760 C 420 710, 790 800, 1120 730" strokeDasharray="4 6" />
        <circle cx="600" cy="460" r="310" strokeDasharray="2 7" />
        <circle cx="600" cy="460" r="220" strokeDasharray="3 8" />
      </g>

      {/* Stylized Ganga-Yamuna confluence river flow lines */}
      <g stroke="#7d3528" strokeLinecap="round" opacity="0.16">
        <path
          d="M-40 110 C 170 155, 290 250, 460 325 C 630 400, 750 470, 860 565 C 970 660, 1080 735, 1240 770"
          strokeWidth="2.2"
        />
        <path
          d="M-20 128 C 185 170, 300 264, 470 338 C 640 412, 758 482, 868 577 C 978 672, 1088 746, 1240 784"
          strokeWidth="1"
        />
        <path
          d="M120 20 C 260 145, 360 280, 505 348"
          strokeWidth="1.5"
          strokeDasharray="6 5"
        />
      </g>

      {/* Subtle directional lotus-compass marks along river basin */}
      <g stroke="#234638" strokeWidth="1" opacity="0.16">
        <polygon points="240,210 247,222 240,234 233,222" />
        <polygon points="600,398 607,410 600,422 593,410" />
        <polygon points="940,636 947,648 940,660 933,648" />
      </g>
    </svg>
  )
}

export function OrnamentalCrestMotif({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 220 34"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 20 C 38 20, 58 20, 76 17 C 90 14, 98 6, 110 4 C 122 6, 130 14, 144 17 C 162 20, 182 20, 212 20"
        stroke="#bb9655"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M36 25 C 66 25, 84 22, 110 12 C 136 22, 154 25, 184 25"
        stroke="#7d3528"
        strokeWidth="1"
        strokeOpacity="0.65"
        strokeLinecap="round"
      />
      {/* Central lotus diamond */}
      <path
        d="M110 7 L116 15 L110 23 L104 15 Z"
        fill="#fffdf8"
        stroke="#7d3528"
        strokeWidth="1.3"
      />
      <circle cx="110" cy="15" r="2" fill="#bb9655" />
      {/* Flanking foliage leaves */}
      <path
        d="M78 16 C 83 11, 90 11, 93 15 C 88 18, 82 18, 78 16 Z"
        fill="#234638"
        fillOpacity="0.78"
      />
      <path
        d="M142 16 C 137 11, 130 11, 127 15 C 132 18, 138 18, 142 16 Z"
        fill="#234638"
        fillOpacity="0.78"
      />
      <circle cx="56" cy="20" r="2" fill="#bb9655" />
      <circle cx="164" cy="20" r="2" fill="#bb9655" />
    </svg>
  )
}

export function OrnamentalCornerMotif({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      {/* Classic corner paisley/kairi & botanical scroll */}
      <path
        d="M6 54 L6 12 C6 8.5 8.5 6 12 6 L54 6"
        stroke="#7d3528"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M12 46 L12 15 C12 13.3 13.3 12 15 12 L46 12"
        stroke="#bb9655"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      {/* Corner paisley bloom */}
      <path
        d="M16 30 C 16 20, 23 16, 31 16 C 28 24, 24 28, 16 30 Z"
        fill="#234638"
        fillOpacity="0.22"
        stroke="#234638"
        strokeWidth="1.2"
      />
      <path
        d="M19 25 C 21 20, 25 18, 28 18"
        stroke="#7d3528"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.8" fill="#bb9655" stroke="#7d3528" strokeWidth="1" />
      <circle cx="38" cy="12" r="1.6" fill="#7d3528" />
      <circle cx="12" cy="38" r="1.6" fill="#7d3528" />
    </svg>
  )
}

export function UPHorizonIllustration({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1440 280"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMax slice"
    >
      {/* Distant soft parchment horizon glow */}
      <defs>
        <linearGradient id="hsHorizonSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8f3e8" stopOpacity="0" />
          <stop offset="55%" stopColor="#f2ead9" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#e8dcc6" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="1440" height="250" fill="url(#hsHorizonSky)" />

      {/* Back layer: subtle sandstone silhouettes of distant UP temples & gates */}
      <g fill="#d9cab1" opacity="0.7">
        {/* Distant Kashi shikhars left-center */}
        <path d="M180 236 L180 165 L192 142 L204 126 L216 142 L228 165 L228 236 Z" />
        <path d="M236 236 L236 182 L248 158 L260 182 L260 236 Z" />
        {/* Distant Awadhi domes & minarets right-center */}
        <path d="M980 236 L980 176 L1045 176 L1045 236 Z" />
        <path d="M992 176 C996 148, 1029 148, 1033 176 Z" />
        <rect x="965" y="136" width="8" height="100" />
        <rect x="1052" y="136" width="8" height="100" />
        <circle cx="969" cy="133" r="5" />
        <circle cx="1056" cy="133" r="5" />
      </g>

      {/* Midground botanical canopies (banyan & neem clusters) */}
      <g fill="#566b58" opacity="0.86">
        <circle cx="65" cy="208" r="34" />
        <circle cx="102" cy="200" r="28" />
        <circle cx="136" cy="214" r="24" />
        <circle cx="430" cy="214" r="26" />
        <circle cx="462" cy="204" r="31" />
        <circle cx="496" cy="215" r="23" />
        <circle cx="905" cy="212" r="28" />
        <circle cx="938" cy="203" r="32" />
        <circle cx="1325" cy="208" r="32" />
        <circle cx="1365" cy="200" r="36" />
        <circle cx="1405" cy="214" r="28" />
      </g>

      {/* Architectural mid-ground: Awadhi arches, Kashi shikhars, artisan courtyard rooftops */}
      <g>
        {/* Left cluster: Varanasi ghat pavilions & shikhara */}
        <path
          d="M150 244 L150 184 L322 184 L322 244 Z"
          fill="#c9ae82"
          stroke="#7d3528"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        {/* Tall Kashi shikhar */}
        <path
          d="M276 184 L286 132 L297 104 L308 132 L318 184 Z"
          fill="#bb9655"
        />
        <line x1="297" y1="88" x2="297" y2="105" stroke="#7d3528" strokeWidth="1.8" />
        <circle cx="297" cy="94" r="3" fill="#bb9655" />
        {/* Smaller chhatri dome */}
        <path d="M172 184 C178 158, 212 158, 218 184 Z" fill="#bb9655" />
        <rect x="176" y="184" width="38" height="24" fill="#e6d7bd" />
        {/* Cusped ghat arches */}
        <path d="M164 244 L164 218 C164 206, 184 206, 184 218 L184 244 Z" fill="#7d3528" fillOpacity="0.82" />
        <path d="M196 244 L196 218 C196 206, 216 206, 216 218 L216 244 Z" fill="#7d3528" fillOpacity="0.82" />
        <path d="M228 244 L228 218 C228 206, 248 206, 248 218 L248 244 Z" fill="#7d3528" fillOpacity="0.82" />
        <path d="M260 244 L260 218 C260 206, 280 206, 280 218 L280 244 Z" fill="#7d3528" fillOpacity="0.82" />

        {/* Center courtyard havelis & pitched artisan workshop roofs */}
        <path d="M510 244 L510 198 L565 180 L620 198 L620 244 Z" fill="#d3b88c" />
        <path d="M620 244 L620 206 L740 206 L740 244 Z" fill="#c7a572" />
        <path d="M740 244 L740 192 L808 174 L876 192 L876 244 Z" fill="#d3b88c" />
        {/* Center arches & lattice windows */}
        <rect x="536" y="210" width="14" height="20" rx="7" fill="#7d3528" fillOpacity="0.72" />
        <rect x="576" y="210" width="14" height="20" rx="7" fill="#7d3528" fillOpacity="0.72" />
        <rect x="650" y="216" width="18" height="28" rx="9" fill="#234638" fillOpacity="0.72" />
        <rect x="692" y="216" width="18" height="28" rx="9" fill="#234638" fillOpacity="0.72" />
        <rect x="782" y="206" width="16" height="22" rx="8" fill="#7d3528" fillOpacity="0.72" />
        <rect x="818" y="206" width="16" height="22" rx="8" fill="#7d3528" fillOpacity="0.72" />

        {/* Right cluster: Lucknow Awadhi darwaza & domes */}
        <path
          d="M1076 244 L1076 176 L1288 176 L1288 244 Z"
          fill="#c9ae82"
          stroke="#7d3528"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <path d="M1146 176 C1154 134, 1210 134, 1218 176 Z" fill="#bb9655" />
        <line x1="1182" y1="122" x2="1182" y2="144" stroke="#7d3528" strokeWidth="1.6" />
        <path d="M1098 176 C1102 156, 1126 156, 1130 176 Z" fill="#d9c39b" />
        <path d="M1234 176 C1238 156, 1262 156, 1266 176 Z" fill="#d9c39b" />
        {/* Tall central Awadhi gateway arch */}
        <path
          d="M1160 244 L1160 202 C1160 184, 1204 184, 1204 202 L1204 244 Z"
          fill="#7d3528"
          fillOpacity="0.86"
        />
        <path d="M1102 244 L1102 214 C1102 204, 1124 204, 1124 214 L1124 244 Z" fill="#7d3528" fillOpacity="0.75" />
        <path d="M1240 244 L1240 214 C1240 204, 1262 204, 1262 214 L1262 244 Z" fill="#7d3528" fillOpacity="0.75" />
      </g>

      {/* Foreground foliage silhouettes grounding the townscape */}
      <g fill="#234638">
        <circle cx="28" cy="236" r="24" />
        <circle cx="72" cy="232" r="22" />
        <circle cx="352" cy="236" r="22" />
        <circle cx="388" cy="230" r="26" />
        <circle cx="892" cy="238" r="20" />
        <circle cx="1044" cy="234" r="24" />
        <circle cx="1334" cy="234" r="24" />
        <circle cx="1384" cy="232" r="28" />
        <circle cx="1426" cy="238" r="22" />
      </g>

      {/* Riverbank & ghat steps connecting seamlessly into Act 3's --hs-color-terracotta (#7d3528) */}
      <rect x="0" y="232" width="1440" height="7" fill="#bb9655" fillOpacity="0.58" />
      <rect x="0" y="239" width="1440" height="6" fill="#9a4b3b" />
      <path
        d="M0 245 L1440 245 L1440 280 L0 280 Z"
        fill="#7d3528"
      />
      {/* Ghat step accents along top edge of terracotta */}
      <g fill="#662a1f" opacity="0.72">
        <rect x="148" y="245" width="176" height="4" />
        <rect x="160" y="249" width="152" height="3" />
        <rect x="1086" y="245" width="194" height="4" />
        <rect x="1100" y="249" width="166" height="3" />
      </g>
    </svg>
  )
}

export function ZariWeavePattern({ className = '' }) {
  return (
    <svg
      className={className}
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="hsZariWeave"
          width="56"
          height="56"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M28 4 L52 28 L28 52 L4 28 Z"
            fill="none"
            stroke="#f6eedc"
            strokeWidth="0.9"
            strokeOpacity="0.08"
          />
          <circle
            cx="28"
            cy="28"
            r="3.2"
            fill="none"
            stroke="#bb9655"
            strokeWidth="0.85"
            strokeOpacity="0.1"
          />
          <circle cx="4" cy="4" r="1.4" fill="#f6eedc" fillOpacity="0.07" />
          <circle cx="52" cy="52" r="1.4" fill="#f6eedc" fillOpacity="0.07" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hsZariWeave)" />
    </svg>
  )
}

export function PathwayIcon({ variant, className = '' }) {
  if (variant === 'loom') {
    return (
      <svg
        className={className}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="4"
          y="5"
          width="20"
          height="18"
          rx="2"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line x1="9" y1="5" x2="9" y2="23" stroke="currentColor" strokeWidth="1.3" />
        <line x1="14" y1="5" x2="14" y2="23" stroke="currentColor" strokeWidth="1.3" />
        <line x1="19" y1="5" x2="19" y2="23" stroke="currentColor" strokeWidth="1.3" />
        <path
          d="M2 14 C7 11.5, 21 16.5, 26 14"
          stroke="#7d3528"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  return (
    <svg
      className={className}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 5 H20 C21.6 5 23 6.3 23 8 V20 C23 21.7 21.6 23 20 23 H8 C6.3 23 5 21.7 5 20 V7 C5 5.9 5.9 5 7 5 Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <line x1="9.5" y1="10.5" x2="18.5" y2="10.5" stroke="#7d3528" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="9.5" y1="14.5" x2="18.5" y2="14.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <line x1="9.5" y1="18.5" x2="15" y2="18.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  )
}

export function PillarIcon({ variant, className = '' }) {
  switch (variant) {
    case 'artisans':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M5 20 C11 14, 25 14, 31 20 C25 26, 11 26, 5 20 Z"
            stroke="#f6eedc"
            strokeWidth="1.5"
          />
          <circle cx="18" cy="20" r="3.2" stroke="#bb9655" strokeWidth="1.5" />
          <line x1="18" y1="6" x2="18" y2="12" stroke="#f6eedc" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="18" y1="28" x2="18" y2="32" stroke="#f6eedc" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )
    case 'traditions':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M18 6 C23 11, 25 16, 25 22 H11 C11 16, 13 11, 18 6 Z"
            stroke="#f6eedc"
            strokeWidth="1.5"
          />
          <path
            d="M8 25 C12 22.5, 24 22.5, 28 25"
            stroke="#bb9655"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line x1="7" y1="29" x2="29" y2="29" stroke="#f6eedc" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )
    case 'comparison':
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="6" y="8" width="10" height="20" rx="1.5" stroke="#f6eedc" strokeWidth="1.5" />
          <rect x="20" y="8" width="10" height="20" rx="1.5" stroke="#bb9655" strokeWidth="1.5" />
          <line x1="9" y1="14" x2="13" y2="14" stroke="#f6eedc" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="9" y1="19" x2="13" y2="19" stroke="#f6eedc" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="23" y1="14" x2="27" y2="14" stroke="#bb9655" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="23" y1="19" x2="27" y2="19" stroke="#bb9655" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )
    default:
      return (
        <svg className={className} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path
            d="M18 5 L29 10.5 V18.5 C29 24.5 24.2 29.5 18 31.5 C11.8 29.5 7 24.5 7 18.5 V10.5 L18 5 Z"
            stroke="#f6eedc"
            strokeWidth="1.5"
          />
          <path
            d="M14 18.5 L17 21.5 L22.5 15"
            stroke="#bb9655"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
  }
}
