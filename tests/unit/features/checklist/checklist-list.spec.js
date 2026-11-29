import { HttpResponse } from 'msw'
import { beforeEach, describe, expect, test } from 'vitest'

import { ChecklistList } from '@/features/checklist'
import { vPaginatedChecklistList } from '@/api/valibot.gen'

import { fixtureFor, itemSchemaOf, paginated } from '../../helpers/schema-fixture.js'
import { installApiSeam, noContent, settle } from '../../support/api-seam/index.js'
import { checklistRoutes } from '../../support/checklist-routes.js'
import { mountListView, toasts } from '../../support/form-harness.js'
import { rowTexts, serverError } from '../../support/list-harness.js'
import { modal } from '../../support/modal.js'

const api = installApiSeam()

const ITEM = itemSchemaOf(vPaginatedChecklistList)

const CHECKLISTS = paginated([
  fixtureFor(ITEM, {id: 3, name: 'Delivery'}),
  fixtureFor(ITEM, {id: 4, name: 'Pick-up'}),
])

async function mountChecklists() {
  const wrapper = await mountListView(ChecklistList, {deep: true, routes: checklistRoutes})
  await settle()
  return wrapper
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  api.get('/api/checklist/checklist/', CHECKLISTS)
  api.delete('/api/checklist/checklist/{id}/', noContent)
})

describe('ChecklistList', () => {
  test('the initial load sends the page and the page size, and nothing else', async () => {
    await mountChecklists()

    expect(api.requests().at(-1)).toMatchObject({
      path: '/api/checklist/checklist/',
      query: {page: '1', page_size: '20'},
    })
  })

  test('shows a row for every checklist the backend returned', async () => {
    const wrapper = await mountChecklists()

    expect(rowTexts(wrapper)).toHaveLength(2)
    expect(rowTexts(wrapper)[0]).toContain('Delivery')
    expect(rowTexts(wrapper)[1]).toContain('Pick-up')
  })

  // The endpoint declares neither `q` nor `ordering`, so a control for either
  // would send a parameter the API ignores.
  test('offers no search and no sorting', async () => {
    const wrapper = await mountChecklists()

    expect(wrapper.find('button[title="Search"]').exists()).toBe(false)
    expect(wrapper.find('th[aria-label="Sort by name"]').exists()).toBe(false)
  })

  test('links to the add form', async () => {
    const wrapper = await mountChecklists()

    expect(wrapper.get('a.btn').attributes('href')).toBe('/settings/checklists/form')
  })

  test('the name links to that checklist\'s edit form', async () => {
    const wrapper = await mountChecklists()

    const name = wrapper.findAll('tbody tr')[1].get('td a')
    expect(name.text()).toBe('Pick-up')
    expect(name.attributes('href')).toBe('/settings/checklists/form/4')
  })

  // A tenant without branches reaches the screens under /customers; the links
  // must keep it there, or the settings sidebar it never has takes over.
  test('under /customers, the add and edit links stay under /customers', async () => {
    const wrapper = await mountListView(ChecklistList, {deep: true, routes: checklistRoutes, props: {section: 'customers'}})
    await settle()

    expect(wrapper.get('a.btn').attributes('href')).toBe('/customers/checklists/form')
    const row = wrapper.findAll('tbody tr')[1]
    expect(row.get('td a').attributes('href')).toBe('/customers/checklists/form/4')
    const hrefs = row.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs.filter((href) => href?.startsWith('/settings'))).toEqual([])
  })

  test('tells the user when the list cannot be loaded', async () => {
    api.get('/api/checklist/checklist/', serverError)

    await mountChecklists()

    expect(toasts().map((toast) => toast.body)).toContain('Error loading checklists')
  })

  test('deletes through the confirmation modal and refetches', async () => {
    const wrapper = await mountChecklists()

    await wrapper.get('button[title="Delete"]').trigger('click')
    await settle()
    expect(api.requests().filter((sent) => sent.method === 'delete')).toEqual([])

    modal('delete-checklist-modal').ok()
    await settle()

    expect(api.requests().find((sent) => sent.method === 'delete')).toMatchObject({
      path: '/api/checklist/checklist/3/',
    })
    expect(toasts().map((toast) => toast.body)).toContain('Checklist has been deleted')
    expect(api.requests().filter((sent) => sent.method === 'get').length).toBeGreaterThan(1)
  })

  test('marks an archived checklist, and only that one', async () => {
    api.get('/api/checklist/checklist/', paginated([
      fixtureFor(ITEM, {id: 3, name: 'Delivery', archived: false}),
      fixtureFor(ITEM, {id: 4, name: 'Old delivery', archived: true}),
    ]))

    const wrapper = await mountChecklists()

    const rows = wrapper.findAll('tbody tr')
    expect(rows[0].find('.archived').exists()).toBe(false)
    expect(rows[1].get('.archived').text()).toBe('Archived')
  })

  // The API refuses to delete a checklist with finished records.
  test('tells the user to archive a checklist that is in use', async () => {
    api.delete('/api/checklist/checklist/{id}/', () => HttpResponse.json(
      {detail: 'This checklist has finished records. Archive it instead.'}, {status: 400}))
    const wrapper = await mountChecklists()

    await wrapper.get('button[title="Delete"]').trigger('click')
    await settle()
    modal('delete-checklist-modal').ok()
    await settle()

    expect(toasts().map((toast) => toast.body)).toEqual([
      'This checklist is in use and cannot be deleted. Archive it instead.',
    ])
  })
})
