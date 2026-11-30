import { HttpResponse } from 'msw'
import { beforeEach, describe, expect, test } from 'vitest'

import { ChecklistForm } from '@/features/checklist'
import { vChecklist, vChecklistQuestion } from '@/api/valibot.gen'

import { fixtureFor, paginated } from '../../helpers/schema-fixture.js'
import { installApiSeam, noContent, settle } from '../../support/api-seam/index.js'
import { checklistRoutes } from '../../support/checklist-routes.js'
import { createTestQueryClient, mountForm, routerGo, toasts } from '../../support/form-harness.js'
import { serverError } from '../../support/list-harness.js'

const api = installApiSeam()

// As the API sends every checklist: all four fields present.
const CHECKLIST = fixtureFor(vChecklist, {id: 3, name: 'Delivery', norm: '', validity_months: null, archived: false})

function question(id, checklist, text) {
  return fixtureFor(vChecklistQuestion, {id, checklist, question: text})
}

// In the checklist's own order (sequence, then id), as the endpoint answers.
const QUESTIONS = paginated([
  question(11, 3, 'Is the power connected?'),
  question(12, 3, 'Is the stand level?'),
])

let nextQuestionId

beforeEach(() => {
  nextQuestionId = 100
  api.get('/api/checklist/checklist/{id}/', CHECKLIST)
  api.post('/api/checklist/checklist/', CHECKLIST)
  api.patch('/api/checklist/checklist/{id}/', CHECKLIST)
  api.get('/api/checklist/checklist-question/', QUESTIONS)
  api.post('/api/checklist/checklist-question/', ({ body }) =>
    question(nextQuestionId++, body.checklist, body.question))
  // A PATCH that moves a question carries only its sequence.
  api.patch('/api/checklist/checklist-question/{id}/', ({ params, body }) =>
    question(Number(params.id), 3, body.question ?? 'Unchanged'))
  api.delete('/api/checklist/checklist-question/{id}/', noContent)
})

async function mountChecklistForm(props = {}) {
  const wrapper = mountForm(ChecklistForm, {deep: true, routes: checklistRoutes, props})
  await settle()
  return wrapper
}

async function type(wrapper, selector, value) {
  const field = wrapper.get(selector)
  await field.setValue(value)
  await field.trigger('change')
}

async function addQuestion(wrapper, text) {
  await wrapper.get('.add-question').trigger('click')
  const index = wrapper.findAll('.checklist-question').length - 1
  if (text !== undefined) await type(wrapper, `#checklist_question-${index}`, text)
}

async function submit(wrapper) {
  await wrapper.get('.modal-footer .btn-primary').trigger('click')
  await settle()
  await wrapper.vm.$nextTick()
}

function questionTexts(wrapper) {
  return wrapper.findAll('.checklist-question input').map((input) => input.element.value)
}

function shownErrors(wrapper) {
  return wrapper.findAll('.invalid-feedback.d-block').map((node) => node.text())
}

function sent(method) {
  return api.requests().filter((request) => request.method === method)
}

describe('ChecklistForm, creating a checklist', () => {
  test('opens on an empty form headed New checklist, and reads nothing', async () => {
    const wrapper = await mountChecklistForm()

    expect(wrapper.text()).toContain('New checklist')
    expect(wrapper.get('#checklist_name').element.value).toBe('')
    expect(questionTexts(wrapper)).toEqual([])
    expect(sent('get')).toEqual([])
  })

  test('creates the checklist, then its questions against the id it got', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, 'Is the stand level?')
    await addQuestion(wrapper, 'Is the power connected?')
    await submit(wrapper)

    expect(sent('post').map(({ path, body }) => ({path, body}))).toEqual([
      {path: '/api/checklist/checklist/', body: {name: 'Delivery', norm: '', validity_months: null, archived: false}},
      {path: '/api/checklist/checklist-question/', body: {checklist: 3, question: 'Is the stand level?'}},
      {path: '/api/checklist/checklist-question/', body: {checklist: 3, question: 'Is the power connected?'}},
    ])
    expect(toasts().map((toast) => toast.body)).toContain('Checklist has been created')
    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('refuses a checklist with no name, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await addQuestion(wrapper, 'Is the stand level?')
    await submit(wrapper)

    expect(shownErrors(wrapper)).toContain('Please enter a name')
    expect(sent('post')).toEqual([])
    expect(routerGo()).not.toHaveBeenCalled()
  })

  test('refuses a question left blank, spaces included, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, '   ')
    await submit(wrapper)

    expect(shownErrors(wrapper)).toContain('Please enter a question')
    expect(sent('post')).toEqual([])
    expect(routerGo()).not.toHaveBeenCalled()
  })

  test('a removed question is not sent', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, 'Dropped')
    await addQuestion(wrapper, 'Kept')
    await wrapper.findAll('.remove-question')[0].trigger('click')
    await submit(wrapper)

    expect(sent('post').map((request) => request.body)).toEqual([
      {name: 'Delivery', norm: '', validity_months: null, archived: false},
      {checklist: 3, question: 'Kept'},
    ])
    expect(sent('delete')).toEqual([])
  })

  test('a retry after a failed question updates the checklist instead of creating a second one', async () => {
    api.post('/api/checklist/checklist-question/', serverError)
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, 'Is the stand level?')
    await submit(wrapper)

    expect(toasts().map((toast) => toast.body)).toContain('Error creating checklist')
    expect(routerGo()).not.toHaveBeenCalled()

    api.post('/api/checklist/checklist-question/', ({ body }) => question(100, body.checklist, body.question))
    await submit(wrapper)

    expect(sent('post').filter((request) => request.path === '/api/checklist/checklist/')).toHaveLength(1)
    expect(sent('patch').map((request) => request.path)).toEqual(['/api/checklist/checklist/3/'])
    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('sends the norm, the validity in months and the archived flag', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Lift inspection')
    await type(wrapper, '#checklist_norm', 'NEN-EN 81-20')
    await type(wrapper, '#checklist_validity_months', '12')
    await wrapper.get('#checklist_archived').setValue(true)
    await submit(wrapper)

    expect(sent('post')[0]).toMatchObject({
      path: '/api/checklist/checklist/',
      body: {name: 'Lift inspection', norm: 'NEN-EN 81-20', validity_months: 12, archived: true},
    })
  })

  test('refuses a validity above 120 months, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Lift inspection')
    await type(wrapper, '#checklist_validity_months', '121')
    await submit(wrapper)

    expect(shownErrors(wrapper)).toContain('Please enter a value of at most 120')
    expect(sent('post')).toEqual([])
  })

  test('refuses a validity that is not a whole number, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Lift inspection')
    await type(wrapper, '#checklist_validity_months', '1.5')
    await submit(wrapper)

    expect(shownErrors(wrapper)).toContain('Please enter a whole number')
    expect(sent('post')).toEqual([])
  })

  test('a retry after a failed second question posts only that question again', async () => {
    let posted = 0
    api.post('/api/checklist/checklist-question/', ({ body }) => {
      posted += 1
      return posted === 2 ? serverError() : question(100 + posted, body.checklist, body.question)
    })
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, 'First')
    await addQuestion(wrapper, 'Second')
    await submit(wrapper)

    expect(routerGo()).not.toHaveBeenCalled()

    await submit(wrapper)

    expect(sent('post').filter((request) => request.path === '/api/checklist/checklist-question/')
      .map((request) => request.body.question)).toEqual(['First', 'Second', 'Second'])
    expect(sent('patch').filter((request) => request.path.startsWith('/api/checklist/checklist-question/'))).toEqual([])
    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('refuses a validity of 0 months, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Lift inspection')
    await type(wrapper, '#checklist_validity_months', '0')
    await submit(wrapper)

    expect(wrapper.get('#checklist_validity_months-feedback').text()).toBe('Please enter a value of at least 1')
    expect(sent('post')).toEqual([])
  })

  test('refuses a norm longer than 80 characters, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Lift inspection')
    await type(wrapper, '#checklist_norm', 'N'.repeat(81))
    await submit(wrapper)

    expect(shownErrors(wrapper)).toContain('Please use at most 80 characters')
    expect(sent('post')).toEqual([])
  })
})

describe('ChecklistForm, editing a checklist', () => {
  test('opens on the checklist and its questions, in the order the API gives them', async () => {
    const wrapper = await mountChecklistForm({pk: 3})

    expect(wrapper.text()).toContain('Edit checklist')
    expect(wrapper.get('#checklist_name').element.value).toBe('Delivery')
    expect(questionTexts(wrapper)).toEqual(['Is the power connected?', 'Is the stand level?'])
  })

  // The whole checklist rather than the API's default page of 20, and only
  // this checklist's.
  test('asks for every question of this checklist, not just the first page', async () => {
    await mountChecklistForm({pk: 3})

    const questions = sent('get').find((request) => request.path === '/api/checklist/checklist-question/')
    expect(questions.query).toEqual({checklist: '3', page: '1', page_size: '1000'})
  })

  test('writes only the questions that changed: one edited, one removed, one added', async () => {
    const wrapper = await mountChecklistForm({pk: 3})

    await type(wrapper, '#checklist_question-1', 'Is the stand level and secured?')
    await wrapper.findAll('.remove-question')[0].trigger('click')
    await addQuestion(wrapper, 'Are the lights on?')
    await submit(wrapper)

    expect(sent('patch').map(({ path, body }) => ({path, body}))).toEqual([
      {path: '/api/checklist/checklist/3/', body: {name: 'Delivery', norm: '', validity_months: null, archived: false}},
      {path: '/api/checklist/checklist-question/12/', body: {question: 'Is the stand level and secured?'}},
    ])
    expect(sent('post').map(({ path, body }) => ({path, body}))).toEqual([
      {path: '/api/checklist/checklist-question/', body: {checklist: 3, question: 'Are the lights on?'}},
    ])
    expect(sent('delete').map((request) => request.path)).toEqual(['/api/checklist/checklist-question/11/'])
    expect(toasts().map((toast) => toast.body)).toContain('Checklist has been updated')
    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('a retry after a failed delete sends only the delete that failed', async () => {
    api.delete('/api/checklist/checklist-question/{id}/', ({ params }) =>
      params.id === '12' ? serverError() : noContent())
    const wrapper = await mountChecklistForm({pk: 3})

    await wrapper.findAll('.remove-question')[0].trigger('click')
    await wrapper.findAll('.remove-question')[0].trigger('click')
    await submit(wrapper)

    expect(sent('delete').map((request) => request.path)).toEqual([
      '/api/checklist/checklist-question/11/',
      '/api/checklist/checklist-question/12/',
    ])
    expect(toasts().map((toast) => toast.body)).toContain('Error updating checklist')
    expect(routerGo()).not.toHaveBeenCalled()

    api.delete('/api/checklist/checklist-question/{id}/', noContent)
    await submit(wrapper)

    expect(sent('delete').map((request) => request.path).slice(2)).toEqual(['/api/checklist/checklist-question/12/'])
    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('a delete the API answers with 404 counts as done', async () => {
    api.delete('/api/checklist/checklist-question/{id}/', () =>
      new HttpResponse(JSON.stringify({detail: 'Not found.'}), {status: 404, headers: {'Content-Type': 'application/json'}}))
    const wrapper = await mountChecklistForm({pk: 3})

    await wrapper.findAll('.remove-question')[0].trigger('click')
    await submit(wrapper)

    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('leaves untouched questions alone', async () => {
    const wrapper = await mountChecklistForm({pk: 3})

    await type(wrapper, '#checklist_name', 'Delivery v2')
    await submit(wrapper)

    expect(sent('patch').map((request) => request.path)).toEqual(['/api/checklist/checklist/3/'])
    expect(sent('post')).toEqual([])
    expect(sent('delete')).toEqual([])
  })

  test('tells the user when a question cannot be saved, and stays on the form', async () => {
    api.patch('/api/checklist/checklist-question/{id}/', serverError)
    const wrapper = await mountChecklistForm({pk: 3})

    await type(wrapper, '#checklist_question-0', 'Changed')
    await submit(wrapper)

    expect(toasts().map((toast) => toast.body)).toContain('Error updating checklist')
    expect(routerGo()).not.toHaveBeenCalled()
    expect(questionTexts(wrapper)).toEqual(['Changed', 'Is the stand level?'])
  })

  // A refetch (a window focus, another screen's write) must not replace what
  // the user has typed since the form opened.
  test('keeps an unsaved edit when the questions are fetched again', async () => {
    const queryClient = createTestQueryClient()
    const wrapper = mountForm(ChecklistForm, {deep: true, routes: checklistRoutes, props: {pk: 3}, queryClient})
    await settle()

    await type(wrapper, '#checklist_question-0', 'Typed, not saved')
    // A different answer: an identical one is the same object to the query
    // cache, and would not reach the form at all.
    api.get('/api/checklist/checklist-question/', paginated([...QUESTIONS.results, question(30, 3, 'Added elsewhere')]))
    await queryClient.invalidateQueries()
    await settle()

    expect(sent('get').filter((request) => request.path === '/api/checklist/checklist-question/')).toHaveLength(2)
    expect(questionTexts(wrapper)).toEqual(['Typed, not saved', 'Is the stand level?'])
  })

  test('opens on the stored norm, validity and archived flag, and sends an emptied validity as null', async () => {
    api.get('/api/checklist/checklist/{id}/', fixtureFor(vChecklist, {
      id: 3, name: 'Delivery', norm: 'NEN 2767', validity_months: 12, archived: false,
    }))
    const wrapper = await mountChecklistForm({pk: 3})

    expect(wrapper.get('#checklist_norm').element.value).toBe('NEN 2767')
    expect(wrapper.get('#checklist_validity_months').element.value).toBe('12')
    expect(wrapper.get('#checklist_archived').element.checked).toBe(false)

    await type(wrapper, '#checklist_validity_months', '')
    await wrapper.get('#checklist_archived').setValue(true)
    await submit(wrapper)

    expect(sent('patch')[0]).toMatchObject({
      path: '/api/checklist/checklist/3/',
      body: {name: 'Delivery', norm: 'NEN 2767', validity_months: null, archived: true},
    })
  })

  test('a retry after a failed second question update sends only the failed update again', async () => {
    let attempts = 0
    api.patch('/api/checklist/checklist-question/{id}/', ({ params, body }) => {
      if (params.id === '12') {
        attempts += 1
        if (attempts === 1) return serverError()
      }
      return question(Number(params.id), 3, body.question)
    })
    const wrapper = await mountChecklistForm({pk: 3})

    await type(wrapper, '#checklist_question-0', 'First, changed')
    await type(wrapper, '#checklist_question-1', 'Second, changed')
    await submit(wrapper)

    expect(routerGo()).not.toHaveBeenCalled()

    await submit(wrapper)

    expect(sent('patch').filter((request) => request.path.startsWith('/api/checklist/checklist-question/'))
      .map(({ path, body }) => ({path, body}))).toEqual([
      {path: '/api/checklist/checklist-question/11/', body: {question: 'First, changed'}},
      {path: '/api/checklist/checklist-question/12/', body: {question: 'Second, changed'}},
      {path: '/api/checklist/checklist-question/12/', body: {question: 'Second, changed'}},
    ])
    expect(routerGo()).toHaveBeenCalledWith(-1)
  })

  test('tells the user when the questions cannot be fetched', async () => {
    api.get('/api/checklist/checklist-question/', serverError)

    await mountChecklistForm({pk: 3})

    expect(toasts().map((toast) => toast.body)).toContain('Error loading questions')
  })
})

describe('ChecklistForm, the group, answer type and part of a question', () => {
  test('a new question has no group, asks for text and checks no part', async () => {
    const wrapper = await mountChecklistForm()

    await addQuestion(wrapper, 'Is the stand level?')

    expect(wrapper.get('#checklist_question_group-0').element.value).toBe('')
    expect(wrapper.get('#checklist_question_type-0').element.value).toBe('text')
    expect(wrapper.get('#checklist_question_part-0').element.value).toBe('')
  })

  test('sends them with a new question, without outer spaces', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Door inspection')
    await addQuestion(wrapper, 'Does the door close?')
    await type(wrapper, '#checklist_question_group-0', '  Door ')
    await wrapper.get('#checklist_question_type-0').setValue('result')
    await type(wrapper, '#checklist_question_part-0', ' Hinge')
    await submit(wrapper)

    expect(sent('post').map(({ path, body }) => ({path, body}))[1]).toEqual({
      path: '/api/checklist/checklist-question/',
      body: {checklist: 3, question: 'Does the door close?', group_name: 'Door', answer_type: 'result', part_name: 'Hinge'},
    })
  })

  test('opens on the stored values, and sends only the field that changed', async () => {
    api.get('/api/checklist/checklist-question/', paginated([
      fixtureFor(vChecklistQuestion, {
        id: 11, checklist: 3, question: 'Does the door close?', group_name: 'Door', answer_type: 'result', part_name: 'Hinge',
      }),
    ]))
    // The beforeEach responder echoes `question`, which this patch leaves out.
    api.patch('/api/checklist/checklist-question/{id}/', ({ params, body }) =>
      fixtureFor(vChecklistQuestion, {id: Number(params.id), checklist: 3, question: 'Does the door close?', ...body}))
    const wrapper = await mountChecklistForm({pk: 3})

    expect(wrapper.get('#checklist_question_group-0').element.value).toBe('Door')
    expect(wrapper.get('#checklist_question_type-0').element.value).toBe('result')
    expect(wrapper.get('#checklist_question_part-0').element.value).toBe('Hinge')

    await type(wrapper, '#checklist_question_part-0', 'Lock')
    await submit(wrapper)

    expect(sent('patch').map(({ path, body }) => ({path, body}))[1]).toEqual({
      path: '/api/checklist/checklist-question/11/',
      body: {part_name: 'Lock'},
    })
  })

  describe('a stored question with a group and an answer type', () => {
    beforeEach(() => {
      api.get('/api/checklist/checklist-question/', paginated([
        fixtureFor(vChecklistQuestion, {
          id: 11, checklist: 3, question: 'Does the door close?', group_name: 'Door', answer_type: 'result', part_name: '',
        }),
      ]))
      api.patch('/api/checklist/checklist-question/{id}/', ({ params, body }) =>
        fixtureFor(vChecklistQuestion, {id: Number(params.id), checklist: 3, question: 'Does the door close?', ...body}))
    })

    const questionPatches = () => sent('patch')
      .filter((request) => request.path === '/api/checklist/checklist-question/11/')
      .map((request) => request.body)

    test('a cleared group is sent as an empty group name', async () => {
      const wrapper = await mountChecklistForm({pk: 3})

      await type(wrapper, '#checklist_question_group-0', '')
      await submit(wrapper)

      expect(questionPatches()).toEqual([{group_name: ''}])
    })

    test('an answer type changed from result to text is sent', async () => {
      const wrapper = await mountChecklistForm({pk: 3})

      await wrapper.get('#checklist_question_type-0').setValue('text')
      await submit(wrapper)

      expect(questionPatches()).toEqual([{answer_type: 'text'}])
    })
  })

  test('refuses a group name longer than 60 characters, and sends nothing', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Door inspection')
    await addQuestion(wrapper, 'Does the door close?')
    await type(wrapper, '#checklist_question_group-0', 'G'.repeat(61))
    await submit(wrapper)

    expect(wrapper.get('#checklist_question_group-feedback-0').text()).toBe('Please use at most 60 characters')
    expect(wrapper.get('#checklist_question_group-0').classes()).toContain('is-invalid')
    expect(wrapper.get('#checklist_question-0').classes()).not.toContain('is-invalid')
    expect(sent('post')).toEqual([])
  })

  test('shows a too long part name under the part input, not under the question', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Door inspection')
    await addQuestion(wrapper, 'Does the door close?')
    await type(wrapper, '#checklist_question_part-0', 'P'.repeat(256))
    await submit(wrapper)

    expect(wrapper.get('#checklist_question_part-feedback-0').text()).toContain('Please use at most')
    expect(wrapper.get('#checklist_question_part-0').classes()).toContain('is-invalid')
    expect(wrapper.get('#checklist_question-0').classes()).not.toContain('is-invalid')
    expect(sent('post')).toEqual([])
  })
})

describe('ChecklistForm, cancelling', () => {
  test('goes back without sending anything', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, 'Is the stand level?')
    await wrapper.get('.modal-footer .btn-secondary').trigger('click')
    await settle()

    expect(routerGo()).toHaveBeenCalledWith(-1)
    expect(sent('post')).toEqual([])
  })
})

describe('ChecklistForm, the order of the questions', () => {
  function sequenced(...sequences) {
    return paginated(sequences.map((sequence, index) =>
      fixtureFor(vChecklistQuestion, {id: 11 + index, checklist: 3, question: `Question ${index + 1}`, sequence})))
  }

  function handles(wrapper) {
    return wrapper.findAll('.move-question')
  }

  function questionPatches() {
    return sent('patch')
      .filter(({ path }) => path.startsWith('/api/checklist/checklist-question/'))
      .map(({ path, body }) => ({path, body}))
  }

  test('the arrow keys on a handle move its question, and the handle keeps the focus', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 0, 0))
    const wrapper = await mountChecklistForm({pk: 3})
    document.body.appendChild(wrapper.element)

    await handles(wrapper)[0].trigger('keydown', {key: 'ArrowDown'})
    await wrapper.vm.$nextTick()
    expect(questionTexts(wrapper)).toEqual(['Question 2', 'Question 1', 'Question 3'])
    expect(document.activeElement).toBe(handles(wrapper)[1].element)

    await handles(wrapper)[1].trigger('keydown', {key: 'ArrowUp'})
    await handles(wrapper)[0].trigger('keydown', {key: 'ArrowUp'})
    expect(questionTexts(wrapper)).toEqual(['Question 1', 'Question 2', 'Question 3'])
    wrapper.element.remove()
  })

  test('a question dragged by its handle moves as it passes the others', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 0, 0))
    const wrapper = await mountChecklistForm({pk: 3})
    const items = () => wrapper.findAll('.checklist-question-item')

    expect(items()[0].attributes('draggable')).toBe('false')
    await handles(wrapper)[0].trigger('mousedown')
    expect(items()[0].attributes('draggable')).toBe('true')
    await items()[0].trigger('dragstart', {dataTransfer: {setData() {}}})
    await items()[1].trigger('dragover')
    await items()[2].trigger('dragover')
    await items()[2].trigger('drop')
    await items()[2].trigger('dragend')

    expect(questionTexts(wrapper)).toEqual(['Question 2', 'Question 3', 'Question 1'])
    expect(items()[2].attributes('draggable')).toBe('false')
  })

  // Escape, or letting go outside the questions, ends the drag without a drop.
  test('a drag that ends without a drop puts the questions back, and saves no order', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 1, 2))
    const wrapper = await mountChecklistForm({pk: 3})
    const items = () => wrapper.findAll('.checklist-question-item')

    await handles(wrapper)[0].trigger('mousedown')
    await items()[0].trigger('dragstart', {dataTransfer: {setData() {}}})
    await items()[1].trigger('dragover')
    await items()[2].trigger('dragover')
    expect(questionTexts(wrapper)).toEqual(['Question 2', 'Question 3', 'Question 1'])
    await items()[2].trigger('dragend')

    expect(questionTexts(wrapper)).toEqual(['Question 1', 'Question 2', 'Question 3'])
    await submit(wrapper)
    expect(questionPatches()).toEqual([])
  })

  test('a cancelled drag keeps an earlier move', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 1, 2))
    const wrapper = await mountChecklistForm({pk: 3})
    const items = () => wrapper.findAll('.checklist-question-item')

    await handles(wrapper)[0].trigger('keydown', {key: 'ArrowDown'})
    await handles(wrapper)[2].trigger('mousedown')
    await items()[2].trigger('dragstart', {dataTransfer: {setData() {}}})
    await items()[0].trigger('dragover')
    await items()[0].trigger('dragend')

    expect(questionTexts(wrapper)).toEqual(['Question 2', 'Question 1', 'Question 3'])
    await submit(wrapper)
    expect(questionPatches()).toEqual([
      {path: '/api/checklist/checklist-question/12/', body: {sequence: 0}},
      {path: '/api/checklist/checklist-question/11/', body: {sequence: 1}},
    ])
  })

  test('a drop between two questions counts as a drop', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 1, 2))
    const wrapper = await mountChecklistForm({pk: 3})
    const items = () => wrapper.findAll('.checklist-question-item')

    await handles(wrapper)[0].trigger('mousedown')
    await items()[0].trigger('dragstart', {dataTransfer: {setData() {}}})
    await items()[1].trigger('dragover')
    await wrapper.get('.checklist-questions').trigger('drop')
    await items()[1].trigger('dragend')

    expect(questionTexts(wrapper)).toEqual(['Question 2', 'Question 1', 'Question 3'])
  })

  test('after a move, saves the order as sequence 0, 1, 2, and sends only the ones that changed', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 1, 2))
    const wrapper = await mountChecklistForm({pk: 3})

    await handles(wrapper)[2].trigger('keydown', {key: 'ArrowUp'})
    await submit(wrapper)

    expect(questionPatches()).toEqual([
      {path: '/api/checklist/checklist-question/13/', body: {sequence: 1}},
      {path: '/api/checklist/checklist-question/12/', body: {sequence: 2}},
    ])
  })

  test('numbers a checklist from before the order existed on its first move', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 0, 0))
    const wrapper = await mountChecklistForm({pk: 3})

    await handles(wrapper)[0].trigger('keydown', {key: 'ArrowDown'})
    await submit(wrapper)

    expect(questionPatches()).toEqual([
      {path: '/api/checklist/checklist-question/11/', body: {sequence: 1}},
      {path: '/api/checklist/checklist-question/13/', body: {sequence: 2}},
    ])
  })

  test('a new question moved to the top is created there, and the others follow it', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(0, 1))
    const wrapper = await mountChecklistForm({pk: 3})

    await addQuestion(wrapper, 'First of all')
    await handles(wrapper)[2].trigger('keydown', {key: 'ArrowUp'})
    await handles(wrapper)[1].trigger('keydown', {key: 'ArrowUp'})
    expect(questionTexts(wrapper)).toEqual(['First of all', 'Question 1', 'Question 2'])
    await submit(wrapper)

    expect(sent('post').map(({ body }) => body)).toEqual([{checklist: 3, question: 'First of all'}])
    expect(questionPatches()).toEqual([
      {path: '/api/checklist/checklist-question/11/', body: {sequence: 1}},
      {path: '/api/checklist/checklist-question/12/', body: {sequence: 2}},
    ])
  })

  test('without a move, a new question gets the last sequence and the others are left alone', async () => {
    api.get('/api/checklist/checklist-question/', sequenced(4, 7))
    const wrapper = await mountChecklistForm({pk: 3})

    await addQuestion(wrapper, 'Are the lights on?')
    await submit(wrapper)

    expect(sent('post').map(({ body }) => body)).toEqual([{checklist: 3, question: 'Are the lights on?', sequence: 7}])
    expect(questionPatches()).toEqual([])
  })

  test('new questions on a new checklist are created in the order shown', async () => {
    const wrapper = await mountChecklistForm()

    await type(wrapper, '#checklist_name', 'Delivery')
    await addQuestion(wrapper, 'Second')
    await addQuestion(wrapper, 'First')
    await handles(wrapper)[1].trigger('keydown', {key: 'ArrowUp'})
    await submit(wrapper)

    expect(sent('post').filter(({ path }) => path.endsWith('checklist-question/')).map(({ body }) => body)).toEqual([
      {checklist: 3, question: 'First'},
      {checklist: 3, question: 'Second', sequence: 1},
    ])
  })

  test('what was typed in a question moves with it', async () => {
    const wrapper = await mountChecklistForm()

    await addQuestion(wrapper, 'Top')
    await addQuestion(wrapper, 'Bottom')
    await type(wrapper, '#checklist_question_part-1', 'Door')
    await handles(wrapper)[1].trigger('keydown', {key: 'ArrowUp'})

    expect(questionTexts(wrapper)).toEqual(['Bottom', 'Top'])
    expect(wrapper.get('#checklist_question_part-0').element.value).toBe('Door')
    expect(wrapper.get('#checklist_question_part-1').element.value).toBe('')
  })
})
