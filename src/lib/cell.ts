import { useEffect, useState } from 'react'
import { PIXEL_GRADES, useGraph } from '../store/useGraph'

/**
 * One cell of the pixel grid, and a canvas made of exactly that many of them.
 *
 * The pass used to render every device pixel and then throw away all but one in
 * twenty-five. Drawing the frame at one pixel per cell and letting the browser
 * scale it up gives the same picture for a fraction of the fill, which on a
 * phone is the difference between a slideshow and swimming.
 *
 * A cell is always a whole number of device pixels, and the canvas a whole
 * number of cells: round neither and the dither checkerboard, which is one cell
 * wide, comes out striped.
 */
export type Cell = {
  /** side of one cell in CSS pixels */
  css: number
  width: number
  height: number
  dpr: number
  pixelated: boolean
}

function measure(pixel: number): Cell {
  const w = window.innerWidth
  const h = window.innerHeight
  const ratio = window.devicePixelRatio || 1
  if (pixel <= 1) return { css: 1, width: w, height: h, dpr: Math.min(ratio, 1.6), pixelated: false }

  // the same cell that reads as texture on a monitor reads as rubble on a phone
  const want = Math.min(w, h) < 520 ? pixel * 0.64 : pixel
  const css = Math.max(1, Math.round(want * ratio)) / ratio
  return {
    css,
    width: Math.ceil(w / css) * css,
    height: Math.ceil(h / css) * css,
    // the hair over is so that flooring the buffer size cannot lose a column
    dpr: (1 / css) * (1 + 1e-6),
    pixelated: true,
  }
}

export function useCell(): Cell {
  const pixel = useGraph((s) => PIXEL_GRADES[s.pixelGrade].pixel)
  const [cell, setCell] = useState(() => measure(pixel))
  useEffect(() => {
    const update = () => setCell(measure(pixel))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [pixel])
  return cell
}
