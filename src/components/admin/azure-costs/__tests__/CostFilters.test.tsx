// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CostFilters, customRangeProblem, type CostFilterValue } from '../CostFilters'

const base: CostFilterValue = { sub: 'a', preset: 'this-month', from: '2026-12-01', to: '2026-12-14', granularity: 'daily', service: '', rg: '' }
const subs = [{ id: 'a', name: 'Visual Studio Subscription' }, { id: 'b', name: 'Other subscription' }]

function setup(onApply = vi.fn(), value = base) {
  render(<CostFilters value={value} today="2026-12-14" subscriptions={subs} services={['Azure App Service', 'Storage']} resourceGroups={['rg-gennoor-tech', 'rg-lms']} onApply={onApply} />)
  return onApply
}

describe('CostFilters', () => {
  afterEach(cleanup)

  it('shows every filter, with Apply off until something changes', () => {
    setup()
    expect(screen.getByLabelText('Subscription')).toBeTruthy()
    expect(screen.getByLabelText('Period')).toBeTruthy()
    expect(screen.getByLabelText('Service')).toBeTruthy()
    expect(screen.getByLabelText('Resource group')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Day' }).getAttribute('aria-selected')).toBe('true')
    expect((screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('sends all changes together when Apply is pressed', () => {
    const onApply = setup()
    fireEvent.change(screen.getByLabelText('Subscription'), { target: { value: 'b' } })
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'last-30' } })
    fireEvent.change(screen.getByLabelText('Service'), { target: { value: 'Storage' } })
    fireEvent.change(screen.getByLabelText('Resource group'), { target: { value: 'rg-lms' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Month' }))
    expect(onApply).not.toHaveBeenCalled()
    expect(screen.getByText(/Press Apply/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onApply).toHaveBeenCalledWith({ ...base, sub: 'b', preset: 'last-30', service: 'Storage', rg: 'rg-lms', granularity: 'monthly' })
  })

  it('shows dates only for a custom period and refuses dates in the wrong order', () => {
    const onApply = setup()
    expect(screen.queryByLabelText('From')).toBeNull()
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'custom' } })
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-10' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-01' } })
    expect(screen.getByRole('alert').textContent).toMatch(/on or before/)
    const apply = screen.getByRole('button', { name: 'Apply' }) as HTMLButtonElement
    expect(apply.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-12' } })
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.click(apply)
    expect(onApply).toHaveBeenCalledWith({ ...base, preset: 'custom', from: '2026-12-10', to: '2026-12-12' })
  })

  it('Reset puts the applied filters back', () => {
    setup()
    fireEvent.change(screen.getByLabelText('Service'), { target: { value: 'Storage' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect((screen.getByLabelText('Service') as HTMLSelectElement).value).toBe('')
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
  })

  it('hides the subscription list when there is only one', () => {
    render(<CostFilters value={base} today="2026-12-14" subscriptions={[subs[0]]} services={[]} resourceGroups={[]} onApply={() => {}} />)
    expect(screen.queryByLabelText('Subscription')).toBeNull()
  })
})

describe('customRangeProblem', () => {
  it('explains what is wrong in plain words', () => {
    expect(customRangeProblem('', '2026-12-01', '2026-12-14')).toMatch(/Choose a start date/)
    expect(customRangeProblem('2026-12-01', '2026-12-20', '2026-12-14')).toMatch(/future/)
    expect(customRangeProblem('2025-01-01', '2026-12-01', '2026-12-14')).toMatch(/one year/)
    expect(customRangeProblem('2026-12-01', '2026-12-10', '2026-12-14')).toBe('')
  })
})
