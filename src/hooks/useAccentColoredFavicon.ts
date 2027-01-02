import { useEffect } from 'react'
import { ACCENT_PRESETS } from '../lib/accent'
import { ampersandMarkSvg } from '../lib/ampersandMarkSvg'

export function useAccentColoredFavicon(): void {
  useEffect(() => {
    function readCssVariable(variableName: string, fallbackValue: string): string {
      const value = getComputedStyle(document.documentElement).getPropertyValue(variableName).trim()
      return value || fallbackValue
    }

    function redrawFavicon(): void {
      const faviconSvg = ampersandMarkSvg({
        fillColor: readCssVariable('--accent', ACCENT_PRESETS[0].ramp[400]),
        size: 64,
      })
      let faviconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
      if (!faviconLink) {
        faviconLink = document.createElement('link')
        faviconLink.rel = 'icon'
        faviconLink.type = 'image/svg+xml'
        document.head.appendChild(faviconLink)
      }
      faviconLink.href = `data:image/svg+xml,${encodeURIComponent(faviconSvg)}`
    }

    redrawFavicon()

    const rootStyleObserver = new MutationObserver((mutations) => {
      if (mutations.some((m) => m.attributeName === 'style')) redrawFavicon()
    })
    rootStyleObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style'],
    })

    return () => rootStyleObserver.disconnect()
  }, [])
}
