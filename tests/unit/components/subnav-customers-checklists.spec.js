import { beforeEach, describe, expect, test, vi } from 'vitest'

import SubNav from '@/components/SubNav.vue'
import customerRoutes from '@/router/customer'

import { settle } from '../support/api-seam/index.js'
import { mountForm } from '../support/form-harness.js'

const modules = vi.hoisted(() => ({ granted: new Set() }))

vi.mock('@/utils', async (importOriginal) => ({
  ...(await importOriginal()),
  hasAccessToModule: (module) => modules.granted.has(module),
}))

/**
 * A tenant without branches has no settings sidebar, so the customers subnav
 * links the checklist screens, next to the equipment. A tenant with branches
 * has them in its settings sidebar and does not get them twice.
 */
async function mountAt(path, { hasBranches = false, isPlanning = true, isAdmin = false } = {}) {
  const wrapper = mountForm(SubNav, {
    deep: true,
    props: { section: 'customers' },
    routes: customerRoutes,
    main: { getMemberHasBranches: hasBranches },
    auth: { isCustomer: false, isPlanning, isAdmin },
  })
  await wrapper.vm.$router.push(path)
  await settle()
  return wrapper
}

function checklistsLink(wrapper) {
  return wrapper.findAll('a.nav-link').find((link) => link.text() === 'Checklists')
}

beforeEach(() => {
  modules.granted = new Set(['customers', 'checklist'])
})

describe('SubNav (customers section) checklists', () => {
  test('links the checklists under /customers, after Facility', async () => {
    const wrapper = await mountAt('/customers/equipment/technical')

    expect(checklistsLink(wrapper).attributes('href')).toBe('/customers/checklists')
    const labels = wrapper.findAll('a.nav-link').map((link) => link.text())
    expect(labels.indexOf('Checklists')).toBe(labels.indexOf('Facility') + 1)
  })

  test.each([
    '/customers/checklists',
    '/customers/checklists/form',
    '/customers/checklists/form/4',
  ])('%s lights Checklists alone', async (path) => {
    const wrapper = await mountAt(path)

    expect(wrapper.findAll('a.nav-link.active').map((link) => link.text())).toEqual(['Checklists'])
  })

  test('an admin sees it too', async () => {
    const wrapper = await mountAt('/customers/checklists', { isPlanning: false, isAdmin: true })

    expect(checklistsLink(wrapper)).toBeDefined()
  })

  test('not without the checklist module', async () => {
    modules.granted.delete('checklist')
    const wrapper = await mountAt('/customers/equipment/technical')

    expect(checklistsLink(wrapper)).toBeUndefined()
  })

  test('not for a tenant with branches', async () => {
    const wrapper = await mountAt('/customers/equipment/technical', { hasBranches: true })

    expect(checklistsLink(wrapper)).toBeUndefined()
  })

  test('not for a user who is neither planner nor admin', async () => {
    const wrapper = await mountAt('/customers/equipment/technical', { isPlanning: false })

    expect(checklistsLink(wrapper)).toBeUndefined()
  })
})
