import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../services/apiClient.js'
import {
  SELLER_STATUS_UNKNOWN,
  SELLER_STATUS_UNVERIFIED_MESSAGE,
  fetchSellerProfile,
  isKnownSellerStatus,
} from './sellerApi.js'

const FOCUS_RECHECK_COOLDOWN_MS = 2500

export function useSellerProfile() {
  const [profile, setProfileState] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const controllerRef = useRef(null)
  const seqRef = useRef(0)
  const inFlightRef = useRef(false)
  const lastCheckedAtRef = useRef(0)

  const setProfile = useCallback((nextOrUpdater) => {
    setProfileState((prev) => {
      const next =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater
      if (isKnownSellerStatus(next?.verificationStatus)) {
        setError(null)
      }
      return next
    })
  }, [])

  const runProfileCheck = useCallback(({ background = false, force = false } = {}) => {
    if (!force && inFlightRef.current) {
      return
    }
    if (background && Date.now() - lastCheckedAtRef.current < FOCUS_RECHECK_COOLDOWN_MS) {
      return
    }

    if (force && controllerRef.current) {
      controllerRef.current.abort()
    }

    const controller = new AbortController()
    controllerRef.current = controller
    const seq = ++seqRef.current
    inFlightRef.current = true

    fetchSellerProfile({ signal: controller.signal })
      .then((nextProfile) => {
        if (controller.signal.aborted || seq !== seqRef.current) {
          return
        }
        inFlightRef.current = false
        lastCheckedAtRef.current = Date.now()

        if (!isKnownSellerStatus(nextProfile?.verificationStatus)) {
          // Strict fail-closed: missing/null/unrecognized status invalidates any prior approval
          setProfileState(
            nextProfile
              ? { ...nextProfile, verificationStatus: SELLER_STATUS_UNKNOWN }
              : null,
          )
          setError({
            status: 0,
            message: SELLER_STATUS_UNVERIFIED_MESSAGE,
            isVerificationError: true,
          })
        } else {
          setProfileState(nextProfile)
          setError(null)
        }
        setIsLoading(false)
        setIsRefreshing(false)
      })
      .catch((err) => {
        if (
          (err instanceof ApiError && err.isAborted) ||
          controller.signal.aborted ||
          seq !== seqRef.current
        ) {
          if (seq === seqRef.current) {
            inFlightRef.current = false
          }
          return
        }

        inFlightRef.current = false
        // Strict fail-closed: never silently retain stale approval after refresh failure
        setProfileState((prev) =>
          prev ? { ...prev, verificationStatus: SELLER_STATUS_UNKNOWN } : null,
        )
        setError({
          status: err instanceof ApiError ? err.status : 0,
          message: SELLER_STATUS_UNVERIFIED_MESSAGE,
          detail: err instanceof ApiError ? err.message : null,
          isVerificationError: true,
        })
        setIsLoading(false)
        setIsRefreshing(false)
      })
  }, [])

  const reload = useCallback(() => {
    setIsRefreshing(true)
    setError(null)
    runProfileCheck({ background: false, force: true })
  }, [runProfileCheck])

  useEffect(() => {
    runProfileCheck({ background: false, force: true })

    function handleFocus() {
      runProfileCheck({ background: true, force: false })
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        runProfileCheck({ background: true, force: false })
      }
    }

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      controllerRef.current?.abort()
      inFlightRef.current = false
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [runProfileCheck])

  return {
    profile,
    setProfile,
    verificationStatus: profile?.verificationStatus ?? null,
    isLoading,
    isRefreshing,
    error,
    reload,
    refreshProfile: reload,
  }
}

export default useSellerProfile
