import StrokeView from '../components/StrokeView.jsx'
import DrawingBoard from '../components/DrawingBoard.jsx'
import Countdown from '../components/Countdown.jsx'

export default function DrawStep({ game, state }) {
  const a = state.assignment
  if (!a) return <div className="card"><p className="muted">Loading your task…</p></div>
  const input = a.input
  return (
    <div className="card wide">
      <div className="step-head">
        <h2>Draw</h2>
        <Countdown deadlineAt={state.deadlineAt} />
      </div>
      {input.type === 'text' && <p className="bubble">{input.text}</p>}
      {input.type === 'none' && <p className="bubble">Draw anything you like!</p>}
      {input.type === 'strokes' && (
        <>
          <p className="muted">Nobody guessed the last drawing. Redraw it:</p>
          <StrokeView game={game} chainId={a.chainId} step={input.sourceStep} lastSeq={input.lastSeq} />
        </>
      )}
      {!state.streamingEnabled && <p className="warn">Strokes are not shared with the server yet (no drawing module).</p>}
      <DrawingBoard game={game} chainId={a.chainId} step={a.step} disabled={state.submitted} />
      <button onClick={() => game.submit('')}>Done</button>
    </div>
  )
}
