import { h } from './dom'

/** 1 文字を出す間隔と, 句読点で足す間 (ミリ秒) */
const CHAR = 38
const PAUSE = 180

export interface Line {
  name: string
  text: string
  /** 出し始めるときに呼ぶ */
  onStart?: () => void
  /** 1 文字ずつ出す. ガブのセリフだけ */
  isVoice?: boolean
  /** 相手の返事を待っている印を出す */
  isWaiting?: boolean
  button?: { label: string; onClick: () => void }
}

/** 名前つきのセリフ枠. 何行か渡すと, 押すたびに次へ進む */
export function createDialogue(onTalking: (isTalking: boolean) => void) {
  const name = h('div', { class: 'name' })
  const shown = h('span')
  // まだ出していない文字も場所だけ取って, 途中で折り返しが変わらないようにする
  const rest = h('span', { class: 'rest' })
  const text = h('p', { 'aria-hidden': 'true' }, shown, rest)
  // 読み上げには, 1 文字ずつではなく全文を渡す
  const voice = h('p', { class: 'sr-only', 'aria-live': 'polite' })
  const extra = h('div', { class: 'extra' })
  const next = h('button', { type: 'button', class: 'next', 'aria-label': '次へ' }, '▼')
  const element = h('section', { class: 'dialogue', onclick: advance }, name, text, voice, extra, next)

  let queue: Line[] = []
  let current = ''
  let timer = 0

  function finish(): void {
    clearTimeout(timer)
    timer = 0
    shown.textContent = current
    rest.textContent = ''
    onTalking(false)
    next.hidden = queue.length === 0
  }

  function type(count: number): void {
    const chars = [...current]
    if (count >= chars.length) return finish()
    shown.textContent = chars.slice(0, count + 1).join('')
    rest.textContent = chars.slice(count + 1).join('')
    const isPause = '、。！？…'.includes(chars[count])
    onTalking(!isPause)
    timer = window.setTimeout(() => type(count + 1), CHAR + (isPause ? PAUSE : 0))
  }

  function start(line: Line): void {
    clearTimeout(timer)
    timer = 0
    current = line.text
    name.textContent = line.name
    element.classList.toggle('voice', Boolean(line.isVoice))
    voice.textContent = `${line.name}: ${line.text}`
    const { button } = line
    extra.replaceChildren(
      ...(line.isWaiting
        ? [h('div', { class: 'waiting', 'aria-label': '返事を待っています' }, h('i'), h('i'), h('i'))]
        : []),
      ...(button ? [h('button', { type: 'button', onclick: button.onClick }, button.label)] : []),
    )
    text.scrollTop = 0
    next.hidden = true
    line.onStart?.()
    if (line.isVoice && !matchMedia('(prefers-reduced-motion: reduce)').matches) type(0)
    else finish()
  }

  /** 出している途中なら全部出し, 終わっていれば次へ進む */
  function advance(): void {
    if (timer) finish()
    else if (queue.length > 0) start(queue.shift()!)
  }

  return {
    element,
    /** 今の表示をやめて, 渡したセリフを順に出す */
    show(...lines: Line[]): void {
      queue = lines.slice(1)
      start(lines[0])
    },
  }
}
