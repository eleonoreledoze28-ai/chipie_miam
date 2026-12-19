/** Petits effets partagés par les jeux (étincelles, texte qui monte, compteur). */
export function spark(layer: HTMLElement, emoji: string, x: number, y: number, dx: number, dy: number, size = 16, ms = 900) {
  const el = document.createElement('span')
  el.textContent = emoji
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:${size}px;pointer-events:none;will-change:transform,opacity`
  layer.appendChild(el)
  el.animate(
    [
      { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px),calc(-50% + ${dy * 0.5}px)) scale(1.2)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0.6)`, opacity: 0 },
    ],
    { duration: ms, easing: 'ease-out' },
  ).onfinish = () => el.remove()
}


export function floatText(layer: HTMLElement, text: string, x: number, y: number, color: string) {
  const el = document.createElement('span')
  el.textContent = text
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;font:900 1.15rem system-ui,sans-serif;color:${color};` +
    'text-shadow:0 2px 0 rgba(0,0,0,.5),0 0 12px rgba(255,220,100,.8);pointer-events:none;transform:translate(-50%,-50%)'
  layer.appendChild(el)
  el.animate(
    [{ transform: 'translate(-50%,-30%) scale(0.5)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 }],
    { duration: 1100, easing: 'ease-out' },
  ).onfinish = () => el.remove()
}
