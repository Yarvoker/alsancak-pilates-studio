import { QRCodeSVG } from 'qrcode.react'
import { WALL_CHECKIN_URL } from '../siteSeo.js'

export default function WallQr() {
  return (
    <section className="admin-block wall-qr" aria-labelledby="wall-qr-title">
      <h2 id="wall-qr-title">Duvar kodu</h2>
      <div className="wall-qr-card">
        <p>Bu kodu duvara asın. Öğrenci ders saatinde okutunca geldi işaretlenir.</p>
        <div className="wall-qr-frame">
          <QRCodeSVG
            value={WALL_CHECKIN_URL}
            size={220}
            bgColor="#ffffff"
            fgColor="#102620"
            level="M"
            marginSize={1}
            title="Yoklama duvar kodu"
          />
        </div>
        <p className="wall-qr-link">{WALL_CHECKIN_URL}</p>
      </div>
      <button type="button" className="cta wall-qr-print" onClick={() => window.print()}>
        Yazdır
      </button>
    </section>
  )
}
