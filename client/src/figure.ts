import type { Mood } from './api'
import { h } from './dom'

/**
 * 線画に重ねる表情. 座標は images/gab.webp の px
 *
 * 目や口のところを白く塗りつぶしてから描き直す. 表示の切り替えは style.css で行う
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
  <g class="eyes-smile">
    <path class="lash" d="M304 388Q346 326 394 384Q346 350 304 388Z"/>
    <path class="hair" d="M312 374L296 370M322 362L308 354"/>
    <path class="lash" d="M490 384Q542 322 598 378Q544 346 490 384Z"/>
    <path class="hair" d="M586 364L602 358M574 354L588 344"/>
  </g>
  <g class="brows"><path d="M318 292L376 316"/><path d="M506 312L564 286"/></g>
  <g class="blush"><path d="M330 436L340 418M348 438L358 420M366 440L376 422"/><path d="M506 434L516 416M524 432L534 414M542 430L552 412"/></g>
  <ellipse class="erase mouth-off" cx="446" cy="484" rx="21" ry="13"/>
  <path class="mouth-smile" d="M426 478Q446 508 466 478Z"/>
  <path class="mouth-angry" d="M426 494Q446 472 466 494"/>
  <ellipse class="mouth-round" cx="446" cy="487" rx="10" ry="12"/>
  <ellipse class="mouth-talk" cx="446" cy="486" rx="13" ry="10"/>
  <g class="mark-angry"><path d="M690 118Q712 128 706 104M736 104Q730 128 752 118M752 150Q730 140 736 164M706 164Q712 140 690 150"/></g>
  <g class="mark-surprised" transform="translate(16 56)"><path d="M700 92L716 40M734 112L772 74M750 144L802 130"/></g>
</svg>`

export interface Figure {
  element: HTMLElement
  setMood(mood: Mood): void
  setTalking(isTalking: boolean): void
}

export function createFigure(): Figure {
  const face = h('div', { class: 'face' })
  face.innerHTML = FACE
  const body = h('div', { class: 'body' }, h('img', { src: 'images/gab.webp', alt: 'ガブ' }), face)
  const element = h('div', { class: 'gab', 'data-mood': 'normal' }, body)
  return {
    element,
    setMood(mood) {
      element.dataset.mood = mood
      // 同じ表情が続いても, 話し始めの動きをやり直す
      body.style.animation = 'none'
      void body.offsetWidth
      body.style.animation = ''
    },
    setTalking(isTalking) {
      element.classList.toggle('talking', isTalking)
    },
  }
}
