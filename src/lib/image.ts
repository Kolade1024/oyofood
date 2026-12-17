export const imageTypes = 'image/jpeg,image/png,image/webp'
const LIMIT = 5 * 1024 * 1024

/** The API takes JPG, PNG or WebP up to 5MB. Phone photos are often larger, so those are scaled down. */
export async function prepareImage(file: File): Promise<File> {
  if (!imageTypes.split(',').includes(file.type)) throw new Error('Use a photo or image: JPG, PNG or WebP')
  if (file.size <= LIMIT) return file
  const tooBig = new Error('This image is too large. Try a smaller one.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw tooBig
  })
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
  if (!blob || blob.size > LIMIT) throw tooBig
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}
