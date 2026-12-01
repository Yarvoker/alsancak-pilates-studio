import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../booking/supabaseClient.js'
import { useMemberDashboard } from '../booking/useMemberDashboard.js'
import { formatStudioDate, istanbulDateTime } from '../booking/slotRules.js'
import { checkInFromWall } from './checkInApi.js'
import { rememberCheckInReturn } from './returnTo.js'
import './CheckInPage.css'

const NONE_MESSAGE = 'Bu saat aralığında senin bir dersin yok.'

function lessonTime(startsAt) {
  return istanbulDateTime(startsAt).time
}

function lessonDate(startsAt) {
  return formatStudioDate(istanbulDateTime(startsAt).date)
}

export default function CheckInPage() {
  const navigate = useNavigate()
  const [sessionUser, setSessionUser] = useState(undefined)
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const user = sessionUser || null
  const { data, status, reload } = useMemberDashboard(user)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (active) setSessionUser(sessionData.session?.user ?? null)
    }).catch(() => {
      if (active) setSessionUser(null)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      setSessionUser(session?.user ?? null)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (sessionUser === undefined) return undefined
    if (!sessionUser) {
      rememberCheckInReturn()
      navigate('/hesabim?next=/yoklama', { replace: true })
      return undefined
    }
    if (status === 'idle' || status === 'loading') return undefined
    if (status === 'error') return undefined
    if (data?.profile_complete !== true) {
      rememberCheckInReturn()
      navigate('/hesabim?next=/yoklama', { replace: true })
      return undefined
    }

    let active = true
    checkInFromWall()
      .then((payload) => {
        if (active) setResult(payload)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
    }
  }, [sessionUser, status, data, navigate, attempt])

  const time = result?.starts_at ? lessonTime(result.starts_at) : ''
  const dateLabel = result?.starts_at ? lessonDate(result.starts_at) : ''
  const phase = failed || status === 'error'
    ? 'error'
    : result?.result === 'arrived' && result.starts_at
      ? 'done'
      : result?.result === 'none'
        ? 'none'
        : result?.result === 'profile'
          ? 'profile'
          : 'wait'

  return (
    <section className="checkin-page" aria-live="polite">
      <img className="checkin-logo" src="/images/logo-yatay-krem.png" alt="Alsancak Pilates Studio" />

      {phase === 'wait' && (
        <div className="checkin-card">
          <p className="eyebrow">YOKLAMA</p>
          <h1>Yoklama bakılıyor</h1>
        </div>
      )}

      {phase === 'done' && (
        <div className="checkin-card">
          <p className="eyebrow">YOKLAMA</p>
          <p className="checkin-time">{time}</p>
          {dateLabel && <p className="checkin-date">{dateLabel}</p>}
          <h1>Geldiğiniz işaretlendi.</h1>
        </div>
      )}

      {phase === 'none' && (
        <div className="checkin-card">
          <p className="eyebrow">YOKLAMA</p>
          <h1>{result?.message || NONE_MESSAGE}</h1>
        </div>
      )}

      {phase === 'profile' && (
        <div className="checkin-card">
          <p className="eyebrow">YOKLAMA</p>
          <h1>Önce ad, telefon ve KVKK bilgini tamamla.</h1>
          <a className="cta cta-primary" href="/hesabim?next=/yoklama">Bilgileri tamamla</a>
        </div>
      )}

      {phase === 'error' && (
        <div className="checkin-card">
          <p className="eyebrow">YOKLAMA</p>
          <h1>Yoklama alınamadı. Tekrar dene.</h1>
          <button
            type="button"
            className="cta cta-primary"
            onClick={() => {
              setFailed(false)
              setResult(null)
              reload()
              setAttempt((value) => value + 1)
            }}
          >
            Tekrar dene
          </button>
        </div>
      )}
    </section>
  )
}
