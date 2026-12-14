import { useEffect, useState } from 'react'
import { timeIn, todayIn } from './dates'

/** The date and time in a time zone, kept up to date while a page stays open. */
export function useClock(timeZone: string) {
  const [moment, setMoment] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(
      () =>
        // The same minute keeps the same moment, so nothing is drawn again for it.
        setMoment((last) =>
          timeIn(timeZone, last) === timeIn(timeZone) &&
          todayIn(timeZone, last) === todayIn(timeZone)
            ? last
            : new Date(),
        ),
      5_000,
    )
    return () => clearInterval(timer)
  }, [timeZone])
  return { today: todayIn(timeZone, moment), time: timeIn(timeZone, moment) }
}
