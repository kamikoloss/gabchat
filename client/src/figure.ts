import { h } from './dom'

/**
 * 線画に重ねる, まばたきの絵. 座標は images/gab.webp の px
 *
 * 目のところを白く塗りつぶしてから, 閉じた目を描く. 表情は線画のまま変えない. 動きは style.css で付ける
 */
const FACE = `
<svg viewBox="0 0 860 1460" aria-hidden="true">
  <g class="eyes-off">
    <path class="erase" d="M288 322L320 327L338 312L352 324L354 306L372 312L394 344L396 406L346 408L343 392L322 384L306 378L292 352Z"/>
    <path class="erase" d="M468 330L472 320L496 314L506 325L560 317L574 311L590 318L610 342L604 354L592 364L594 376L580 386L556 388L548 398L508 396L474 364Z"/>
    <path class="hair" d="M303 314C302 340 300 366 301 392M341 308Q343 320 348 330Q349 318 353 306M504 316Q514 328 530 334Q528 324 527 314M541 314Q550 328 567 332Q565 320 567 306M584 302C588 330 588 368 584 398"/>
  </g>
  <g class="eyes-closed">
    <path class="lash" d="M302 356Q346 392 394 362Q348 412 302 356Z"/>
    <path class="hair" d="M310 368L294 372M320 378L306 388"/>
    <path class="lash" d="M490 362Q542 390 598 350Q546 410 490 362Z"/>
    <path class="hair" d="M588 364L604 366M576 374L592 382"/>
  </g>
</svg>`

export interface Figure {
  element: HTMLElement
  /** 話し始めに小さくうなずく */
  nod(): void
}

export function createFigure(): Figure {
  const face = h('div', { class: 'face' })
  face.innerHTML = FACE
  const body = h('div', { class: 'body' }, h('img', { src: 'images/gab.webp', alt: 'ガブ' }), face)
  const element = h('div', { class: 'gab' }, body)
  return {
    element,
    nod() {
      // 続けて話しても, 動きをやり直す
      body.style.animation = 'none'
      void body.offsetWidth
      body.style.animation = ''
    },
  }
}
