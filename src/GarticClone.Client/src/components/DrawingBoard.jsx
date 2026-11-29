import { useEffect, useRef, useState } from 'react'
import {
  DrawOp, PALETTE, CANVAS_W, CANVAS_H,
  encodeStrokeStart, encodeStrokeDeltas, encodeStrokeEnd,
} from '../net/drawProtocol.js'
import { StrokeEncoder } from '../net/strokeEncoder.js'
import { DrawRenderer } from '../net/drawRenderer.js'

const TICK_MS = 33 // ~30 Hz batching

/** Interactive canvas for the current Drawing step. Strokes are sent live as start / delta batches / end. */
export default function DrawingBoard({ game, chainId, step, disabled }) {
  const canvasRef = useRef(null)
  const rendererRef = useRef(null)
  const encRef = useRef(new StrokeEncoder())
  const drawingRef = useRef(false)
  const timerRef = useRef(null)
  const appliedRef = useRef(0)
  const [color, setColor] = useState(0)
  const [thickness, setThickness] = useState(4)

  // Own strokes are drawn locally; this only applies journal entries that came back from the server
  // (after a reload or reconnect), so they are drawn over whatever is already on the canvas.
  useEffect(() => {
    const r = new DrawRenderer(canvasRef.current.getContext('2d'))
    rendererRef.current = r
    appliedRef.current = 0
    const apply = () => {
      for (const m of game.store.messages(chainId, step)) {
        if (m.seq > appliedRef.current) { r.apply(m); appliedRef.current = m.seq }
      }
    }
    apply()
    return game.store.subscribe(chainId, step, apply)
  }, [game, chainId, step])

  useEffect(() => () => clearInterval(timerRef.current), [])

  const flush = () => {
    for (const b of encRef.current.flush()) game.sendDraw(DrawOp.STROKE_DELTAS, encodeStrokeDeltas(b))
  }

  const pos = (ev) => {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    return [((ev.clientX - r.left) * c.width) / r.width, ((ev.clientY - r.top) * c.height) / r.height]
  }

  const onDown = (e) => {
    if (disabled || e.button !== 0) return
    canvasRef.current.setPointerCapture(e.pointerId)
    const [x, y] = pos(e.nativeEvent)
    const start = encRef.current.begin(x, y, color, thickness)
    rendererRef.current.setStyle(start.strokeId, color, thickness)
    rendererRef.current.drawDot(start.strokeId, start.x, start.y)
    game.sendDraw(DrawOp.STROKE_START, encodeStrokeStart(start))
    drawingRef.current = true
    timerRef.current = setInterval(flush, TICK_MS)
  }

  const onMove = (e) => {
    if (!drawingRef.current) return
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? []
    const evs = coalesced.length ? coalesced : [e.nativeEvent]
    const enc = encRef.current
    for (const ev of evs) {
      const [x, y] = pos(ev)
      const { fromX, fromY, steps } = enc.addPoint(x, y)
      rendererRef.current.drawSteps(enc.strokeId, fromX, fromY, steps)
    }
  }

  const onUp = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    clearInterval(timerRef.current)
    flush()
    game.sendDraw(DrawOp.STROKE_END, encodeStrokeEnd(encRef.current.strokeId))
  }

  const clear = () => {
    if (disabled) return
    rendererRef.current.apply({ type: 'clear' })
    game.sendDraw(DrawOp.CANVAS_CLEAR)
  }

  return (
    <div>
      <div className="toolbar">
        {PALETTE.map((c, i) => (
          <button key={c} className={'swatch' + (i === color ? ' on' : '')} style={{ background: c }}
            onClick={() => setColor(i)} aria-label={`color ${i + 1}`} />
        ))}
        <input type="range" min="1" max="24" value={thickness} onChange={(e) => setThickness(+e.target.value)} />
        <button onClick={clear} disabled={disabled}>Clear</button>
      </div>
      <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="board"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
    </div>
  )
}
