import InkDriftHero from './InkDriftHero'
import Preview from './prototypes/Preview'

const ink = 'text-[#141a2e]'

export default function App() {
  const proto = new URLSearchParams(location.search).get('shader')
  if (proto) return <Preview id={proto} />
  return (
    <section className={`relative h-dvh min-h-[640px] overflow-hidden font-[Geist,sans-serif] ${ink}`}>
      <InkDriftHero />

      <header className="absolute inset-x-0 top-0 flex items-center justify-between px-6 py-6 text-[17px] md:px-16 md:py-9">
        <div className="font-['Instrument_Serif',serif] text-[28px] tracking-tight">Kafiling</div>
        <nav className="flex items-center gap-8 text-[#f1e8d2]">
          <a href="#" className="hidden md:inline">Work</a>
          <a href="#" className="hidden md:inline">Studio</a>
          <a href="#" className="hidden md:inline">Journal</a>
          <a href="#" className="rounded-full border border-current px-5 py-2.5">Start a project</a>
        </nav>
      </header>

      <div className="absolute left-6 top-[28%] max-w-[820px] md:left-16">
        <p className="mb-6 text-[15px] uppercase tracking-[0.14em] text-[#5a6178]">Design studio · Est. 2021</p>
        <h1 className="mb-8 font-['Instrument_Serif',serif] text-[clamp(56px,7.5vw,112px)] leading-[0.98] tracking-[-0.025em]">
          Ideas that settle
          <br />
          like <em className="text-[#1d3a8a]">ink in water.</em>
        </h1>
        <p className="mb-10 max-w-[620px] text-[clamp(17px,1.6vw,24px)] leading-snug text-[#3a4057]">
          We build brands and products with the patience of a printmaker and the speed of a modern studio.
        </p>
        <div className="flex items-center gap-7 text-[18px]">
          <a href="#" className="rounded-full bg-[#141a2e] px-8 py-4 text-[#f4ecd8]">See the work</a>
          <a href="#">Our process →</a>
        </div>
      </div>

      <p className="absolute bottom-8 left-6 text-[13px] uppercase tracking-[0.1em] text-[#5a6178] md:left-16">
        Move your cursor · Click anywhere
      </p>
    </section>
  )
}
