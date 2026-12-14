import { useEffect, useState } from 'react'
import { api } from '../../shared/api/client.ts'

export type ApiStatus = 'checking' | 'online' | 'offline'

export function useApiStatus(): ApiStatus {
  const [status, setStatus] = useState<ApiStatus>('checking')

  useEffect(() => {
    let active = true
    void api
      .GET('/api/v1/health')
      .then(({ data }) => (data?.status === 'ok' ? 'online' : 'offline'))
      .catch((): ApiStatus => 'offline')
      .then((next) => {
        if (active) setStatus(next)
      })
    return () => {
      active = false
    }
  }, [])

  return status
}
