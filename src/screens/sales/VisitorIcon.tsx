import type { Visitor } from '../../portfolio/salesTable'

/** One fair-stand visitor as a 12 x 12 pixel drawing, the way SectorIcon draws a sector: crisp and integer scaled (the CSS sizes are 24 and 48 px). */
const FILL = { k: 'var(--navy)', s: '#e9b98f', a: 'var(--teal)', b: 'var(--slate)', w: 'var(--surface)', y: 'var(--warn)', r: 'var(--bad)' } as const

const ART: Record<Visitor, string[]> = {
  // HR manager: a lanyard badge on a teal jacket
  hr: ['....kkkk....', '...kssssk...', '...ssssss...', '...ssssss...', '....ssss....', '..aaawwaaa..', '.aaaawwaaaa.', '.aaaabbaaaa.', '.aaaabbaaaa.', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '............'],
  // Boss: bowler hat and a yellow tie on a dark suit
  boss: ['....kkkk....', '...kkkkkk...', '..kkkkkkkk..', '...ssssss...', '....ssss....', '.kkkkyykkkk.', '.kkkkyykkkk.', '.kkkkyykkkk.', '.kkkkkykkkk.', '.kkkkkkkkkk.', '.kkkkkkkkkk.', '............'],
  // Student: hoodie with a backpack
  student: ['....kkkk....', '...kkkkkk...', '...ssssss...', '...ssssss...', '....ssss....', '.baaaaaaaab.', '.baaaaaaaab.', '.baaaaaaaab.', '.bbaaaaaabb.', '..aaaaaaaa..', '..aaaaaaaa..', '............'],
  // Rival's spy: hat, dark glasses, red coat
  spy: ['...kkkkkk...', '..kkkkkkkk..', '.kkkkkkkkkk.', '...kkkkkk...', '....ssss....', '..rrrrrrrr..', '.rrrrrkrrrr.', '.rrrrrkrrrr.', '.rrrrrkrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '............'],
  // Free-pen hunter: just the pen they came for
  pen: ['..........bb', '.........bbk', '........bbk.', '.......bbk..', '......bbk...', '.....bbk....', '....bbk.....', '...bbk......', '..yyk.......', '.kkk........', '.k..........', '............'],
}

export default function VisitorIcon({ kind }: { kind: Visitor }) {
  const cells: React.ReactNode[] = []
  ART[kind].forEach((row, y) => {
    for (let x = 0; x < 12; x++) {
      const fill = FILL[row[x] as keyof typeof FILL]
      if (fill) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} style={{ fill }} />)
    }
  })
  return <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">{cells}</svg>
}
