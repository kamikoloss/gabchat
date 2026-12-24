type Props = Record<string, string | number | boolean | null | undefined | ((e: Event) => void)>

/**
 * 要素を作る. children の文字列はテキストとして入るので, エスケープは不要.
 * props の on～ はイベント, それ以外は属性になる
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: (Node | string | null | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue
    if (typeof value === 'function') el.addEventListener(key.slice(2), value)
    else el.setAttribute(key, value === true ? '' : String(value))
  }
  el.append(...children.filter((child) => child !== null && child !== false))
  return el
}
