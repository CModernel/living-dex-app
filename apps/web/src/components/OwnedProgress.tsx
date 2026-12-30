import type { OwnedProgress as Progress } from '@living-dex/business-logic'

// Progress bar for the active collection (3.8 #21). Pure presentation. With "Count evolution family" on (3.104) the ones
// got from a relative are a second, amber part: the main numbers stay what is really owned.
function OwnedProgress({ progress }: { progress: Progress }) {
  const { covered, percentWithFamily } = progress
  const withFamily = covered !== undefined && percentWithFamily !== undefined
  return (
    <div className="mb-1 pb-1">
      {/* The key makes a new row when the numbers change: updating this one while the bar also moves (a new tier takes the
          plan away) left Safari on the iPhone painting only the old width, "+2 via famil". */}
      <div key={`${progress.owned}/${progress.total}+${covered}`} className="mb-1.5 flex justify-between px-1 pt-1 text-xs text-muted">
        <span>
          {progress.owned} / {progress.total} owned
          {withFamily && <span className="text-amber-700 dark:text-amber-400"> · +{covered} via family</span>}
        </span>
        <span>
          {progress.percent}%{withFamily && <span className="text-amber-700 dark:text-amber-400"> · {percentWithFamily}% with family</span>}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Owned progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-valuetext={withFamily ? `${progress.percent}% owned, ${percentWithFamily}% with family` : undefined}
        className="flex h-2 overflow-hidden rounded-full bg-border"
      >
        <div className="h-full bg-brand" style={{ width: `${progress.percent}%` }} />
        {withFamily && <div className="h-full bg-amber-400" style={{ width: `${percentWithFamily - progress.percent}%` }} />}
      </div>
    </div>
  )
}

export default OwnedProgress
