import { fetchTheme, sendChat, sendPhoto, TooManyRequestsError, type ChatMessage } from './api'
import { h } from './dom'
import { shrinkPhoto } from './photo'
import { loadState, saveState, type LogMessage } from './storage'

const GREETING = '通信できてるかな？はじめまして。私はガブ！地球についての調査をしているの。'
/** サーバーが受け付ける上限に合わせる */
const MAX_HISTORY = 20
const MAX_RECENT = 30
const MAX_TEXT = 500

const state = loadState()
let isBusy = false

const count = h('span', { class: 'record' })
const targets = h('ul', { class: 'targets' })
const log = h('ol', { class: 'log', 'aria-live': 'polite' })
const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: onPickPhoto })
const themeButton = h('button', { type: 'button', class: 'primary', onclick: onAskTheme }, 'お題ちょうだい')
const photoButton = h(
  'button',
  { type: 'button', class: 'primary', onclick: () => file.click() },
  '写真を見せる',
)
const changeButton = h('button', { type: 'button', onclick: onAskTheme }, 'ほかのお題')
const input = h('input', {
  type: 'text',
  'aria-label': 'ガブに話しかける',
  placeholder: 'ガブに話しかける',
  maxlength: MAX_TEXT,
  autocomplete: 'off',
  enterkeyhint: 'send',
})
const sendButton = h('button', { type: 'submit' }, '送る')

function createLogItem({ role, text, photo, result }: LogMessage): HTMLElement {
  return h(
    'li',
    { class: role },
    photo ? h('img', { src: photo, alt: '送った写真' }) : null,
    // 写真の発言の文字は AI に渡すためのもので, 写真が残っていれば見せない
    photo ? null : h('p', {}, text),
    result
      ? h(
          'div',
          { class: 'result' },
          h('strong', {}, `${result.score}点`),
          result.matched.length > 0 ? result.matched.join('・') : 'お題とちがう',
        )
      : null,
  )
}

function scrollToEnd(): void {
  log.scrollTop = log.scrollHeight
}

function add(message: LogMessage): void {
  state.log.push(message)
  log.append(createLogItem(message))
  saveState(state)
}

/** ログ以外の表示を今の状態に合わせる */
function update(): void {
  const hasTheme = state.targets.length > 0
  count.textContent = state.count > 0 ? `調査 ${state.count}件 / ${state.total}点` : '調査 0件'
  targets.replaceChildren(...state.targets.map((target) => h('li', {}, target)))
  targets.hidden = !hasTheme
  themeButton.hidden = hasTheme
  photoButton.hidden = !hasTheme
  changeButton.hidden = !hasTheme
  for (const button of [themeButton, photoButton, changeButton, sendButton]) button.disabled = isBusy
}

/** 通信中の表示を出しながら実行する. 失敗したら, 同じことをやり直すボタンを出す */
async function run(task: () => Promise<void>): Promise<void> {
  if (isBusy) return
  isBusy = true
  log.querySelector('.error')?.remove()
  const waiting = h('li', { class: 'gab waiting', 'aria-label': '通信中' }, h('i'), h('i'), h('i'))
  log.append(waiting)
  update()
  scrollToEnd()
  try {
    await task()
    waiting.remove()
  } catch (error) {
    waiting.remove()
    console.error(error)
    const message =
      error instanceof TooManyRequestsError
        ? '通信が混み合っています。1 分ほど待ってください。'
        : 'ガブとの通信が途切れました。'
    log.append(
      h(
        'li',
        { class: 'error' },
        message,
        h('button', { type: 'button', onclick: () => void run(task) }, 'もう一度'),
      ),
    )
  } finally {
    isBusy = false
    update()
    scrollToEnd()
  }
}

/** ログのうち, 会話の続きに必要な分. 必ず相手の発言で終わる */
function getHistory(): ChatMessage[] {
  return state.log.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, text: text.slice(0, MAX_TEXT) }))
}

function onAskTheme(): void {
  if (isBusy) return
  add({ role: 'user', text: state.targets.length > 0 ? 'ほかのお題にして' : 'お題ちょうだい' })
  void run(async () => {
    const theme = await fetchTheme(state.recent)
    state.targets = theme.targets
    state.recent = [...state.recent, ...theme.targets].slice(-MAX_RECENT)
    add({ role: 'gab', text: theme.line })
  })
}

async function onPickPhoto(): Promise<void> {
  const picked = file.files?.[0]
  // 同じ写真を続けて選んでも change が起きるようにする
  file.value = ''
  if (!picked || isBusy) return
  const photo = await shrinkPhoto(picked).catch(() => null)
  if (!photo) {
    log.querySelector('.error')?.remove()
    log.append(h('li', { class: 'error' }, 'この画像は開けませんでした。別の写真を選んでください。'))
    scrollToEnd()
    return
  }
  const asked = state.targets
  add({ role: 'user', text: `(「${asked.join('・')}」の写真を送った)`, photo: photo.keep })
  void run(async () => {
    const { line, isPhoto, matched, score } = await sendPhoto(photo.send, asked)
    if (matched.length > 0) {
      state.targets = []
      state.count += 1
      state.total += score
    }
    add({ role: 'gab', text: line, ...(isPhoto && { result: { score, matched } }) })
  })
}

function onSubmit(event: Event): void {
  event.preventDefault()
  const text = input.value.trim()
  if (!text || isBusy) return
  input.value = ''
  add({ role: 'user', text })
  // やり直すまでに会話が進んでも, この発言への返事をもらう
  const history = getHistory()
  void run(async () => add({ role: 'gab', text: await sendChat(history, state.targets) }))
}

document
  .querySelector('#app')!
  .append(
    h(
      'header',
      {},
      h('div', { class: 'title' }, h('h1', {}, 'GABCHAT'), count),
      h('img', { class: 'gab-art', src: 'images/gab.webp', alt: 'ガブ' }),
      targets,
    ),
    log,
    h(
      'footer',
      {},
      h('div', { class: 'actions' }, themeButton, photoButton, changeButton),
      file,
      h('form', { onsubmit: onSubmit }, input, sendButton),
    ),
  )

if (state.log.length === 0) state.log.push({ role: 'gab', text: GREETING })
log.append(...state.log.map(createLogItem))
update()
scrollToEnd()
