import React, { useEffect, useRef, useState } from 'react'
import { Field, PanelSection, PanelSectionRow, showModal, ToggleField } from '@decky/ui'
import { ButtonItem, Dropdown } from '../menufocus'
import { call, openFilePicker, toaster } from '@decky/api'
import { EqState } from '../interfaces'
import HeadphoneSearchModal from './HeadphoneSearchModal'
import EqCurve from './EqCurve'

const ADD_OPTION = '__add_headphones__'
const IMPORT_OPTION = '__import_file__'

/** Headphone EQ section of the main page: on/off switch and the saved headphones. */
const HeadphoneEq: React.FC = () => {
  const [state, setState] = useState<EqState | null>(null)
  // Nothing is disabled or drawn anew because of its own press: a control that is disabled or replaced
  // loses the focus, and Steam then gives the press to another control. A press while it works does nothing.
  const busy = useRef(false)
  // After the 'Add headphones…' / 'Import file…' entries the dropdown shows the active headphones
  // again: for a moment it is given the chosen entry, then the active headphones, and Steam's
  // dropdown follows that change (it is not drawn anew, which would take the focus away).
  const [shownOption, setShownOption] = useState<string | null>(null)
  const showActiveAgain = (chosen: string) => {
    setShownOption(chosen)
    setTimeout(() => setShownOption(null), 0)
  }

  useEffect(() => {
    // Polled: the EQ pauses by itself when no headphones are connected, or when another output is chosen in Steam.
    const load = () => call<[], EqState>('get_eq_state').then(setState).catch((error) => {
      console.error('[decky-headphone-surround:HeadphoneEq] Error loading EQ state:', error)
    })
    load()
    const timer = setInterval(load, 3000)
    return () => clearInterval(timer)
  }, [])

  const openSearch = () => {
    showModal(<HeadphoneSearchModal onAdded={setState} />)
  }

  // Offline alternative to the search: import an AutoEq "<headphones> ParametricEQ.txt" file.
  const importFile = async () => {
    if (busy.current) return
    busy.current = true
    try {
      const startPath = await call<[], string>('get_eq_import_start_path')
      // 0 = FileSelectionType.FILE
      const picked = await openFilePicker(0, startPath, true, true)
      if (!picked?.realpath) return
      const result = await call<[string], { ok: boolean; state?: EqState; error?: string; warning?: string }>(
        'import_headphone_profile',
        picked.realpath,
      )
      if (result.ok && result.state) {
        setState(result.state)
        if (result.warning) toaster.toast({ title: 'Headphone EQ', body: result.warning })
      } else {
        toaster.toast({ title: 'Import failed', body: result.error ?? 'Not an AutoEq ParametricEQ file' })
      }
    } catch (error) {
      // The picker throws when it is closed without choosing a file.
      console.log('[decky-headphone-surround:HeadphoneEq] Import cancelled or failed:', error)
    } finally {
      busy.current = false
    }
  }

  const run = async (fn: () => Promise<EqState>) => {
    if (busy.current) return
    busy.current = true
    try {
      setState(await fn())
    } catch (error) {
      console.error('[decky-headphone-surround:HeadphoneEq] Error:', error)
    } finally {
      busy.current = false
    }
  }

  if (!state) return null
  const hasProfiles = state.profiles.length > 0

  return (
    <PanelSection title="Headphone EQ">
      {hasProfiles ? (
        <>
          <PanelSectionRow>
            <ToggleField
              label="AutoEq"
              checked={state.enabled}
              disabled={state.available === false}
              onChange={(enabled) => {
                if (busy.current) {
                  // not taken while the EQ changes: the switch goes back (a change of its state, which Steam's switch follows)
                  setState((s) => (s ? { ...s, enabled } : s))
                  setTimeout(() => setState((s) => (s ? { ...s, enabled: !enabled } : s)), 0)
                  return
                }
                run(() => call<[boolean], EqState>('set_eq_enabled', enabled))
              }}
            />
          </PanelSectionRow>
          <PanelSectionRow>
            <Field label="Headphones" childrenLayout="below" childrenContainerWidth="max" bottomSeparator="none">
              <Dropdown
                rgOptions={[
                  ...state.profiles.map((profile) => ({ label: profile.label, data: profile.id })),
                  { label: 'Add headphones…', data: ADD_OPTION },
                  { label: 'Import file…', data: IMPORT_OPTION },
                ]}
                selectedOption={shownOption ?? state.active}
                onChange={(option) => {
                  if (option.data === ADD_OPTION) {
                    showActiveAgain(option.data)
                    openSearch()
                    return
                  }
                  if (option.data === IMPORT_OPTION) {
                    showActiveAgain(option.data)
                    importFile()
                    return
                  }
                  run(() => call<[string], EqState>('set_eq_profile', option.data))
                }}
              />
            </Field>
          </PanelSectionRow>
          {state.curve && (
            <PanelSectionRow>
              <EqCurve curve={state.curve} enabled={state.enabled} />
            </PanelSectionRow>
          )}
        </>
      ) : (
        <>
          <PanelSectionRow>
            <ButtonItem layout="below" onClick={openSearch}>
              Add headphones
            </ButtonItem>
          </PanelSectionRow>
          <PanelSectionRow>
            <ButtonItem layout="below" onClick={importFile}>
              Import file
            </ButtonItem>
          </PanelSectionRow>
        </>
      )}
    </PanelSection>
  )
}

export default HeadphoneEq
