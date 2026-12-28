import { CustomShader, Shader } from 'shaders/react'
import { PigmentBloom } from './PigmentBloom'

// Pigment blooming into still water. 'clear' wants dark text, 'dark' wants light text.
// Shaders editor: "Pigment — clear water" (4762990), "Pigment — dark water" (4762989).
const variants = {
  clear: { density: 3, dropAmount: 5, dropEvery: 7, dropSize: 0.07, sink: 0.05, swirl: 0.06 },
  dark: {
    mode: 'emit', water: '#06070c', pigment: '#5d8cff', pigmentDeep: '#101a4a', accent: '#e05ab0', accentChance: 0.3,
    density: 3.5, dropAmount: 5, dropEvery: 7, dropSize: 0.07, sink: 0.05, swirl: 0.06, seed: 4,
  },
} as const

export default function PigmentBloomHero({ variant = 'clear' }: { variant?: keyof typeof variants }) {
  return (
    <Shader className="absolute inset-0">
      <CustomShader src={PigmentBloom} {...variants[variant]} />
    </Shader>
  )
}
