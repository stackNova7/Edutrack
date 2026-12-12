import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError, isSignedOut } from './api'

export const SESSION_KEY = ['session'] as const

/** Forgets the signed-in person and everything loaded for them. The app then shows sign-in. */
export function endLocalSession() {
  queryClient.setQueryData(SESSION_KEY, null)
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] })
}

const onError = (error: unknown) => {
  if (isSignedOut(error)) endLocalSession()
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Trying again helps with a dropped connection, not with a request the API refused.
      retry: (failures, error) =>
        failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
})
