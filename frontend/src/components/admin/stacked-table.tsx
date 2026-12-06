import type { ComponentProps, ReactNode } from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

// Admin tables that become stacked rows below `md` (contracts/routes.md "Accessibility and layout"):
// one markup, and each cell shows its column name on phones.

interface StackedTableProps {
  label: string
  columns: readonly string[]
  /** Columns whose header is for screen readers only (e.g. an image or actions column). */
  hiddenHeaders?: readonly string[]
  children: ReactNode
}

export function StackedTable({ label, columns, hiddenHeaders = [], children }: Readonly<StackedTableProps>) {
  return (
    <Table aria-label={label} className="block md:table">
      <TableHeader className="hidden md:table-header-group">
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column}>{hiddenHeaders.includes(column) ? <span className="sr-only">{column}</span> : column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="block md:table-row-group">{children}</TableBody>
    </Table>
  )
}

export function StackedRow(props: ComponentProps<typeof TableRow>) {
  return <TableRow className="flex flex-col border-b py-3 md:table-row md:py-0" {...props} />
}

export function StackedCell({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <TableCell
      data-label={label}
      className="flex gap-2 px-0 py-1 whitespace-normal before:w-24 before:shrink-0 before:text-muted-foreground before:content-[attr(data-label)] md:table-cell md:px-2 md:py-2 md:before:content-none"
    >
      {children}
    </TableCell>
  )
}
