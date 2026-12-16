/** The planner on a day. Without a date it's about today, also when the link is opened later. */
export const plannerAddress = (date: string, today: string) => ({
  pathname: '/planner',
  search: date === today ? '' : `?date=${date}`,
})
