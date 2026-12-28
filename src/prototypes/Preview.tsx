import type { ReactNode } from 'react'
import { Shader, CustomShader } from 'shaders/react'
import { Threads } from './custom/Threads'
import { Blinds } from './custom/Blinds'
import { HalftoneDusk } from './custom/HalftoneDusk'
import { BreathingHorizon } from './custom/BreathingHorizon'
import { TideContours } from './custom/TideContours'
import { PenTrace } from './custom/PenTrace'
import { RainOnGlass } from './custom/RainOnGlass'
import { SoapFilm } from './custom/SoapFilm'
import { HeadlineLight } from './custom/HeadlineLight'

// Work-in-progress prototypes from the Shaders canvas, viewable at /?shader=<id>.
// Once one is chosen it moves to src/shaders/<name>/ like pigment-bloom.
type Proto = { title: [string, string]; hint: string; light: boolean; shader: ReactNode; headlineInShader?: boolean }

const prototypes: Record<string, Proto> = {
  threads: {
    title: ['Pull one thread,', 'the whole cloth answers.'],
    hint: 'Move your cursor · pluck a thread',
    light: false,
    shader: <CustomShader src={Threads} amp={0.18} damping={1} pluckRadius={0.08} />,
  },
  blinds: {
    title: ['Good things', 'take an afternoon.'],
    hint: 'Move your cursor · a hand in the light',
    light: true,
    shader: <CustomShader src={Blinds} />,
  },
  halftone: {
    title: ['Look closer,', 'it was never a picture.'],
    hint: 'Move your cursor · a lens over the print',
    light: false,
    shader: <CustomShader src={HalftoneDusk} horizon={2.8} lift={0.03} waveAmp={0.1} />,
  },
  horizon: {
    title: ['Breathe in,', 'the view changes.'],
    hint: 'Move your cursor · the horizon leans',
    light: false,
    shader: <CustomShader src={BreathingHorizon} />,
  },
  tide: {
    title: ['The ground is still,', 'the water is not.'],
    hint: 'Move your cursor · press the land. Stay · the tide comes in',
    light: false,
    shader: <CustomShader src={TideContours} />,
  },
  pen: {
    title: ['It keeps drawing', 'whether you watch or not.'],
    hint: 'Move your cursor · the pen follows, late',
    light: false,
    shader: <CustomShader src={PenTrace} />,
  },
  rain: {
    title: ['Wipe the glass,', 'see the street.'],
    hint: 'Move your cursor · clear the condensation',
    light: false,
    shader: <CustomShader src={RainOnGlass} />,
  },
  soap: {
    title: ['Thin as a film,', 'and it holds.'],
    hint: 'Drag · stir the film',
    light: true,
    shader: <CustomShader src={SoapFilm} />,
  },
  headline: {
    title: ['', ''],
    hint: 'Move your cursor · a draught over the letters',
    light: false,
    headlineInShader: true,
    shader: <CustomShader src={HeadlineLight} />,
  },
}

export default function Preview({ id }: { id: string }) {
  const proto = prototypes[id] ?? prototypes.threads
  const ink = proto.light ? 'text-[#2a2420]' : 'text-[#ece6d8]'
  const accent = proto.light ? 'text-[#b07a3a]' : 'text-[#e8c99a]'
  const muted = proto.light ? 'text-[#2a2420]/70' : 'text-[#ece6d8]/65'
  return (
    <section className={`relative h-dvh min-h-[640px] overflow-hidden font-[Inter,sans-serif] ${ink}`}>
      <Shader className="absolute inset-0">{proto.shader}</Shader>

      <header className="absolute inset-x-0 top-0 flex items-center justify-between px-6 py-6 text-[15px] md:px-16 md:py-9">
        <div className="font-['Instrument_Serif',serif] text-[28px] tracking-tight">Kafiling</div>
        <nav className="flex items-center gap-4">
          {Object.keys(prototypes).map((key) => (
            <a key={key} href={`?shader=${key}`}
              className={`rounded-full border px-3.5 py-1.5 ${key === id ? 'border-current' : 'border-transparent opacity-60 hover:opacity-100'}`}>
              {key}
            </a>
          ))}
        </nav>
      </header>

      <div className={`absolute left-6 max-w-[820px] md:left-16 ${proto.headlineInShader ? 'top-[58%]' : 'top-[34%]'}`}>
        {!proto.headlineInShader && <h1 className="mb-7 font-['Instrument_Serif',serif] text-[clamp(52px,6.5vw,96px)] leading-[1.02] tracking-[-0.02em]">
          {proto.title[0]}
          <br />
          <em className={accent}>{proto.title[1]}</em>
        </h1>}
        <p className={`max-w-[520px] text-[clamp(16px,1.3vw,20px)] leading-snug ${muted}`}>
          A studio for brands that would rather be remembered slowly than noticed fast.
        </p>
      </div>

      <p className={`absolute bottom-8 left-6 text-[12px] uppercase tracking-[0.1em] md:left-16 ${muted}`}>{proto.hint}</p>
    </section>
  )
}
