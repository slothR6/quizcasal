import cisco from './gato/rosto.svg?raw'

// Desenhos da tela de entrada. As cores saem do tema, então a cena muda junto com ele.
const raposa = `<svg viewBox="0 0 400 400" aria-hidden="true"><rect width="400" height="400" fill="#1f5c66"/><circle cx="110" cy="100" r="140" fill="#2a7580"/><path d="M80 400c0-80 40-120 120-120s120 40 120 120Z" fill="#c8542b"/><path d="M84 66c0-14 16-18 26-8l58 58h64l58-58c10-10 26-6 26 8l-6 130c-10 60-62 108-110 122C152 304 100 256 90 196Z" fill="#f07b3f"/><path d="M200 318c48-14 100-62 110-122l-54 10c-30 6-46 34-56 70-10-36-26-64-56-70l-54-10c10 60 62 108 110 122Z" fill="#fff3e4"/><path d="M104 92v48l34-22ZM296 92v48l-34-22Z" fill="#7d2f1b"/><g class="olhos"><ellipse cx="150" cy="190" rx="12" ry="16" fill="#2a1712"/><ellipse cx="250" cy="190" rx="12" ry="16" fill="#2a1712"/></g><ellipse cx="200" cy="292" rx="18" ry="13" fill="#2a1712"/><path d="M66 214C50 90 120 34 200 34s150 56 134 180" fill="none" stroke="#12141a" stroke-width="17"/><rect x="40" y="180" width="46" height="84" rx="20" fill="#12141a"/><rect x="314" y="180" width="46" height="84" rx="20" fill="#12141a"/></svg>`

const estrelas = [[90, 90], [210, 170], [330, 70], [470, 140], [610, 60], [730, 180], [150, 260], [560, 250]]

export const cena = `<div class="cena" aria-hidden="true">
  <svg class="paisagem" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="c1"/><stop offset=".6" class="c2"/><stop offset="1" class="c3"/></linearGradient>
      <linearGradient id="mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="c3"/><stop offset="1" class="c1"/></linearGradient>
    </defs>
    <path fill="url(#ceu)" d="M0 0h800v1000H0z"/>
    <g fill="#fff">${estrelas.map(([x, y], i) => `<circle class="brilha" style="animation-delay:-${i * 0.9}s" cx="${x}" cy="${y}" r="${2.5 + (i % 3)}"/>`).join('')}</g>
    <circle class="sol" cx="540" cy="560" r="118"/>
    <path class="m1" d="M0 640c90-10 130-120 220-130s120 90 190 70 110-100 190-90 120 110 200 100v210H0Z"/>
    <path fill="url(#mar)" d="M0 730h800v270H0z"/>
    <path class="luz" d="M450 730h180l50 270H400Z"/>
    <g class="ondas"><path d="M430 780h90M560 806h70M470 838h120M420 880h70M560 910h100"/></g>
    <path class="m2" d="M0 1000V800c90-30 170 0 230 60s160 60 220 140Z"/><path class="m2" d="M800 1000V850c-80 0-130 40-170 80s-70 50-110 70Z"/>
  </svg>
  <div class="dupla"><span class="bolha">${cisco}</span><span class="som">${'<i></i>'.repeat(7)}</span><span class="bolha b2">${raposa}</span></div>
</div>`
