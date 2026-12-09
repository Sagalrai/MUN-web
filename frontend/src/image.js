export function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new window.Image()
    const source = URL.createObjectURL(file)
    image.onload = () => {
      const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        URL.revokeObjectURL(source)
        reject(new Error('Unable to process that image.'))
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(source)
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' }))
        } else {
          reject(new Error('Unable to process that image.'))
        }
      }, 'image/jpeg', 0.82)
    }
    image.onerror = () => {
      URL.revokeObjectURL(source)
      reject(new Error('Unable to read that image.'))
    }
    image.src = source
  })
}
