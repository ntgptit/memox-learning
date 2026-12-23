import { Contact, Disc, Edge, Face } from './still-life-parts'

export function SpotCoffee() {
  return (
    <>
      <Contact rx={46} />
      <Disc cx={68} cy={98} rx={46} ry={8.5} tone="teal-deep" />
      <Disc cx={68} cy={95.5} rx={46} ry={8.5} tone="teal" />
      <Disc cx={68} cy={95} rx={27} ry={4.6} tone="teal-deep" />
      <Edge d="M93 57 C112 51 113 80 88 81" tone="paper-deep" width={5.5} />
      <Edge d="M93 56 C110 51 111 78 88 79.5" tone="paper-shade" width={3.6} />
      <Face d="M39 48 C39 72 46 92 58 96 H78 C90 92 97 72 97 48Z" tone="paper" />
      <Face d="M79 48 H97 C97 72 90 92 78 96 H70 C78 88 81 68 79 48Z" tone="paper-shade" />
      <Edge d="M40.2 61 C52 70 84 70 95.8 61" tone="teal" width={3} />
      <Edge d="M41.8 67.5 C54 76 82 76 94.2 67.5" tone="teal" width={1.1} opacity="0.8" />
      <Disc cx={68} cy={48} rx={29} ry={8.6} tone="paper-bright" />
      <Disc cx={68} cy={49} rx={25.4} ry={6.6} tone="brick-deep" />
      <Face d="M44 50.5 C52 44.5 74 43.5 88 46.5 C80 47 60 48 52 54.6 C48 53.6 45 52.2 44 50.5Z" tone="brass-deep" />
      <Edge d="M92 95 L112 89.5" tone="brass-deep" width={2} />
      <Disc cx={90} cy={95.6} rx={5} ry={2.4} tone="brass" />
    </>
  )
}

export function SpotApple() {
  return (
    <>
      <Contact rx={34} />
      <Face d="M70 42 C62 33 40 34 34 54 C28 76 44 104 58 105 C64 105.5 66 103 70 103 C74 103 76 105.5 82 105 C96 104 112 76 106 54 C100 34 78 33 70 42Z" tone="brick" />
      <Face d="M91 37.5 C99 40 104 47 106 54 C112 76 96 104 82 105 C76 105.5 74 103 70 103 C91 97 101 66 91 37.5Z" tone="brick-deep" />
      <Face d="M54 40.5 C61 48 79 48 86 40.5 C79 36.5 73 39 70 42 C67 39 61 36.5 54 40.5Z" tone="brick-deep" />
      <Edge d="M70.5 45 C70 37 72 30 77 24" tone="ink-deep" width={3} />
      <Face d="M74 33 C78 20 94 15 108 18 C104 32 88 38 74 33Z" tone="teal" />
      <Face d="M74 33 C86 31 98 25 108 18 C104 32 88 38 74 33Z" tone="teal-deep" />
      <Edge d="M42 60 C41.5 53 44.5 48 50 46.5" tone="paper" width={2} opacity="0.55" />
      <Disc cx={47} cy={72} rx={0.9} ry={1.2} tone="brass" opacity="0.8" />
      <Disc cx={55} cy={83} rx={0.9} ry={1.2} tone="brass" opacity="0.8" />
      <Disc cx={60} cy={62} rx={0.9} ry={1.2} tone="brass" opacity="0.8" />
      <Disc cx={68} cy={76} rx={0.9} ry={1.2} tone="brass" opacity="0.8" />
      <Disc cx={78} cy={64} rx={0.9} ry={1.2} tone="brass" opacity="0.8" />
    </>
  )
}

export function SpotRiceBall() {
  return (
    <>
      <Contact rx={46} />
      <Face d="M70 24 C75 24 79 27 82 32 L108 80 C113 91 108 99 98 99 H42 C32 99 27 91 32 80 L58 32 C61 27 65 24 70 24Z" tone="paper" />
      <Face d="M76 25.8 C78.6 27.2 80.4 29.2 82 32 L108 80 C113 91 108 99 98 99 H84 C96 98 99 90 94 80Z" tone="paper-shade" />
      <Edge d="M60 41 L63 39 M52 58 L55 60 M80 48 L82 51 M46 72 L49 70 M88 66 L91 68 M66 33 L69 35 M42 84 L44 87 M98 84 L100 87" tone="paper-deep" width={1.6} />
      <Disc cx={70} cy={54} rx={6.4} tone="brick-deep" />
      <Disc cx={69} cy={53} rx={5} tone="brick" />
      <Face d="M48 68 H92 V99 H48Z" tone="ink" />
      <Face d="M80 68 H92 V99 H80Z" tone="ink-deep" />
      <Edge d="M53 74 H75 M53 80 H68" tone="ink-soft" width={1.2} opacity="0.7" />
      <Face d="M18 98 H122 L114 106 H26Z" tone="teal" />
      <Face d="M92 98 H122 L114 106 H88Z" tone="teal-deep" />
    </>
  )
}

export function SpotTeapot() {
  return (
    <>
      <Contact rx={38} />
      <Edge d="M46 58 C38 10 106 10 98 58" tone="brass-deep" width={3.4} />
      <Edge d="M58 26.4 C66 20.6 78 20.6 86 26.4" tone="ink-deep" width={6} />
      <Face d="M44 82 C30 79 30 62 17 49 L27 45.5 C35 53 38 60 48 62Z" tone="teal" />
      <Face d="M17 49 L27 45.5 L28.4 47 L18.6 50.7Z" tone="teal-deep" />
      <Face d="M40 66 C34 86 46 102 58 103 H86 C98 102 110 86 104 66 C98 52 46 52 40 66Z" tone="teal" />
      <Face d="M86 56.4 C95 58 101 60 104 66 C110 86 98 102 86 103 H74 C90 95 94 74 86 56.4Z" tone="teal-deep" />
      <Face d="M56 102.5 H88 V106 H56Z" tone="teal-deep" />
      <Face d="M50 57 C53 45 91 45 94 57 C84 61 60 61 50 57Z" tone="teal" />
      <Face d="M80 48.6 C87 50 92.4 52 94 57 C90 58.6 85 59.6 80 59.9Z" tone="teal-deep" />
      <Edge d="M50 57 C60 61 84 61 94 57" tone="paper" width={1.4} opacity="0.8" />
      <Face d="M69 44 H75 V48.5 H69Z" tone="brass-deep" />
      <Disc cx={72} cy={42} rx={4.4} tone="brass" />
      <Edge d="M39 80 C52 88 92 88 105 80" tone="paper" width={1.6} opacity="0.75" />
      <Edge d="M41 85.5 C54 93 90 93 103 85.5" tone="paper" width={1} opacity="0.55" />
    </>
  )
}

export function SpotBread() {
  return (
    <>
      <Contact rx={48} />
      <Face d="M88 36 L42 29 C28 31 23 45 31 50 V90 C31 92.5 32 93.6 34 94 L82 103 V56Z" tone="brass-deep" />
      <Face d="M88 36 L42 29 C30 31 25 42 29.5 48.5 L77 57 C71 48 76 38 88 36Z" tone="brass" />
      <Edge d="M47 33.5 C42 37 41 43 43 48 M59 35.3 C54 39 53 45 55 50 M71 37.2 C66 41 65 47 67 52" tone="brick-deep" width={1.4} opacity="0.55" />
      <Face d="M78 58 C70 53 73 38 87 36 C93 33.4 104 33.4 110 36 C124 38 125 53 117 58 V99 C117 102 115 103.5 112 103.5 H83 C80 103.5 78 102 78 99Z" tone="brick-deep" />
      <Face d="M81.4 57 C74.6 52 78 41 88 39.5 C94 37 103 37 109 39.5 C119.6 41 121 52 113.6 57 V98 C113.6 99.6 113 100.2 111.4 100.2 H83.6 C82 100.2 81.4 99.6 81.4 98Z" tone="paper" />
      <Face d="M104 38 C119.6 39 121 52 113.6 57 V98 C113.6 99.6 113 100.2 111.4 100.2 H102 C108 86 108 58 104 38Z" tone="paper-shade" />
      <Disc cx={91} cy={52} rx={1.8} ry={1.2} tone="paper-deep" />
      <Disc cx={98} cy={64} rx={1.4} ry={2} tone="paper-deep" />
      <Disc cx={89} cy={72} rx={1.6} ry={1.1} tone="paper-deep" />
      <Disc cx={96} cy={84} rx={2} ry={1.3} tone="paper-deep" />
      <Disc cx={105} cy={49} rx={1.4} ry={1} tone="paper-deep" />
      <Disc cx={88} cy={91} rx={1.3} ry={1} tone="paper-deep" />
    </>
  )
}
