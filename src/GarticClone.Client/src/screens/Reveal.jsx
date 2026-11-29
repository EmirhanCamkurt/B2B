import { useState } from 'react'
import StrokeView from '../components/StrokeView.jsx'

function StepCard({ game, chainId, s }) {
  let body
  if (s.kind === 'Drawing') {
    body = s.carriedForward || s.lastSeq === 0
      ? <p className="muted">(no drawing)</p>
      : <StrokeView game={game} chainId={chainId} step={s.step} lastSeq={s.lastSeq} />
  } else if (s.text) {
    body = <p className="bubble">{s.text}</p>
  } else {
    body = <p className="muted">(no input)</p>
  }
  return (
    <div className="step">
      <div className="step-author">
        {s.authorName} · {s.kind === 'Prompting' ? 'prompt' : s.kind === 'Drawing' ? 'drawing' : 'guess'}
        {s.carriedForward && s.step === 0 && s.text ? ' (default prompt)' : ''}
      </div>
      {body}
    </div>
  )
}

export default function Reveal({ game, state }) {
  const [selected, setSelected] = useState(0)
  const result = state.result
  const me = state.players.find((p) => p.playerId === state.playerId)
  if (!result) return <div className="card"><p className="muted">Loading results…</p></div>
  const chain = result.chains[Math.min(selected, result.chains.length - 1)]
  return (
    <div className="card wide">
      <h2>Reveal</h2>
      <div className="tabs">
        {result.chains.map((c, i) => (
          <button key={c.chainId} className={i === selected ? 'on' : ''} onClick={() => setSelected(i)}>
            {c.steps[0]?.authorName ?? `Chain ${c.chainId}`}’s chain
          </button>
        ))}
      </div>
      {chain.steps.map((s) => <StepCard key={`${chain.chainId}-${s.step}`} game={game} chainId={chain.chainId} s={s} />)}
      <div className="row">
        {me?.isHost
          ? <button onClick={() => game.startGame()}>Play again</button>
          : <p className="muted">Waiting for the host to start a new game…</p>}
        <button className="link" onClick={() => game.leaveRoom()}>Leave</button>
      </div>
    </div>
  )
}
