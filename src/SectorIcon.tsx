import './screens/emptystate.css'

type Art = { rows: string[]; palette: Record<string, string>; tint: string }

const ART = {
  bread: { tint: '#f6e6c8', palette: { a: '#8a5a2b', b: '#e0a85a', c: '#f6d58f' }, rows: [
    '............', '............', '...aaaaaa...', '..abbbbbba..', '.abcbbcbbba.', '.abbbbbbbba.',
    '.abbcbbbbba.', '.abbbbbbbba.', '..aabbbbaa..', '...aaaaaa...', '............', '............'] },
  scissors: { tint: '#fbe1e6', palette: { r: '#d9534f', s: '#5b6770' }, rows: [
    '.rr......rr.', 'r..r....r..r', 'r..r....r..r', '.rr.s..s.rr.', '...ss..ss...', '....ssss....',
    '.....ss.....', '....ssss....', '...ss..ss...', '..ss....ss..', '.ss......ss.', '............'] },
  car: { tint: '#e3eefb', palette: { a: '#d9534f', g: '#bfe3f2', k: '#37474f', w: '#b0bec5' }, rows: [
    '............', '............', '...aaaaaa...', '..agggaggga.', '.aaaaaaaaaaa', 'aaaaaaaaaaaa',
    'aaaaaaaaaaaa', '..kkk..kkk..', '..kwk..kwk..', '..kkk..kkk..', '............', '............'] },
  factory: { tint: '#e8edf0', palette: { b: '#a0522d', d: '#5b6770', s: '#cfd8dc', y: '#f2c14e' }, rows: [
    '.........s..', '........dd..', '.d..d...dd..', '.dd.dd..dd..', '.bbbbbbbbbb.', '.bybybybybb.',
    '.bbbbbbbbbb.', '.bybybybybb.', '.bbbbbbbbbb.', '.bbbbddbbbb.', '.bbbbddbbbb.', '............'] },
  bag: { tint: '#fbe3ee', palette: { a: '#e0457b', d: '#a02c57', c: '#ffd1e1' }, rows: [
    '............', '....dddd....', '...d....d...', '...d....d...', '.aaaaaaaaaa.', '.aaaaaaaaaa.',
    '.aaaaccaaaa.', '.aaaaccaaaa.', '.aaaaaaaaaa.', '.aaaaaaaaaa.', '.dddddddddd.', '............'] },
  laptop: { tint: '#e0f1f8', palette: { k: '#37474f', s: '#4fa6c9', l: '#bfe9f6', w: '#b0bec5' }, rows: [
    '............', '............', '.kkkkkkkkkk.', '.kssssssssk.', '.ksllllssssk', '.kslllsssssk',
    '.kssssssssk.', '.kkkkkkkkkk.', 'wwwwwwwwwwww', '.wwwwwwwwww.', '............', '............'] },
  truck: { tint: '#e3ecf8', palette: { a: '#3b82c4', c: '#f2c14e', g: '#bfe3f2', k: '#37474f' }, rows: [
    '............', '............', '.aaaaaaa....', '.aaaaaaa.ccc', '.aaaaaaa.cgc', '.aaaaaaaaccc',
    '.aaaaaaaaccc', '.aaaaaaaaccc', '..kk....kk..', '..kk....kk..', '............', '............'] },
  cross: { tint: '#fde4e2', palette: { a: '#d9534f', w: '#ffffff' }, rows: [
    '............', '..aaaaaaaa..', '.aaaaaaaaaa.', '.aaaawwaaaa.', '.aaaawwaaaa.', '.awwwwwwwwa.',
    '.awwwwwwwwa.', '.aaaawwaaaa.', '.aaaawwaaaa.', '.aaaaaaaaaa.', '..aaaaaaaa..', '............'] },
  plate: { tint: '#fdebd3', palette: { k: '#78909c', w: '#ffffff', f: '#e8863a' }, rows: [
    '............', '...kkkkkk...', '..kwwwwwwk..', '.kwwwffwwwk.', '.kwwffffwwk.', '.kwwffffwwk.',
    '.kwwwffwwwk.', '..kwwwwwwk..', '...kkkkkk...', '............', '............', '............'] },
  building: { tint: '#e6eaf2', palette: { a: '#8d9db6', d: '#546e7a', y: '#f2c14e' }, rows: [
    '..aaaaaaaa..', '..ayayayaa..', '..aaaaaaaa..', '..ayayayaa..', '..aaaaaaaa..', '..ayayayaa..',
    '..aaaaaaaa..', '..ayayayaa..', '..aaaddaaa..', '..aaaddaaa..', 'dddddddddddd', '............'] },
  cup: { tint: '#efe3d8', palette: { w: '#ffffff', b: '#6f4e37', s: '#b0bec5', k: '#8d6e63' }, rows: [
    '...s..s.....', '....s..s....', '............', '.wwwwwwww...', '.wbbbbbbwww.', '.wwwwwwwwwww',
    '.wwwwwwww.ww', '.wwwwwwwwww.', '..wwwwwwww..', '.kkkkkkkkkk.', '............', '............'] },
  cart: { tint: '#e2f2e3', palette: { a: '#4caf50', k: '#37474f', y: '#f2c14e', o: '#e8863a' }, rows: [
    '............', 'kk..........', '.k..yy.oo...', '.kaaaaaaaaa.', '..aaaaaaaaa.', '..aaaaaaaaa.',
    '...aaaaaaa..', '...kkkkkkk..', '............', '...kk...kk..', '...kk...kk..', '............'] },
  tools: { tint: '#eee6dc', palette: { m: '#78909c', h: '#8a5a2b' }, rows: [
    '............', '.mmmmmmmmmm.', '.mmmmmmmmmm.', '..mmmmmmmm..', '.....hh.....', '.....hh.....',
    '.....hh.....', '.....hh.....', '.....hh.....', '.....hh.....', '.....hh.....', '............'] },
  book: { tint: '#e1e8f7', palette: { a: '#3b6fb6', y: '#f2c14e', p: '#fff8e1' }, rows: [
    '............', '..aaaaaaaa..', '..ayyyyyya..', '..aaaaaaaa..', '..aayyyyaa..', '..aaaaaaaa..',
    '..aaaaaaaa..', '..aaaaaaaa..', '..appppppp..', '..appppppp..', '..aaaaaaaa..', '............'] },
  flower: { tint: '#f6e3f1', palette: { p: '#e0457b', y: '#f2c14e', g: '#3f9b4a', o: '#c9733a' }, rows: [
    '....pppp....', '..pppyyppp..', '..pppyyppp..', '....pppp....', '.....gg.....', '..g..gg..g..',
    '...gggggg...', '.....gg.....', '.....gg.....', '...oooooo...', '....oooo....', '............'] },
} satisfies Record<string, Art>

type Key = keyof typeof ART

export const BY_SECTOR: Record<string, Key> = {
  'Fırın': 'bread', 'Simitçi': 'bread', 'Baklava': 'bread', 'Bisküvi': 'bread',
  'Kuaför': 'scissors',
  'Otomotiv': 'car', 'Oto yıkama': 'car',
  'Fabrika': 'factory', 'Mühendislik': 'factory', 'Tekstil atölyesi': 'factory', 'Enerji': 'factory',
  'Giyim': 'bag', 'Spor giyim': 'bag', 'Perakende': 'bag', 'E-ticaret': 'bag',
  'Teknoloji': 'laptop', 'Yazılım': 'laptop', 'Elektronik': 'laptop', 'Telekom': 'laptop', 'Beyaz eşya': 'laptop',
  'Kargo': 'truck', 'Lojistik': 'truck', 'Nakliyat': 'truck', 'Havayolu': 'truck',
  'Hastane': 'cross', 'Eczane': 'cross', 'İlaç': 'cross',
  'Kebap': 'plate', 'Köfteci': 'plate', 'Lokanta': 'plate', 'Fast food': 'plate', 'Tavuk': 'plate', 'Çiğ köfte': 'plate',
  'Holding': 'building', 'Banka': 'building', 'Otel': 'building', 'Pansiyon': 'building',
  'Kafe': 'cup', 'Kahve': 'cup', 'Kahve zinciri': 'cup', 'Kahveci': 'cup', 'Çay ocağı': 'cup', 'Dondurma': 'cup',
  'Market': 'cart', 'Market zinciri': 'cart', 'Bakkal': 'cart', 'Gıda': 'cart', 'İçecek': 'cart', 'Süt ürünleri': 'cart',
  'Nalbur': 'tools', 'Mobilya': 'tools',
  'Dershane': 'book', 'Kırtasiye': 'book', 'Yayıncılık': 'book',
  'Çiçekçi': 'flower',
}

/** A 32px pixel-art tile for a client sector; similar sectors share one drawing. */
export default function SectorIcon({ sector, size = 32 }: { sector: string; size?: number }) {
  const art: Art = ART[BY_SECTOR[sector] ?? 'building']
  const cells: React.ReactNode[] = []
  art.rows.forEach((row, y) => {
    for (let x = 0; x < 12; x++) {
      const fill = art.palette[row[x] as keyof typeof art.palette]
      if (fill) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />)
    }
  })
  return (
    <span className="sector-tile" aria-hidden="true" style={{ background: art.tint, width: size, height: size }}>
      <svg viewBox="0 0 12 12" width={size - 6} height={size - 6} shapeRendering="crispEdges">{cells}</svg>
    </span>
  )
}
