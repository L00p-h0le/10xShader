import { CustomShader, Shader } from 'shaders/react'
import { InkPool } from './custom/InkPool'

// Hero background: ink pooling on washi paper. The shader fills its parent; the page copy sits on top.
export default function InkDriftHero() {
  return (
    <Shader className="absolute inset-0">
      <CustomShader src={InkPool} ripple={0.05} />
    </Shader>
  )
}
