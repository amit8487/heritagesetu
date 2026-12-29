import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../../services/apiClient.js'
import { fetchSellerProfile } from './sellerApi.js'

export function useSellerProfile() {
  const [profile, setProfile] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  const reload = useCallback(() => {
    setIsLoading(true)
    setError(null)
    setRefreshCount((prev) => prev + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetchSellerProfile({ signal: controller.signal })
      .then((nextProfile) => {
        if (!controller.signal.aborted) {
          setProfile(nextProfile)
          setError(null)
          setIsLoading(false)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.isAborted) {
          return
        }
        if (!controller.signal.aborted) {
          setError({
            message:
              err instanceof ApiError
                ? err.message
                : 'Unable to load your seller profile right now.',
            status: err instanceof ApiError ? err.status : 0,
          })
          setIsLoading(false)
        }
      })

    return () => {
      controller.abort()
    }
  }, [refreshCount])

  return {
    profile,
    setProfile,
    verificationStatus: profile?.verificationStatus ?? null,
    isLoading,
    error,
    reload,
    refreshProfile: reload,
  }
}

export default useSellerProfile
