import { CustomShader, Shader, Smoke, SolidColor } from 'shaders/react'
import { ClickRipple } from './custom/ClickRipple'

// Dark variation: pale ink rising through night water. Pair it with light text.
export default function SumiInWaterHero() {
  return (
    <Shader className="absolute inset-0">
      <SolidColor color="#0b0f1e" />
      <Smoke
        colorA="#c5d1f0"
        colorB="#2c3d7c"
        colorDecay={0.6}
        colorSpace="oklab"
        detail={40}
        direction={15}
        dissipation={0.15}
        emitFrom={{ x: 0.8, y: 1 }}
        emitRadius={0.06}
        gravity={-0.1}
        intensity={0.6}
        mouseInfluence={0.6}
        mouseRadius={0.15}
        speed={5}
        spread={100}
      />
      <CustomShader src={ClickRipple} spread={0.3} strength={0.03} />
    </Shader>
  )
}
