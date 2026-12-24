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
    <path class="erase" d="M322 346L347 341L372 350L393 372L392 406L344 408L322 390Z"/>
    <path class="erase" d="M504 348L520 340L562 338L572 356L566 392L508 394Z"/>
  </g>
  <g class="eyes-closed"><path d="M314 366Q350 400 390 370"/><path d="M500 364Q538 398 580 362"/></g>
  <g class="eyes-smile"><path d="M314 388Q350 346 390 390"/><path d="M500 384Q538 342 580 382"/></g>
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
