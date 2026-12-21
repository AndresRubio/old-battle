import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { NumberInput } from './NumberInput'

let container: HTMLDivElement
let root: Root
let stored: number

function Field({ max }: { max?: number }) {
  const [value, setValue] = useState(20)
  stored = value
  return <NumberInput min={1} max={max} value={value} onChange={setValue} />
}

function mount(max?: number) {
  root = createRoot(container)
  act(() => root.render(<Field max={max} />))
}

const input = () => container.querySelector('input')!

function type(text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), text)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('NumberInput', () => {
  it('can be cleared and retyped without the old digits coming back', () => {
    mount()
    type('')
    expect(input().value).toBe('')
    expect(stored).toBe(20)
    type('30')
    expect(stored).toBe(30)
  })

  it('stores whole numbers only and shows the stored one on leaving', () => {
    mount()
    type('12.5')
    expect(stored).toBe(12)
    act(() => input().dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(input().value).toBe('12')
  })

  it('ignores a number below the minimum and caps one above the maximum', () => {
    mount(40)
    type('0')
    expect(stored).toBe(20)
    type('99')
    expect(stored).toBe(40)
    expect(input().value).toBe('40')
  })
})
