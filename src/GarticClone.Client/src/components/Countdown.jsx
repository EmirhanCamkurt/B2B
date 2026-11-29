import { useCountdown } from './useCountdown.js'

export default function Countdown({ deadlineAt }) {
  const left = useCountdown(deadlineAt)
  if (left === null) return null
  return <span className={'countdown' + (left <= 5 ? ' urgent' : '')}>{left}s</span>
}
