/** デバッグ用に, 保存されている中身を読みやすくする */

export interface SaveItem {
  /** 保存の中での場所. 例: gabchat:v1 の log */
  name: string
  /** 件数と大きさ */
  detail: string
  /** 整形した中身 */
  text: string
}

function getSize(text: string): string {
  const { length } = new TextEncoder().encode(text)
  return length < 1024 ? `${length}B` : `${(length / 1024).toFixed(1)}KB`
}

/** 写真は長すぎて読めないので, 種類と大きさだけにする */
const shorten = (_key: string, value: unknown) =>
  typeof value === 'string' && value.startsWith('data:')
    ? `(${value.slice('data:'.length).split(/[;,]/, 1)[0]} ${getSize(value)})`
    : value

function createItem(name: string, value: unknown): SaveItem {
  const size = getSize(JSON.stringify(value))
  return {
    name,
    detail: Array.isArray(value) ? `${value.length}件 ${size}` : size,
    text: JSON.stringify(value, shorten, 2),
  }
}

/** 保存ひとつを, 項目ごとに分ける. JSON のオブジェクトでなければ, 分けずにそのまま見せる */
export function describeSave(key: string, raw: string): SaveItem[] {
  const whole = { name: key, detail: getSize(raw), text: raw }
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return [whole]
    return [{ ...whole, text: '' }, ...Object.entries(value).map(([name, child]) => createItem(name, child))]
  } catch {
    return [whole]
  }
}

/** localStorage に入っているものすべて. 画面の状態ではなく, 実際に保存されている値を読む */
export function readSave(): SaveItem[] {
  try {
    return Object.keys(localStorage)
      .sort()
      .flatMap((key) => describeSave(key, localStorage.getItem(key) ?? ''))
  } catch (error) {
    return [{ name: '読めない', detail: '', text: String(error) }]
  }
}
