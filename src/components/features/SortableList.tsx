'use client'

import { useState, type ReactNode } from 'react'
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy,
} from '@dnd-kit/sortable'

type Order = { id: string; order: number }

interface SortableListProps<T extends Order> {
  items: T[]
  layout: 'groups' | 'sites'
  onReorder: (order: Order[]) => Promise<void>
  children: (item: T) => ReactNode
}

// Let dnd-kit preview the movement. Persist a single order on drop, never an
// intermediate onDragOver snapshot. The store changes only after the server confirms.
export function SortableList<T extends Order>({ items, layout, onReorder, children }: SortableListProps<T>) {
  const [pending, setPending] = useState<Order[] | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const positions = new Map(pending?.map(({ id, order }) => [id, order]))
  const position = (item: Order) => positions.get(item.id) ?? item.order
  const sorted = [...items].sort((a, b) => position(a) - position(b))

  async function drop({ active, over }: DragEndEvent) {
    if (pending || !over || active.id === over.id) return
    const from = sorted.findIndex(item => item.id === active.id)
    const to = sorted.findIndex(item => item.id === over.id)
    if (from < 0 || to < 0) return
    const next = arrayMove(sorted, from, to).map(({ id }, order) => ({ id, order }))
    setPending(next)
    try {
      await onReorder(next)
    } finally {
      setPending(null)
    }
  }

  const groups = layout === 'groups'
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
      <SortableContext items={sorted} disabled={!!pending}
        strategy={groups ? rectSortingStrategy : verticalListSortingStrategy}>
        <div aria-busy={!!pending} className={groups ? 'group-list' : 'site-grid'}>
          {sorted.map(children)}
        </div>
      </SortableContext>
    </DndContext>
  )
}
