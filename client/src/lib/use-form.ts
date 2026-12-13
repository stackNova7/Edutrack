import { type FormEvent, useEffect, useRef, useState } from 'react'
import { ApiError, errorMessage } from './api'

type Rules<V> = { [K in keyof V]?: (value: V[K], values: V) => string | undefined }
type Errors<V> = { [K in keyof V]?: string }
type Save<V> = (values: V) => Promise<unknown>

const firstKey = <V>(values: V, errors: Errors<V>) =>
  (Object.keys(values as object) as (keyof V & string)[]).find((name) => errors[name])

let isPressing = false
window.addEventListener('pointerdown', () => (isPressing = true), true)
for (const end of ['pointerup', 'pointercancel']) {
  window.addEventListener(end, () => (isPressing = false), true)
}

/**
 * Runs `show` once the current click is over. Pressing a button takes the focus from a field;
 * if an error appeared right then, the button would move and the click would miss it.
 */
function afterClick(show: () => void) {
  if (isPressing) window.addEventListener('pointerup', () => setTimeout(show), { once: true })
  else setTimeout(show)
}

/**
 * Form state with validation that waits its turn: a field is first checked when the person
 * leaves it, its error goes away as soon as they edit it, and submitting checks everything and
 * moves to the first field to fix. Messages from the API appear on the same fields.
 *
 * Fields are focused in the order `initial` lists them, so keep that the order on screen.
 */
export function useForm<V extends Record<string, unknown>>(initial: V, rules: Rules<V>) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Errors<V>>({})
  const [failure, setFailure] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [started, setStarted] = useState(initial)
  const latest = useRef(values)
  useEffect(() => {
    latest.current = values
  }, [values])

  const check = <K extends keyof V>(name: K, current: V) => rules[name]?.(current[name], current)

  const showErrors = (form: HTMLFormElement, found: Errors<V>) => {
    setErrors(found)
    const first = firstKey(values, found)
    const control = first && form.elements.namedItem(first)
    if (control instanceof HTMLElement) control.focus()
  }

  /** Checks everything, then saves. For a button that does more than submitting the form. */
  const send = async (save: Save<V>, form: HTMLFormElement) => {
    if (isSubmitting) return

    const found: Errors<V> = {}
    for (const name of Object.keys(values) as (keyof V)[]) found[name] = check(name, values)
    if (firstKey(values, found)) {
      showErrors(form, found)
      return
    }

    setFailure(undefined)
    setIsSubmitting(true)
    try {
      await save(values)
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {}
      const rejected: Errors<V> = {}
      for (const name of Object.keys(values) as (keyof V & string)[]) {
        rejected[name] = fields[name]?.[0]
      }
      if (firstKey(values, rejected)) showErrors(form, rejected)
      else setFailure(errorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return {
    values,
    errors,
    /** A problem with the request as a whole rather than one field. */
    failure,
    isSubmitting,
    isDirty: JSON.stringify(values) !== JSON.stringify(started),

    set<K extends keyof V>(name: K, value: V[K]) {
      setValues((current) => ({ ...current, [name]: value }))
      setErrors((current) => ({ ...current, [name]: undefined }))
      setFailure(undefined)
    },

    /** Starts over from these values, as after saving a form that stays on screen. */
    reset(next: V) {
      setValues(next)
      setStarted(next)
      setErrors({})
      setFailure(undefined)
    },

    /** Checks a field when the person leaves it. An untouched field is left alone. */
    blur(name: keyof V) {
      if (values[name] === started[name]) return
      afterClick(() => {
        // The click may have changed the field, as a Cancel button does.
        const error = check(name, latest.current)
        if (error) setErrors((current) => ({ ...current, [name]: error }))
      })
    },

    /** Checks some fields right away, before the form is sent. True when they are all fine. */
    check(...names: (keyof V & string)[]) {
      const found: Errors<V> = {}
      for (const name of names) found[name] = check(name, values)
      setErrors((current) => ({ ...current, ...found }))
      return names.every((name) => !found[name])
    },

    /** Shows a problem on a field that its own rule can't know about. */
    fail(name: keyof V, message: string) {
      setErrors((current) => ({ ...current, [name]: message }))
    },

    send,
    submit: (save: Save<V>) => (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      return send(save, event.currentTarget)
    },
  }
}
