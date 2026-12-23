/**
 * The drawing buffer is thrown away the moment a frame is handed to the screen,
 * so a picture can only be taken from inside the frame that drew it. Whoever
 * wants one leaves a request here and the scene answers it after its last pass.
 */
type Shot = (canvas: HTMLCanvasElement) => void

const waiting: Shot[] = []

export function nextFrame(take: Shot) {
  waiting.push(take)
}

export function develop(canvas: HTMLCanvasElement) {
  while (waiting.length > 0) waiting.shift()!(canvas)
}
