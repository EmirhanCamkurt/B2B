import { useEffect, useRef } from 'react'
import { CANVAS_W, CANVAS_H } from '../net/drawProtocol.js'
import { replay } from '../net/drawRenderer.js'

/** Read-only view of a finished drawing, rebuilt from the stroke store. Fetches it if pieces are missing. */
export default function StrokeView({ game, chainId, step, lastSeq }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d')
    const redraw = () => replay(ctx, game.store.messages(chainId, step))
    redraw()
    game.ensureDrawing(chainId, step, lastSeq)
    return game.store.subscribe(chainId, step, redraw)
  }, [game, chainId, step, lastSeq])

  return <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="stroke-view" />
}
