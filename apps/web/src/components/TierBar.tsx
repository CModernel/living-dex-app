/** A progress bar in the color of the nearest `tierColors`. */
function TierBar({ label, percent, className = '' }: { label: string; percent: number; className?: string }) {
  return (
    <span role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className={`block h-1.5 overflow-hidden rounded-full bg-border ${className}`}>
      <span className="block h-full rounded-full bg-(--tier)" style={{ width: `${percent}%` }} />
    </span>
  )
}

export default TierBar
