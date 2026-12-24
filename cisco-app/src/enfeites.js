// Desenhos das molduras e das placas que saem da loja.
// Moldura: 100 unidades = largura da foto, com o centro em 0,0. Placa: 240 x 60, o desenho fica à direita.
import deitado from './gato/deitado.svg?raw'
import pata from './gato/pata.svg?raw'

const gira = (n, f, de = 0, ate = 360) =>
  Array.from({ length: n }, (_, i) => {
    const a = de + ((ate - de) * i) / n
    return `<g transform="rotate(${a.toFixed(1)})">${f(i, a)}</g>`
  }).join('')
const aro = (d, classe = '') => `<i class="aro ${classe}"><svg viewBox="-70 -70 140 140" aria-hidden="true">${d}</svg></i>`

// Labareda com a base em cima da borda da foto; as de cima são mais altas
const chama = (alt, larg) => `<path d="M${-larg} 6C${-larg - 2} ${-alt * 0.3} ${-larg * 0.2} ${-alt * 0.4} ${-larg * 0.3} ${-alt}C${larg * 0.7} ${-alt * 0.65} ${larg + 2} ${-alt * 0.3} ${larg} 6Z"/>`
const fogo = (cor, k, r) => `<g fill="${cor}">${gira(18, (i, a) => {
  const topo = (1 + Math.cos((a * Math.PI) / 180)) / 2
  return `<g transform="translate(0 ${-r})"><g class="lingua l${i % 3}">${chama((7 + topo * 13 + (i % 2) * 3) * k, 7.5 * k)}</g></g>`
})}</g>`

const folha = (cor) => `<path fill="${cor}" d="M0 3C-7 -2 -6 -11 0 -17C6 -11 7 -2 0 3Z"/><path d="M0 2V-12" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`
const flor = '<g fill="var(--c2)"><circle cy="-3.4" r="3"/><circle cx="3.2" cy="-1" r="3"/><circle cx="2" cy="2.8" r="3"/><circle cx="-2" cy="2.8" r="3"/><circle cx="-3.2" cy="-1" r="3"/></g><circle r="2" fill="#fff7d6"/>'
const raio = (a) => {
  let d = ''
  for (let i = 0; i <= 9; i++) {
    const g = ((a + i * 10) * Math.PI) / 180
    const r = i % 2 ? 61 : 53
    d += `${i ? 'L' : 'M'}${(r * Math.cos(g)).toFixed(1)} ${(r * Math.sin(g)).toFixed(1)}`
  }
  return `<path d="${d}" stroke="var(--c2)" stroke-width="5"/><path d="${d}" stroke="#fff" stroke-width="1.8"/>`
}
const espelho = (d) => `${d}<g transform="scale(-1 1)">${d}</g>`

// Laço, morango e flor com a origem no meio
const laco = (cor, claro) => `<g fill="${cor}"><path d="M0 0C-6 -12 -18 -13 -19 -6V6C-18 13 -6 12 0 0ZM0 0C6 -12 18 -13 19 -6V6C18 13 6 12 0 0Z"/></g><path d="M-16 -4Q-9 -4 -4 0Q-9 3 -16 4M16 -4Q9 -4 4 0Q9 3 16 4" fill="none" stroke="${claro}" stroke-width="1.6" stroke-linecap="round"/><circle r="4.6" fill="${cor}" stroke="${claro}" stroke-width="1.4"/>`
const morango = '<path fill="#e8384f" d="M0 11C-9 6 -11 -2 -7 -6Q0 -9 7 -6C11 -2 9 6 0 11Z"/><path fill="#5fae57" d="M0 -5L-8 -7L-4 -9L0 -13L4 -9L8 -7Z"/><g fill="#ffe08a"><circle cx="-3.5" cy="-1" r=".9"/><circle cx="3.5" cy="-1" r=".9"/><circle cy="3" r=".9"/></g>'
const sakura = (cor = '#ffb7d0') => `<g fill="${cor}">${gira(5, () => '<path d="M0 0C-5 -4 -5 -9 -1.5 -10.5L0 -8.5L1.5 -10.5C5 -9 5 -4 0 0Z"/>')}</g><circle r="2" fill="#e0567f"/>`
const luzinhas = ['#ff5a4f', '#ffd23f', '#54c96b', '#4aa8ff']
const asaMorcego = 'M38 4C44 -18 56 -30 76 -34C70 -27 71 -20 74 -14C68 -15 65 -10 66 -4C60 -6 55 -1 55 6C49 2 43 4 40 12Z'

export const ENFEITES = {
  gatinha: aro(`${espelho('<path d="M12 -48Q20 -62 32 -68Q43 -58 44 -32Z" fill="#fffaf5" stroke="#f3cfd9" stroke-width="2"/><path d="M23 -50Q28 -57 32 -59Q37 -52 37 -42Z" fill="#ffc2d4"/>')}`, 'atras') + aro(`<g transform="translate(33 -45) rotate(24) scale(.95)">${laco('#e8384f', '#fff')}</g>`),
  renda: aro(`<g fill="#fff">${gira(20, () => '<circle cy="-55" r="8.6"/>')}</g><g fill="var(--c1)" fill-opacity=".55">${gira(20, () => '<circle cy="-57" r="3"/>')}</g><circle r="51" fill="none" stroke="var(--c1)" stroke-width="2" stroke-dasharray="4 3.5"/>`, 'atras') + aro(`<g transform="translate(0 53) scale(.9)">${laco('var(--c1)', '#fff')}</g>`),
  morangos: aro(gira(8, (i) => `<g transform="translate(0 -55) scale(.95) rotate(${i % 2 ? 14 : -14})">${i % 2 ? sakura('#fff') : morango}</g>`)),
  morcego: aro(`<g fill="#241a33" stroke="var(--c1)" stroke-width="1.6" stroke-linejoin="round">${[1, -1].map((k) => `<g transform="scale(${k} 1)"><path class="asa" d="${asaMorcego}"/></g>`).join('')}</g>`, 'atras'),
  aboboras: aro(gira(6, (i) => `<g transform="translate(0 -56)">${i % 2 ? '<path fill="#d9d2e6" d="M-7 8V-2A7 7 0 0 1 7 -2V8L3.5 5L0 8L-3.5 5Z"/><circle cx="-2.5" cy="-2" r="1.3"/><circle cx="2.5" cy="-2" r="1.3"/>' : '<ellipse cx="-4" rx="6" ry="7.5" fill="#e5721b"/><ellipse cx="4" rx="6" ry="7.5" fill="#e5721b"/><ellipse rx="5" ry="8" fill="#ff8f2e"/><path d="M0 -7V-12" stroke="#4d7a35" stroke-width="3"/><path fill="#3a1b0a" d="M-5 -1L-1.5 -1L-3 -4ZM5 -1L1.5 -1L3 -4ZM-5 2Q0 6 5 2Q0 4 -5 2Z"/>'}</g>`)),
  nuvem: aro(`<g fill="#fff">${gira(13, (i) => `<circle cy="${-52 - (i % 2) * 3}" r="${11 + (i % 3) * 1.5}"/>`)}</g><g fill="#cfe4fb">${gira(13, () => '<circle cy="-47" r="6"/>')}</g>`, 'atras flutua'),
  sakura: aro(`<path d="M-62 34C-58 -10 -40 -44 6 -60" fill="none" stroke="#6b4636" stroke-width="4.5" stroke-linecap="round"/><path d="M-50 -14L-64 -26M-30 -42L-34 -58" stroke="#6b4636" stroke-width="3" stroke-linecap="round"/>${[[-62, 30, 1], [-58, 6, 1.25], [-64, -26, 1], [-44, -30, 1.35], [-34, -58, 1], [-18, -52, 1.2], [6, -60, 1.35], [22, -58, 0.8], [58, 34, 0.7], [44, 50, 0.9]].map(([x, y, k], i) => `<g transform="translate(${x} ${y}) rotate(${i * 27}) scale(${k})">${sakura(i % 2 ? '#ffd3e1' : '#ffb0cb')}</g>`).join('')}`),
  aura: aro(`<g fill="var(--c1)" fill-opacity=".55">${gira(20, (i) => `<g transform="translate(0 -44)"><g class="lingua l${i % 3}">${chama(18 + (i % 4) * 4, 9)}</g></g>`)}</g><g fill="#fff" fill-opacity=".85">${gira(20, (i) => `<g transform="translate(0 -46)"><g class="lingua l${(i + 1) % 3}">${chama(8 + (i % 3) * 2, 7)}</g></g>`)}</g>`, 'atras'),
  foco: aro(`<g fill="var(--c1)">${gira(48, (i) => `<path d="M-1.9 -${66 + ((i * 7) % 5)}H1.9L0 -${51 + ((i * 5) % 7)}Z"/>`)}</g>`, 'treme'),
  espadas: aro([45, -45].map((a) => `<g transform="rotate(${a})"><path d="M-4 -44H4V-64L0 -71L-4 -64Z" fill="#dfe6ee" stroke="#7c8897" stroke-width="1.2"/><path d="M0 -45V-67" stroke="#9fabb9"/><path d="M-10 53H10" stroke="var(--c1)" stroke-width="5" stroke-linecap="round"/><path d="M0 54V64" stroke="#6b4a2f" stroke-width="5"/><circle cy="67" r="3.5" fill="var(--c2)"/></g>`).join(''), 'atras') + aro('<circle r="53" fill="none" stroke="#8b96a5" stroke-width="6"/><circle r="53" fill="none" stroke="var(--c1)" stroke-width="1.6"/>' + `<g fill="#e9eef4">${gira(8, () => '<circle cy="-53" r="2"/>', 22.5, 382.5)}</g>`),
  runas: aro(`<circle r="53" fill="none" stroke="var(--c1)" stroke-width="1.5"/><circle r="66" fill="none" stroke="var(--c1)" stroke-width="1.5"/><g class="roda" fill="none" stroke="var(--c2)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${gira(12, (i) => `<path transform="translate(0 -59.5)" d="${['M-2 4V-4L3 -1L-2 2', 'M0 4V-4M-3 -1L0 -4L3 -1', 'M-2.5 4V-4M2.5 4V-4M-2.5 -2L2.5 1', 'M-3 -4L3 4M3 -4L-3 4'][i % 4]}"/>`)}</g>`),
  agua: aro(`<g class="roda lenta" fill="var(--c1)">${gira(12, () => '<path d="M-15 -48C-12 -60 -2 -66 6 -62C1 -61 0 -56 5 -54C9 -52 13 -52 15 -48Z"/>')}</g><g fill="#fff" fill-opacity=".8">${[[52, -34, 3], [60, -20, 2], [-56, 30, 2.6], [-48, 44, 1.8]].map(([x, y, k]) => `<circle cx="${x}" cy="${y}" r="${k}"/>`).join('')}</g>`, 'atras'),
  gorro: aro('<path d="M-42 -32C-34 -62 0 -78 34 -62C50 -54 58 -40 58 -26C48 -40 40 -44 32 -40L40 -31Z" fill="#d42f3c"/><path d="M8 -66C24 -62 40 -54 58 -27C50 -40 38 -45 30 -41Z" fill="#a51f2d"/><path d="M-45 -30Q-2 -54 42 -31" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/><circle cx="58" cy="-23" r="8" fill="#fff"/>'),
  pisca: aro(`<circle r="54" fill="none" stroke="#2f5b3a" stroke-width="3"/>${gira(14, (i) => `<g class="pisca p${i % 3}" transform="translate(0 -58)"><ellipse rx="4" ry="5.5" fill="${luzinhas[i % 4]}"/><path d="M-2.2 5H2.2" stroke="#2f5b3a" stroke-width="3"/></g>`)}`),
  rosquinha: aro(`<circle r="58" fill="none" stroke="#c98545" stroke-width="16"/><path d="${Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; const q = 63.5 + (i % 4 < 2 ? 1.7 : -1.3); return `${i ? 'L' : 'M'}${(q * Math.cos(a)).toFixed(1)} ${(q * Math.sin(a)).toFixed(1)}` }).join('')}ZM51 0A51 51 0 1 0 -51 0A51 51 0 1 0 51 0Z" fill="var(--c1)" fill-rule="evenodd"/><g stroke-width="2.6" stroke-linecap="round">${gira(22, (i) => `<path d="M-2.5 -${55 + (i % 3) * 2.5}L2 -${57 + (i % 2) * 3}" stroke="${['#fff', '#ffd23f', '#5cc8ff', 'var(--c2)'][i % 4]}"/>`)}</g>`),
  fogo: aro(fogo('#ff6a1f', 1, 46) + fogo('#ffc93d', 0.62, 47), 'atras'),
  chifres: aro(espelho('<path fill="var(--c1)" d="M14 -45C20 -52 30 -54 36 -68C46 -56 44 -42 32 -34Z"/><path fill="#fff" fill-opacity=".3" d="M31 -54C34 -58 35 -62 36 -68C42 -60 42 -52 38 -45C39 -51 36 -54 31 -54Z"/>'), 'atras'),
  neon: aro('<circle r="54" fill="none" stroke="var(--c1)" stroke-width="4"/><circle r="54" fill="none" stroke="#fff" stroke-width="1.2" stroke-opacity=".85"/><circle r="61" fill="none" stroke="var(--c2)" stroke-width="1.6"/>', 'neon'),
  eletrica: aro(`<g fill="none" stroke-linejoin="round" stroke-linecap="round">${[10, 130, 250].map((a, i) => `<g class="raio r${i}">${raio(a)}</g>`).join('')}</g>`),
  orbita: aro(`<circle r="58" fill="none" stroke="var(--c1)" stroke-opacity=".45" stroke-width="1.2" stroke-dasharray="3 5"/><g class="roda"><g transform="translate(41 -41)"><circle r="8" fill="var(--c2)"/><ellipse rx="13" ry="3.4" fill="none" stroke="var(--c1)" stroke-width="2" transform="rotate(-24)"/></g><circle cx="-51" cy="28" r="4.5" fill="var(--c1)"/></g>`),
  folhas: aro(espelho(gira(9, (i) => `<g transform="translate(0 -53) rotate(${i % 2 ? 62 : 112}) scale(${(1.05 - i * 0.03).toFixed(2)})">${folha(i % 2 ? '#4f9d58' : '#86c96f')}</g>`, 178, 34)) + `<g transform="translate(0 55) scale(1.25)">${flor}</g><g transform="translate(-14 53) scale(.85)">${flor}</g><g transform="translate(14 53) scale(.85)">${flor}</g>`),
  asas: aro(`<g fill="#fff" stroke="var(--c1)" stroke-width="1.6" stroke-linejoin="round">${['asa-d', 'asa-e'].map((c, i) => `<g transform="scale(${i ? -1 : 1} 1)"><path class="asa" d="M40 12C46 -14 56 -30 73 -38C75 -28 74 -22 71 -16C76 -14 75 -6 69 -1C72 4 68 10 61 12C61 18 54 23 40 24Z"/></g>`).join('')}</g>`, 'atras'),
  aureola: aro('<g class="flutua"><ellipse cy="-59" rx="27" ry="7.5" fill="none" stroke="#ffd65c" stroke-width="5"/><ellipse cy="-60" rx="27" ry="7.5" fill="none" stroke="#fff6cf" stroke-width="1.5"/></g>'),
  fone: aro('<path d="M-51 2A51 51 0 0 1 51 2" fill="none" stroke="#17181d" stroke-width="10"/><path d="M-51 -2A51 51 0 0 1 51 -2" fill="none" stroke="var(--c1)" stroke-width="3"/>' + espelho('<rect x="43" y="-13" width="17" height="36" rx="8" fill="#17181d"/><rect x="51" y="-8" width="6" height="26" rx="3" fill="var(--c1)"/>')),
  ondas: aro(`<g stroke-width="3.6" stroke-linecap="round">${gira(36, (i) => `<path class="barra b${(i * 7) % 5}" d="M0 -54V-65" stroke="var(--c${i % 2 ? 2 : 1})"/>`)}</g>`),
}

const estrelinhas = [[96, 14], [118, 44], [140, 10], [158, 34], [176, 50], [228, 12], [234, 46], [128, 26]]
const coracao = 'M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 11.5 19 15 12 20Z'
const semSvg = (s) => s.replace(/<\/?svg[^>]*>/g, '')

export const PLACAS_DESENHO = {
  cores: '',
  cisco: `<g transform="translate(118 6) scale(.6)">${semSvg(deitado)}</g>`,
  patinhas: [[92, 34, 70], [124, 12, 100], [156, 32, 75], [190, 10, 100], [214, 34, 80]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r} 10 10) scale(.32)">${semSvg(pata)}</g>`).join(''),
  som: `<g fill="#fff" fill-opacity=".8">${Array.from({ length: 15 }, (_, i) => `<rect class="barra b${(i * 3) % 5}" x="${108 + i * 8.6}" y="${30 - [8, 14, 20, 12, 18][i % 5]}" width="4.6" height="${[16, 28, 40, 24, 36][i % 5]}" rx="2.3"/>`).join('')}</g>`,
  grade: `<circle cx="180" cy="30" r="20" fill="#ffd36b"/><path d="M158 26h44M158 31h44M158 36h44" stroke="var(--c1)" stroke-width="2"/><path d="M60 38H240V60H60Z" fill="#160f33"/><g fill="none" stroke="var(--c2)" stroke-width="1.2"><path d="M60 38H240M60 43H240M60 50H240"/>${Array.from({ length: 13 }, (_, i) => `<path d="M${180 + (i - 6) * 9} 38L${180 + (i - 6) * 26} 60"/>`).join('')}</g>`,
  chamas: `<g transform="translate(0 60)">${['#ff6a1f', '#ffc93d'].map((c, k) => `<g fill="${c}">${Array.from({ length: 10 }, (_, i) => `<g transform="translate(${84 + i * 17 + k * 6} 0)"><g class="lingua l${(i + k) % 3}">${chama((k ? 15 : 26) + ((i * 5) % 11) + i * 1.2, k ? 7 : 11)}</g></g>`).join('')}</g>`).join('')}</g>`,
  galaxia: `<g fill="#fff">${estrelinhas.map(([x, y], i) => `<circle class="pisca p${i % 3}" cx="${x}" cy="${y}" r="${1.2 + (i % 3) * 0.6}"/>`).join('')}</g><circle cx="202" cy="30" r="15" fill="var(--c2)"/><path d="M190 22A15 15 0 0 0 208 44A19 19 0 0 1 190 22Z" fill="#000" fill-opacity=".2"/><ellipse cx="202" cy="30" rx="27" ry="6.5" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.4" transform="rotate(-18 202 30)"/>`,
  folhas: `<path d="M84 62C120 40 160 52 240 14" fill="none" stroke="#3f7f47" stroke-width="2.5"/>${Array.from({ length: 9 }, (_, i) => `<g transform="translate(${98 + i * 16} ${[54, 50, 48, 46, 43, 38, 32, 26, 19][i]}) rotate(${i % 2 ? 150 : 24}) scale(1.15)">${folha(i % 2 ? '#4f9d58' : '#86c96f')}</g>`).join('')}`,
  coracoes: `<g fill="#fff">${[[104, 26, 0.8, -14], [130, 4, 1, 10], [152, 28, 1.2, -8], [184, 4, 1.4, 14], [208, 30, 1, -12]].map(([x, y, k, r], i) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})" opacity="${0.45 + i * 0.1}"><path class="bate" d="${coracao}"/></g>`).join('')}</g>`,
  vichy: `<g fill="#fff" fill-opacity=".34">${Array.from({ length: 10 }, (_, i) => `<path d="M${66 + i * 18} 0h9v60h-9Z"/>`).join('')}${[4, 22, 40].map((y) => `<path d="M60 ${y}H240v9H60Z"/>`).join('')}</g><g transform="translate(204 30) rotate(-8) scale(1.2)">${laco('#e8384f', '#fff')}</g>`,
  morangos: [[108, 40, 1, -14], [136, 16, 0.9, 12], [164, 40, 1.2, 8], [192, 16, 1.1, -10], [220, 40, 1.3, 14]].map(([x, y, k, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${morango}</g>`).join(''),
  teia: `<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2">${[0, 18, 36, 54, 72, 90].map((a) => `<path d="M240 0L${(240 - 110 * Math.cos((a * Math.PI) / 180)).toFixed(0)} ${(110 * Math.sin((a * Math.PI) / 180)).toFixed(0)}"/>`).join('')}${[24, 44, 66, 90].map((q) => `<path d="M${240 - q} 0${[18, 36, 54, 72, 90].map((a) => { const m = ((a - 9) * Math.PI) / 180; const g = (a * Math.PI) / 180; return `Q${(240 - q * 0.88 * Math.cos(m)).toFixed(1)} ${(q * 0.88 * Math.sin(m)).toFixed(1)} ${(240 - q * Math.cos(g)).toFixed(1)} ${(q * Math.sin(g)).toFixed(1)}` }).join('')}"/>`).join('')}</g><path d="M160 0V27" stroke="#fff" stroke-opacity=".7"/><g class="flutua"><g stroke="#17101f" stroke-width="1.4" fill="none"><path d="M155 32L148 28M155 34L147 35M156 36L150 42M165 32L172 28M165 34L173 35M164 36L170 42"/></g><circle cx="160" cy="34" r="6" fill="#17101f"/><circle cx="158" cy="33" r="1.2" fill="#fff"/><circle cx="162" cy="33" r="1.2" fill="#fff"/></g>`,
  ceu: `<circle cx="206" cy="24" r="14" fill="#fff6cf"/><g fill="#fff"><g opacity=".9"><circle cx="196" cy="50" r="12"/><circle cx="212" cy="46" r="15"/><circle cx="230" cy="52" r="13"/></g><g class="flutua" opacity=".7"><circle cx="126" cy="24" r="8"/><circle cx="138" cy="20" r="11"/><circle cx="152" cy="25" r="8"/><path d="M126 24H152V32H126Z"/></g><circle cx="168" cy="56" r="10" opacity=".6"/><circle cx="182" cy="60" r="12" opacity=".6"/></g>`,
  torii: `<circle cx="188" cy="34" r="24" fill="#fff3d9" fill-opacity=".9"/><g fill="#c8322f"><path d="M146 10Q188 18 230 10L228 18Q188 24 148 18Z"/><path d="M154 27H222V32H154Z"/><path d="M162 18H169L167 60H159ZM207 18H214L217 60H209Z"/><path d="M185 20H191V28H185Z"/></g>${[[112, 14], [132, 40], [100, 50], [146, 52]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 40}) scale(.7)">${sakura()}</g>`).join('')}`,
  castelo: `<path d="M96 60L128 34L150 50L176 26L240 60Z" fill="#fff" fill-opacity=".22"/><g fill="#1c1a2b"><path d="M166 60V30H170V26H174V30H178V26H182V30H186V60Z"/><path d="M186 60V38H190V34H195V38H200V34H205V38H210V60Z"/><path d="M210 60V22H214V18H218V22H222V18H226V22H230V60Z"/></g><g fill="#ffd36b"><path d="M174 38h4v7h-4ZM218 30h4v7h-4Z"/><path d="M194 60V52A4 4 0 0 1 202 52V60Z"/></g><path class="bate" d="M220 18V6L232 10L220 13" fill="var(--c1)" stroke="#1c1a2b" stroke-width="1.2"/>`,
  varal: `<path d="M70 6Q100 26 130 8T190 8T250 8" fill="none" stroke="#2f5b3a" stroke-width="2"/>${[82, 97, 112, 142, 158, 174, 204, 220].map((x, i) => `<g class="pisca p${i % 3}"><ellipse cx="${x}" cy="${[19, 23, 22, 14, 18, 17, 14, 17][i]}" rx="4.5" ry="6.5" fill="${luzinhas[i % 4]}"/></g>`).join('')}<g fill="#fff"><path d="M90 60Q150 44 240 54V60Z"/>${[[110, 36], [150, 40], [190, 34], [226, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7"/>`).join('')}</g>`,
  cobertura: `<path fill="#6b3f2a" d="M60 0H240V24Q234 34 228 24Q222 14 216 26V34Q209 44 202 34V22Q195 14 188 24Q181 32 174 22Q167 14 160 26V40Q153 50 146 40V22Q139 14 132 24Q125 32 118 22Q111 14 104 20Q92 28 82 18Q72 12 60 14Z"/><g stroke-width="3" stroke-linecap="round">${[[92, 8, '#ff8fb5'], [110, 12, '#ffd23f'], [128, 7, '#5cc8ff'], [150, 14, '#fff'], [153, 32, '#ff8fb5'], [172, 9, '#ffd23f'], [190, 13, '#ff8fb5'], [209, 28, '#5cc8ff'], [212, 9, '#fff'], [230, 14, '#ffd23f']].map(([x, y, c], i) => `<path d="M${x} ${y}l${i % 2 ? 5 : 3} ${i % 2 ? 2 : -4}" stroke="${c}"/>`).join('')}</g>`,
  mar: ['.25', '.4', '.6'].map((o, i) => `<path class="mare m${i}" fill="#fff" fill-opacity="${o}" d="M-40 ${26 + i * 11}${' q15 -9 30 0t30 0'.repeat(6)}V70H-40Z"/>`).join(''),
}
