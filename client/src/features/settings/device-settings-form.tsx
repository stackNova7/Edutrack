import { PALETTE_KEYS } from '@/app/use-shortcuts'
import { Choice } from '@/components/ui/choice'
import { type Theme, THEME_LABELS, useShortcutSetting, useTheme } from '@/lib/device-settings'

/** The choices this browser keeps for itself. Each one applies as soon as it's made. */
export function DeviceSettingsForm() {
  const [theme, setTheme] = useTheme()
  const [shortcuts, setShortcuts] = useShortcutSetting()
  return (
    <div className="grid gap-5">
      <fieldset>
        <legend className="text-sm font-semibold">Colours</legend>
        <div className="mt-1 flex flex-wrap gap-x-6">
          {(Object.keys(THEME_LABELS) as Theme[]).map((value) => (
            <Choice
              key={value}
              type="radio"
              name="theme"
              checked={theme === value}
              onChange={() => setTheme(value)}
            >
              {THEME_LABELS[value]}
            </Choice>
          ))}
        </div>
      </fieldset>
      {/* Phones have no N key to press. */}
      <fieldset className="max-md:hidden">
        <legend className="text-sm font-semibold">Keyboard</legend>
        <div className="mt-1">
          <Choice
            type="checkbox"
            checked={shortcuts === 'on'}
            onChange={({ target }) => setShortcuts(target.checked ? 'on' : 'off')}
          >
            N adds something new, / searches the list
          </Choice>
          <p className="text-sm text-muted-foreground">
            {PALETTE_KEYS.label} searches all of EduTrack, even with this turned off.
          </p>
        </div>
      </fieldset>
    </div>
  )
}
