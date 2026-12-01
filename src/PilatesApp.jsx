import { lazy, Suspense, useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import PrivacyPage from './PrivacyPage.jsx'
import LegalPage from './LegalPage.jsx'
import Seo from './Seo.jsx'
import { HERO_TEXT, HOME_DESCRIPTION, HOME_H1, HOME_TITLE } from './siteSeo.js'
import PackageTerms from './booking/PackageTerms.jsx'
import BookingPanel from './booking/BookingPanel.jsx'
import EmailOtpCard from './booking/EmailOtpCard.jsx'
import PaymentPanel from './booking/PaymentPanel.jsx'
import StudioGallery from './StudioGallery.jsx'
import { useMemberDashboard } from './booking/useMemberDashboard.js'
import './PilatesApp.css'
import './brand-mark.css'
import './admin/hours-panel.css'
import StudioPage, { FaqBlock } from './StudioPage.jsx'
import { HOURS_TEXT, TRAINERS } from './studioCopy.js'
import CheckInPage from './checkin/CheckInPage.jsx'

const AdminGate = lazy(() => import('./admin/AdminGate.jsx'))
const AccountPage = lazy(() => import('./account/AccountPage.jsx'))

const instagramUrl = 'https://www.instagram.com/alsancak_pilates/'
const whatsappUrl = 'https://wa.me/905302071908?text=Merhaba,%20deneme%20seans%C4%B1%20hakk%C4%B1nda%20bilgi%20almak%20istiyorum'
const mapsDirectionsUrl = 'https://www.google.com/maps/dir/?api=1&destination=38.4348526,27.1427269'
const mapsEmbedUrl = 'https://www.google.com/maps?q=38.4348526,27.1427269&z=16&output=embed'

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.41a10 10 0 0 0 4.65 1.18h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2zm5.76 13.89c-.24.68-1.4 1.3-1.94 1.38-.5.08-1.12.11-1.81-.11-.41-.14-.95-.31-1.64-.61-2.88-1.25-4.76-4.15-4.9-4.34-.14-.2-1.16-1.54-1.16-2.94s.73-2.08 1-2.37c.24-.28.64-.41 1.02-.41.13 0 .24 0 .35.01.31.01.47.03.67.52.24.58.82 2 .89 2.15.07.14.12.31.02.5-.09.2-.14.31-.28.48-.14.17-.29.37-.41.5-.14.14-.28.28-.12.55.16.27.71 1.17 1.52 1.89 1.05.93 1.93 1.22 2.2 1.36.28.14.44.12.6-.07.16-.19.7-.81.88-1.09.19-.28.37-.23.62-.14.25.09 1.6.75 1.87.89.28.14.46.2.53.32.07.12.07.68-.17 1.36z" />
    </svg>
  )
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm8 2H8a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3zm-4 3.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2zm0 1.6A2.2 2.2 0 1 0 14.2 12 2.2 2.2 0 0 0 12 9.8zM17.35 6.7a1.05 1.05 0 1 1-1.05 1.05 1.05 1.05 0 0 1 1.05-1.05z" />
    </svg>
  )
}

function MapsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2.2A6.8 6.8 0 0 0 5.2 9c0 5.05 5.46 11.22 6.28 12.14a.72.72 0 0 0 1.04 0C13.34 20.22 18.8 14.05 18.8 9A6.8 6.8 0 0 0 12 2.2zm0 9.3A2.5 2.5 0 1 1 14.5 9 2.5 2.5 0 0 1 12 11.5z" />
    </svg>
  )
}

const navItems = [
  ['Dersler', 'dersler'],
  ['Eğitmenler', 'egitmen'],
  ['Galeri', 'galeri'],
  ['Fiyatlar', 'fiyatlar'],
]

function accountInitials(profile, user) {
  const first = String(profile?.first_name || '').trim()
  const last = String(profile?.last_name || '').trim()
  const letters = `${first.charAt(0)}${last.charAt(0)}`.toLocaleUpperCase('tr-TR')
  if (letters.trim()) return letters
  const email = profile?.email || user?.email || ''
  return (email.charAt(0) || '•').toLocaleUpperCase('tr-TR')
}

const disciplineButtons = [
  'Reformer Pilates',
  'Fonksiyonel Pilates',
]

const disciplines = [
  {
    id: 'mat-reformer',
    title: 'Reformer Pilates',
    description: 'Kuvvet, denge ve nefes kontrolünü bir araya getiren kontrollü Pilates seansları.',
    badge: 'Max 14',
    image: '/images/group-reformer.jpg',
    imageAlt: 'Alsancak Pilates Studio’da grup Reformer dersi',
    href: '/reformer-pilates',
  },
  {
    id: 'fonksiyonel-pilates',
    title: 'Fonksiyonel Pilates',
    description: 'Günlük hareketleri güçlendiren, enerji yükselten ve dayanıklılığı artıran akış.',
    badge: 'Max 14',
    href: '/fonksiyonel-pilates',
  },
]

const tlFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })

function formatTl(amount) {
  return `${tlFormat.format(amount)} TL`
}

function perLessonLine(item) {
  const each = Math.round(item.amount / item.lessons)
  const prefix = item.approximate ? 'Ders başı yaklaşık' : 'Ders başı'
  return `${prefix} ${formatTl(each)}`
}

const pricing = [
  {
    id: 'trial',
    label: 'DENEME DERSİ',
    title: 'Deneme dersi için kayıt olun',
    description: 'Tanışma, duruş ve hareket analiziyle size uygun programı birlikte belirleyelim.',
    action: 'Deneme dersi ayır',
  },
  {
    id: 'pack-8',
    label: '8 DERSLİK PAKET',
    amount: 8000,
    lessons: 8,
    description: 'Haftada 2 derse uygun, düzenli ilerleme için ideal başlangıç paketi.',
  },
  {
    id: 'pack-12',
    label: '12 DERSLİK PAKET',
    amount: 11500,
    lessons: 12,
    approximate: true,
    badge: 'En avantajlı',
    featured: true,
    description: 'Daha sık çalışmak ve hızlı sonuç almak isteyenler için.',
  },
  {
    id: 'private',
    label: 'ÖZEL DERS',
    amount: 8000,
    description: 'Size özel planlanan birebir seanslarla kişisel hedeflerinize odaklanın.',
  },
]

const trainerBadges = ['Türkiye Cimnastik Federasyonu', 'Mat & Reformer', 'Fonksiyonel Antrenman']

const instructors = [
  'Önder Güzel',
  'Emel Gamze Güzel',
  'Devran Çiçek',
  'Ecrin Aydınlı',
  'Cemal Ayhan',
]

function ContactChannels() {
  return (
    <div className="footer-actions">
      <a className="footer-action footer-action--whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer">
        <WhatsAppIcon />
        <span>WhatsApp'tan yaz</span>
      </a>
      <a className="footer-action footer-action--instagram" href={instagramUrl} target="_blank" rel="noreferrer">
        <InstagramIcon />
        <span>Instagram</span>
      </a>
    </div>
  )
}

function AdminRoute() {
  const navigate = useNavigate()
  return <AdminGate onClose={() => navigate('/')} />
}

function PrivateSeo({ title, path, children }) {
  return (
    <>
      <Seo title={title} path={path} robots="noindex, nofollow" />
      <Suspense fallback={null}>{children}</Suspense>
    </>
  )
}

function HomeRoute({ checkoutOpen, authUser, dashboard, activeDiscipline, setActiveDiscipline }) {
  return (
    <><Seo title={HOME_TITLE} description={HOME_DESCRIPTION} path="/" />{checkoutOpen && <PaymentPanel />}
        {!checkoutOpen && (<>
        <section className="hero section" id="ana-sayfa">
          <div className="hero-copy">
            <p className="eyebrow">ALSANCAK · İZMİR</p>
            <h1>{HOME_H1}</h1>
            <p className="hero-text">
              {HERO_TEXT}
            </p>
            <div className="selector-row" aria-label="Ders seçenekleri">
              {disciplineButtons.map((label) => (
                <button
                  key={label}
                  type="button"
                  className={activeDiscipline.title === label ? 'selector active' : 'selector'}
                  onClick={() => setActiveDiscipline(disciplines.find((item) => item.title === label) ?? disciplines[0])}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="hero-actions">
              <a className="cta cta-primary" href="#iletisim">
                Rezervasyon Yap
              </a>
            </div>
          </div>
          <div className="hero-visual" aria-label="Reformer ve Cadillac ekipmanları">
            <div className="hero-video-frame">
              <video
                className="hero-video"
                src="/images/hero-pilates.mp4"
                poster="/images/hero-poster.jpg"
                width="360"
                height="640"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-hidden="true"
              />
            </div>
          </div>
        </section>
        <section className="classes section" id="dersler">
          <div className="section-heading">
            <p className="eyebrow">DERSLER</p>
            <h2>Pilatesin içinden.</h2>
          </div>
          <div className="card-grid three-up">
            {disciplines.map((item) => (
              <article key={item.id} className={item.image ? 'class-card' : 'class-card class-card--text-only'}>
                {item.image && (
                  <div className="card-image">
                    <img src={item.image} alt={item.imageAlt} width="1170" height="780" loading="lazy" />
                  </div>
                )}
                <div className="card-body">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  {item.href ? <a className="class-more" href={item.href}>{item.title} sayfası</a> : null}
                </div>
              </article>
            ))}
          </div>
          <p className="class-links">
            <a href="/reformer-pilates">Reformer Pilates</a>
            <a href="/fonksiyonel-pilates">Fonksiyonel Pilates</a>
            <a href="/ozel-ders">Özel ders</a>
          </p>
        </section>
        <section className="booking section" id="iletisim">
          <div className="section-heading">
            <p className="eyebrow">REZERVASYON</p>
            <h2>Dersini ayır.</h2>
          </div>
          <BookingPanel authUser={authUser} />
          <a className="contact-social" href={instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram’da aç">
            <InstagramIcon />
            <span>Instagram</span>
          </a>
        </section>
        <section className="trainer section" id="egitmen" aria-labelledby="egitmen-baslik">
          <div className="trainer-intro">
            <div className="trainer-intro-copy">
              <h2 className="eyebrow" id="egitmen-baslik">Eğitmenler</h2>
              <p className="trainer-text">
                Türkiye Cimnastik Federasyonu sertifikası ile Mat & Reformer ve fonksiyonel antrenman alanında uzmanlaşmış bir yaklaşım.
              </p>
              <div className="badge-row">
                {trainerBadges.map((badge) => (
                  <span key={badge} className="badge">{badge}</span>
                ))}
              </div>
            </div>
            <div className="trainer-number">
              <span>20</span>
              <small>yıllık tecrübe</small>
            </div>
          </div>
          <ul className="trainer-roster">
            {instructors.map((name) => (
              <li key={name} className="instructor-slot">
                <div className="instructor-frame" />
                <p className="instructor-name">
                  <a href={`/egitmenler#${TRAINERS.find((trainer) => trainer.name === name)?.slug || ''}`}>{name}</a>
                </p>
              </li>
            ))}
          </ul>
        </section>
        <StudioGallery />
        <section className="pricing section" id="fiyatlar">
          <div className="section-heading compact">
            <p className="eyebrow">FİYATLAR</p>
            <h2>Seçim ve yatırım</h2>
          </div>
          <div className="pricing-grid">
            {pricing.map((item) => (
              <article key={item.id} className={item.featured ? 'price-card featured' : 'price-card'}>
                <div className="price-kicker">
                  <p className="price-type">{item.label}</p>
                  {item.badge ? <span className="price-badge">{item.badge}</span> : null}
                </div>
                <div className="price-value">{item.amount ? formatTl(item.amount) : item.title}</div>
                {item.lessons ? <p className="price-unit">{perLessonLine(item)}</p> : null}
                <p className="price-text">{item.description}</p>
                {item.action ? (
                  authUser && dashboard?.profile_complete === true ? (
                    <button
                      type="button"
                      className="cta cta-primary price-action"
                      onClick={() => document.querySelector('section.booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      {item.action}
                    </button>
                  ) : (
                    <a className="cta cta-primary price-action" href="/hesabim?next=book">
                      {item.action}
                    </a>
                  )
                ) : null}
              </article>
            ))}
          </div>
          <p className="pricing-note">
            Paketler satın alındığı tarihten itibaren 45 gün geçerlidir. Kullanılmayan dersler süre sonunda yanar.
          </p>
          <PackageTerms />
        </section>
        <FaqBlock />
        </>)}
    </>
  )
}

function PilatesApp() {
  const location = useLocation()
  const onHome = location.pathname === '/'
  const checkInRoute = location.pathname === '/yoklama'
  const [activeDiscipline, setActiveDiscipline] = useState(disciplines[0])
  const [authUser, setAuthUser] = useState(null)
  const [hash, setHash] = useState(() => window.location.hash)
  const [menuOpen, setMenuOpen] = useState(false)
  const { data: dashboard } = useMemberDashboard(authUser)
  const checkoutOpen = onHome && hash === '#odeme'
  const initials = accountInitials(dashboard?.profile, authUser)
  const sectionHref = (id) => (onHome ? `#${id}` : `/#${id}`)
  const menuLinks = [
    ...navItems,
    ['Rezervasyon', 'iletisim'],
    ['İletişim', 'iletisim'],
  ]

  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.body.classList.add('menu-open')
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('menu-open')
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const accountChip = (className) => (
    <a className={className} href="/hesabim">
      {authUser ? (
        <>
          <span className="account-avatar" aria-hidden="true">{initials}</span>
          Hesabım
        </>
      ) : 'Giriş yap'}
    </a>
  )

  return (
    <div className="page-shell">
      <EmailOtpCard visible={false} scrollOnLink={false} onUser={setAuthUser} />
      {!checkInRoute && <header className="topbar">
        <a className="brand" href={onHome ? '#ana-sayfa' : '/#ana-sayfa'} aria-label="Alsancak Pilates Studio ana sayfa">
          <img className="brand-mark" src="/images/ikon-yuvarlak.png" alt="Alsancak Pilates Studio logo" />
          <span className="brand-text">
            <strong>Alsancak</strong>
            <small>Pilates Studio</small>
          </span>
        </a>
        <nav className="main-nav" aria-label="Ana menü">
          {navItems.map(([label, id]) => (
            <a key={id} href={sectionHref(id)}>
              {label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          {accountChip('account-chip account-chip--bar')}
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="sr-only">{menuOpen ? 'Menüyü kapat' : 'Menüyü aç'}</span>
            <span className="menu-toggle-icon" aria-hidden="true" />
          </button>
        </div>
      </header>}
      {!checkInRoute && menuOpen && (
        <nav id="mobile-menu" className="mobile-menu" aria-label="Mobil menü">
          {menuLinks.map(([label, id]) => (
            <a key={label} href={sectionHref(id)} onClick={() => setMenuOpen(false)}>
              {label}
            </a>
          ))}
          <a href="/hesabim" onClick={() => setMenuOpen(false)}>
            {authUser ? 'Hesabım' : 'Giriş yap'}
          </a>
        </nav>
      )}
      <main>
        <Routes>
          <Route path="/admin" element={<PrivateSeo title="Yönetim | Alsancak Pilates Studio" path="/admin"><AdminRoute /></PrivateSeo>} />
          <Route path="/hesabim" element={<PrivateSeo title="Hesabım · Alsancak Pilates Studio" path="/hesabim"><AccountPage user={authUser} onUser={setAuthUser} /></PrivateSeo>} />
          <Route path="/yoklama" element={<PrivateSeo title="Yoklama | Alsancak Pilates Studio" path="/yoklama"><CheckInPage /></PrivateSeo>} />
          <Route path="/gizlilik" element={<PrivacyPage />} />
          <Route path="/paket-kosullari" element={<LegalPage contentKey="package_terms" title="Paket Koşulları" />} />
          <Route path="/iptal-iade" element={<LegalPage contentKey="iptal_iade" title="İptal ve İade" />} />
          <Route path="/mesafeli-satis" element={<LegalPage contentKey="mesafeli_satis" title="Mesafeli Satış Sözleşmesi" />} />
          <Route path="/cerez" element={<LegalPage contentKey="cerez" title="Çerez Politikası" />} />
          <Route path="/reformer-pilates" element={<StudioPage path="/reformer-pilates" />} />
          <Route path="/fonksiyonel-pilates" element={<StudioPage path="/fonksiyonel-pilates" />} />
          <Route path="/ozel-ders" element={<StudioPage path="/ozel-ders" />} />
          <Route path="/egitmenler" element={<StudioPage path="/egitmenler" />} />
          <Route path="/hakkimizda" element={<StudioPage path="/hakkimizda" />} />
          <Route path="/" element={<HomeRoute checkoutOpen={checkoutOpen} authUser={authUser} dashboard={dashboard} activeDiscipline={activeDiscipline} setActiveDiscipline={setActiveDiscipline} />} />
        </Routes>
      </main>
      {!checkInRoute && <footer className="site-footer">
        <img className="footer-logo" src="/images/logo-yatay-krem.png" alt="Alsancak Pilates Studio" />
        <nav className="footer-legal" aria-label="Yasal">
          <a href="/gizlilik">Gizlilik</a>
          <a href="/paket-kosullari">Paket Koşulları</a>
          <a href="/iptal-iade">İptal ve İade</a>
          <a href="/mesafeli-satis">Mesafeli Satış Sözleşmesi</a>
          <a href="/cerez">Çerez Politikası</a>
        </nav>
        <nav className="footer-legal" aria-label="Stüdyo sayfaları">
          <a href="/reformer-pilates">Reformer Pilates</a>
          <a href="/fonksiyonel-pilates">Fonksiyonel Pilates</a>
          <a href="/ozel-ders">Özel ders</a>
          <a href="/egitmenler">Eğitmenler</a>
          <a href="/hakkimizda">Hakkımızda</a>
        </nav>
        {onHome ? (
          <>
            <div className="studio-contact-layout">
              <div className="contact-details">
                <p className="eyebrow">İletişim</p>
                <address className="contact-address">
                  Alsancak Mahallesi, Talatpaşa Bulvarı No:33/1
                  <br />
                  Kat:1 Daire:1, Harputlu Apt.
                  <br />
                  Konak / İzmir
                </address>
                <a className="contact-phone" href="tel:+905302071908">0530 207 19 08</a>
                <p className="contact-hours">{HOURS_TEXT}</p>
              </div>
              <ContactChannels />
            </div>
            <div className="location-map">
              <iframe
                title="Alsancak Pilates Studio konumu"
                src={mapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <a
                className="location-map-link"
                href={mapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Yol tarifi"
              >
                <span>
                  <MapsIcon />
                  Yol tarifi
                </span>
              </a>
            </div>
          </>
        ) : (
          <ContactChannels />
        )}
      </footer>}
      {!checkInRoute && <div className="contact-dock">
        <a className="contact-dock-link contact-dock-link--whatsapp" href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="WhatsApp ile yaz">
          <WhatsAppIcon />
        </a>
        <a className="contact-dock-link contact-dock-link--instagram" href={instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram’da aç">
          <InstagramIcon />
        </a>
        <a
          className="contact-dock-link contact-dock-link--maps"
          href={mapsDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Yol tarifi"
        >
          <MapsIcon />
        </a>
      </div>}
    </div>
  )
}

export default PilatesApp
