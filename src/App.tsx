const areas = [
  {
    id: 'musteri',
    title: 'Müşteri',
    description: 'Müşteri dosyası, sözleşme ve teslim hedefi.',
  },
  {
    id: 'bordro',
    title: 'Bordro',
    description: 'Evrak kontrolü, hesap fişi ve teslim onayı.',
  },
  {
    id: 'finans',
    title: 'Finans',
    description: 'Tahsilat, gider ve dönem sonu raporu.',
  },
] as const

export default function App() {
  return (
    <>
      <div className="rotate-notice" role="status">
        <div className="phone-glyph" aria-hidden="true" />
        <h1>Telefonunu yatay çevir</h1>
        <p>Payroll Tycoon yatay ekranda oynanır.</p>
      </div>

      <div className="game-frame">
        <header className="topbar">
          <h1 className="brand">Payroll Tycoon</h1>
          <span className="period-pill">Dönem: İlk Bordro Dönemi</span>
        </header>

        <main className="stage">
          <h2 className="period-heading">İlk Bordro Dönemi</h2>
          <p className="lead">Tek kurucu, tek müşteri. İlk bordro bu dönemde hazırlanır.</p>

          <div className="areas">
            {areas.map((area) => (
              <section className="area" key={area.id} aria-labelledby={`area-${area.id}`}>
                <h3 id={`area-${area.id}`}>{area.title}</h3>
                <p>{area.description}</p>
              </section>
            ))}
          </div>
        </main>

        <footer className="frame-note">
          Ofis sahnesi, oynanış ve görsel varlıklar sonraki görevlerde eklenir.
        </footer>
      </div>
    </>
  )
}
