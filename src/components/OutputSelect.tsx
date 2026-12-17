import React, { useEffect, useState } from 'react'
import { Field, PanelSectionRow } from '@decky/ui'
import { Dropdown } from '../menufocus'
import { call } from '@decky/api'

interface Outputs {
  selected: string | null
  outputs: { name: string; label: string }[]
}

/** Output for surround/EQ: every connected port (speakers, headphones, HDMI ...). Surround and EQ are
 * remembered per port; connected headphones are chosen automatically. */
const OutputSelect: React.FC = () => {
  const [outputs, setOutputs] = useState<Outputs | null>(null)

  useEffect(() => {
    const load = () => call<[], Outputs>('get_outputs').then(setOutputs).catch(() => undefined)
    load()
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [])

  if (!outputs) return null
  return (
    <PanelSectionRow>
      <Field label="Output" childrenLayout="below" childrenContainerWidth="max" bottomSeparator="none">
        <Dropdown
          rgOptions={outputs.outputs.map((o) => ({ label: o.label, data: o.name }))}
          selectedOption={outputs.selected}
          strDefaultLabel="No output"
          disabled={outputs.outputs.length === 0}
          onChange={async (option) => setOutputs(await call<[string], Outputs>('set_output', option.data))}
        />
      </Field>
    </PanelSectionRow>
  )
}

export default OutputSelect
