/** AI に見せる大きさと, 手元に残す大きさ (長辺の px) */
const SEND_SIZE = 1024
const KEEP_SIZE = 480

function toJpeg(bitmap: ImageBitmap, size: number, quality: number): string {
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')!
  // 透過画像の背景が黒くならないようにする
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

/** 写真を縮める. 描き直すので, 位置情報などの撮影データは残らない */
export async function shrinkPhoto(file: File): Promise<{ send: string; keep: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return { send: toJpeg(bitmap, SEND_SIZE, 0.8), keep: toJpeg(bitmap, KEEP_SIZE, 0.7) }
  } finally {
    bitmap.close()
  }
}
