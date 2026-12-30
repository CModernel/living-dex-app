import ToolbarMenu from './ToolbarMenu'

type HideableColumn = {
  id: string
  label: string
  isVisible: boolean
  toggle: () => void
}

function ColumnVisibilityMenu({
  columns,
  onReset,
  open,
  onOpenChange,
}: {
  columns: HideableColumn[]
  onReset?: () => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <ToolbarMenu label="Columns" open={open} onOpenChange={onOpenChange}>
      {columns.map((column) => (
        <label
          key={column.id}
          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm whitespace-nowrap hover:bg-border/30"
        >
          <input type="checkbox" checked={column.isVisible} onChange={column.toggle} className="cursor-pointer" />
          {column.label}
        </label>
      ))}
      {onReset && (
        <button type="button" onClick={onReset} className="btn btn-sm btn-ghost mt-1 justify-start">
          Reset columns
        </button>
      )}
    </ToolbarMenu>
  )
}

export default ColumnVisibilityMenu
