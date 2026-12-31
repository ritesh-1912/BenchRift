import { memo } from 'react'
import { Cpu, Mail as InboxButton, Monitor } from 'lucide-react'
export const Office = memo(function Office({
  stage,
  servers,
  go,
}: {
  stage: number
  servers: number
  go: (i: number) => void
}) {
  const night = stage >= 4
  return (
    <div className="ga-office">
      <svg
        viewBox="0 0 800 390"
        role="img"
        aria-label="Nexa garage workspace, with a development desk, planning board and server rack"
      >
        <defs>
          <linearGradient id="garageWall" x2="1" y2="1">
            <stop stopColor="#392954" />
            <stop offset="1" stopColor="#181834" />
          </linearGradient>
          <linearGradient id="garageSky" x2="0" y2="1">
            <stop stopColor={night ? '#291a69' : '#7954cc'} />
            <stop offset=".67" stopColor={night ? '#634db1' : '#fa9487'} />
            <stop offset="1" stopColor="#ffd594" />
          </linearGradient>
          <radialGradient id="garageGlow">
            <stop stopColor="#ffad6b" stopOpacity=".46" />
            <stop offset="1" stopColor="#ff915a" stopOpacity="0" />
          </radialGradient>
          <pattern id="gaWood" width="90" height="24" patternUnits="userSpaceOnUse">
            <path d="M0 24H90M10 0v24" stroke="#fa85af" opacity=".16" />
          </pattern>
        </defs>
        <rect width="800" height="390" fill="url(#garageWall)" />
        <rect y="304" width="800" height="86" fill="#201932" />
        <path d="M0 319h800M0 347h800M0 384h800" stroke="#493052" strokeWidth="2" />
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={'M' + i * 65 + ' 304l' + (i - 6) * 20 + ' 90'} stroke="#4a2e50" />
        ))}
        <rect
          x="38"
          y="29"
          width="287"
          height="179"
          rx="5"
          fill="#110e2b"
          stroke="#58406c"
          strokeWidth="7"
        />
        <rect x="46" y="36" width="271" height="164" fill="url(#garageSky)" />
        <circle cx="218" cy={night ? 80 : 123} r="29" fill={night ? '#f6edff' : '#ffeaad'} />
        {Array.from({ length: 17 }, (_, i) => {
          const h = 25 + ((i * 53) % 65)
          return (
            <g key={i}>
              <rect
                x={46 + 16 * i}
                y={200 - h}
                width="16"
                height={h}
                fill={i % 2 ? '#654477' : '#493460'}
              />
              {[0, 1, 2].map((j) => (
                <rect
                  key={j}
                  x={49 + 16 * i}
                  y={206 - h + j * 8}
                  width="5"
                  height="3"
                  fill="#ffc47a"
                  opacity={i % 3 ? 0.65 : 1}
                />
              ))}
            </g>
          )
        })}
        <path d="M49 170l47 -28 37 36 36 -20 38 19 35 -12 74 21v14H49" fill="#352451" />
        <path d="M132 36v164m115 -164v164M46 98h271" stroke="#271a43" strokeWidth="7" />
        <path d="M0 0h800v15H0M0 0h17v304H0M343 0h18v304h-18M768 0h18v304h-18" fill="#17132d" />
        <path d="M355 14Q555 101 779 14" stroke="#100f23" strokeWidth="3" fill="none" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle
            key={i}
            cx={369 + i * 36}
            cy={23 + Math.sin((i * Math.PI) / 11) * 36}
            r="4.3"
            fill="#ffd799"
          />
        ))}
        <rect
          x="388"
          y="79"
          width="197"
          height="114"
          rx="5"
          fill="#2c2745"
          stroke="#a46d71"
          strokeWidth="6"
        />
        <text x="404" y="103" fill="#fce2ad" fontSize="15" fontWeight="bold" letterSpacing="3">
          NEXA / 01
        </text>
        {['REGISTER', 'SEARCH', 'BOOK'].map((label, i) => (
          <g key={label}>
            <rect
              x={405 + i * 56}
              y={116 + (i % 2) * 8}
              width="46"
              height="40"
              fill={['#ffb785', '#b591ff', '#66ddca'][i]}
            />
            <text x={410 + i * 56} y={130 + (i % 2) * 8} fontSize="7" fill="#1e1231">
              {label}
            </text>
            <path d={`M${411 + i * 56} ${138 + (i % 2) * 8}h30m-30 6h22`} stroke="#604270" />
            {stage > i && (
              <path
                d={`M${420 + i * 56} 168l5 6 12 -13`}
                fill="none"
                stroke="#68f9da"
                strokeWidth="3"
              />
            )}
          </g>
        ))}
        <path d="M618 62h124v9H618zM618 119h124v8H618z" fill="#97607c" />
        {['#9475ff', '#e88d8a', '#52b7b2', '#f9b66f', '#8476be'].map((c, i) => (
          <rect
            key={i}
            x={626 + i * 13}
            y={83 + (i % 2) * 8}
            width="11"
            height={36 - (i % 2) * 8}
            fill={c}
          />
        ))}
        <text x="631" y="54" fill="#ffb0dd" fontSize="29" fontWeight="800">
          {stage === 5 ? '100 ✓' : '</>'}
        </text>
        <ellipse cx="195" cy="226" rx="202" ry="160" fill="url(#garageGlow)" />
        <path d="M145 248L107 163l55 -41" fill="none" stroke="#19172d" strokeWidth="9" />
        <path d="M151 133l22 -20 30 10 -37 36z" fill="#ffac6a" />
        <circle cx="185" cy="142" r="9" fill="#ffedaa" />
        <rect x="114" y="259" width="454" height="82" fill="#151529" />
        <path d="M138 264v85m414 -85v85" stroke="#633955" strokeWidth="16" />
        <path d="M110 247h435l38 21H85z" fill="#d38173" />
        <rect x="85" y="268" width="498" height="13" fill="#854762" />
        <rect x="85" y="268" width="498" height="13" fill="url(#gaWood)" />
        <path d="M137 249h36" stroke="#37233a" strokeWidth="9" />
        <rect
          x="217"
          y="153"
          width="160"
          height="88"
          rx="6"
          fill="#181630"
          stroke="#a788ca"
          strokeWidth="4"
        />
        <path d="M296 242v9m-26 0h52" stroke="#52365a" strokeWidth="6" />
        {Array.from({ length: 8 }, (_, i) => (
          <rect
            key={i}
            x={233 + (i % 3) * 9}
            y={166 + i * 9}
            width={44 + ((i * 37) % 66)}
            height="4"
            rx="2"
            fill={['#69e5d2', '#ea9ade', '#aa97ff'][i % 3]}
          />
        ))}
        <path d="M396 210h98l-8 46H387z" fill="#9b82bd" />
        <circle cx="443" cy="232" r="6" fill="#efe6ff" />
        <path d="M393 257h97M215 260h128" stroke="#392440" strokeWidth="5" />
        <path d="M522 229q33 -15 19 9h-19" fill="none" stroke="#fff3cc" strokeWidth="4" />
        <rect x="511" y="220" width="23" height="28" rx="4" fill="#ffe8c7" />
        <rect
          x="614"
          y="164"
          width="124"
          height="169"
          rx="6"
          fill="#19162e"
          stroke="#685486"
          strokeWidth="5"
        />
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i}>
            <rect x="625" y={175 + 30 * i} width="102" height="23" rx="4" fill="#3d345c" />
            <path d={'M636 ' + (187 + i * 30) + 'h49'} stroke="#18192f" strokeWidth="6" />
            <circle
              className="ga-led"
              cx="712"
              cy={187 + i * 30}
              r="4"
              fill={stage >= 2 && i <= servers ? '#63ffce' : '#8d73b0'}
            />
          </g>
        ))}
        <path d="M281 367h80m-40 -37v37" stroke="#0f1023" strokeWidth="10" />
        <rect x="250" y="274" width="146" height="69" rx="25" fill="#15132c" />
        <rect
          x="255"
          y="266"
          width="135"
          height="68"
          rx="21"
          fill="#493669"
          stroke="#755992"
          strokeWidth="4"
        />
        <path
          d="M60 307Q-6 222 47 244L63 288Q47 167 79 221L70 279Q99 191 108 249L70 313"
          fill="#51ad9c"
        />
        <path d="M37 292h55l-10 49H48z" fill="#d97f71" />
      </svg>
      {[InboxButton, Monitor, Cpu].map((Icon, i) => (
        <button key={i} className={'ga-hot ga-h' + i} onClick={() => go([1, 2, 3][i])}>
          <Icon />
          {['Mail', 'Desk', 'Servers'][i]}
        </button>
      ))}
    </div>
  )
})
