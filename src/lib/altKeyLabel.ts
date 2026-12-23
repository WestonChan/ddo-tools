export function altKeyLabel(): 'Alt' | 'Option' {
  return /^(Mac|iPhone|iPad|iPod)/.test(window.navigator.platform) ? 'Option' : 'Alt'
}
