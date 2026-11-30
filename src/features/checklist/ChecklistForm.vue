<template>
  <b-overlay :show="isLoading" rounded="sm">
    <div class="container app-form">
      <b-form>
        <h2 v-if="isCreate">{{ $trans('New checklist') }}</h2>
        <h2 v-if="!isCreate">{{ $trans('Edit checklist') }}</h2>
        <b-row>
          <b-col cols="12" role="group">
            <BFormGroup
              label-size="sm"
              :label="$trans('Name')"
              label-for="checklist_name"
            >
              <BFormInput
                v-model="checklist.name"
                id="checklist_name"
                size="sm"
                autofocus
                :state="submitClicked ? !errors.name : null"
              ></BFormInput>
              <b-form-invalid-feedback
                id="checklist_name-feedback"
                :state="submitClicked ? !errors.name : null">
                {{ errors.name || PLACEHOLDERS.name() }}
              </b-form-invalid-feedback>
            </BFormGroup>
          </b-col>
        </b-row>
        <b-row>
          <b-col cols="6" role="group">
            <BFormGroup
              label-size="sm"
              :label="$trans('Norm')"
              label-for="checklist_norm"
            >
              <BFormInput
                v-model="checklist.norm"
                id="checklist_norm"
                size="sm"
                :state="submitClicked ? !errors.norm : null"
              ></BFormInput>
              <b-form-invalid-feedback
                id="checklist_norm-feedback"
                :state="submitClicked ? !errors.norm : null">
                {{ errors.norm }}
              </b-form-invalid-feedback>
            </BFormGroup>
          </b-col>
          <b-col cols="3" role="group">
            <BFormGroup
              label-size="sm"
              :label="$trans('Validity (months)')"
              label-for="checklist_validity_months"
            >
              <BFormInput
                v-model="validityMonths"
                id="checklist_validity_months"
                size="sm"
                type="number"
                :state="submitClicked ? !errors.validity_months : null"
              ></BFormInput>
              <b-form-invalid-feedback
                id="checklist_validity_months-feedback"
                :state="submitClicked ? !errors.validity_months : null">
                {{ errors.validity_months }}
              </b-form-invalid-feedback>
            </BFormGroup>
          </b-col>
          <b-col cols="3" role="group">
            <BFormGroup
              label-size="sm"
              :label="$trans('Archived')"
              label-for="checklist_archived"
            >
              <BFormCheckbox
                v-model="checklist.archived"
                id="checklist_archived"
              ></BFormCheckbox>
            </BFormGroup>
          </b-col>
        </b-row>

        <div
          class="checklist-questions section"
          @dragover="draggingIndex !== null && $event.preventDefault()"
          @drop.prevent="dropped = true"
        >
          <h6>{{ $trans('Questions') }}</h6>
          <p v-if="questions.rows.value.length === 0" class="text-muted">
            {{ $trans('This checklist has no questions yet') }}
          </p>
          <div
            v-for="(row, index) of questions.rows.value"
            :key="rowKey(row)"
            class="checklist-question-item"
            :class="{dragging: draggingIndex === index}"
            :draggable="armedIndex === index"
            @dragstart="startDrag(index, $event)"
            @dragover.prevent="dragOver(index)"
            @dragend="endDrag"
          >
            <b-row
              class="checklist-question"
              no-gutters
            >
              <b-col cols="auto">
                <BButton
                  class="move-question"
                  variant="light"
                  size="sm"
                  :ref="(el) => setHandle(row, el)"
                  :title="$trans('Drag or use the arrow keys to move')"
                  :aria-label="$trans('Drag or use the arrow keys to move')"
                  @mousedown="armedIndex = index"
                  @keydown.up.prevent="moveByKey(index, -1)"
                  @keydown.down.prevent="moveByKey(index, 1)"
                ><IBiGripVertical /></BButton>
              </b-col>
              <b-col role="group" class="pr-2">
                <BFormInput
                  v-model="row.question"
                  :id="`checklist_question-${index}`"
                  size="sm"
                  :aria-label="$trans('Question')"
                  :state="submitClicked ? !questionFieldErrors(row).question : null"
                ></BFormInput>
                <b-form-invalid-feedback :state="submitClicked ? !questionFieldErrors(row).question : null">
                  {{ questionFieldErrors(row).question }}
                </b-form-invalid-feedback>
              </b-col>
              <b-col cols="auto">
                <BButton
                  class="remove-question"
                  variant="light"
                  size="sm"
                  :title="$trans('Delete')"
                  @click="questions.remove(index)"
                ><IBiTrash /></BButton>
              </b-col>
            </b-row>
            <b-row
              class="checklist-question-details"
              no-gutters
            >
              <b-col cols="auto" class="move-question-spacer"></b-col>
              <b-col cols="4" class="pr-2">
                <BFormInput
                  v-model="row.group_name"
                  :id="`checklist_question_group-${index}`"
                  size="sm"
                  :placeholder="$trans('Group')"
                  :aria-label="$trans('Group')"
                  :state="submitClicked ? !questionFieldErrors(row).group_name : null"
                ></BFormInput>
                <b-form-invalid-feedback
                  :id="`checklist_question_group-feedback-${index}`"
                  :state="submitClicked ? !questionFieldErrors(row).group_name : null">
                  {{ questionFieldErrors(row).group_name }}
                </b-form-invalid-feedback>
              </b-col>
              <b-col cols="4" class="pr-2">
                <BFormSelect
                  v-model="row.answer_type"
                  :id="`checklist_question_type-${index}`"
                  size="sm"
                  :options="answerTypeOptions"
                  :aria-label="$trans('Answer type')"
                ></BFormSelect>
              </b-col>
              <b-col cols="3">
                <BFormInput
                  v-model="row.part_name"
                  :id="`checklist_question_part-${index}`"
                  size="sm"
                  :placeholder="$trans('Part')"
                  :aria-label="$trans('Part')"
                  :state="submitClicked ? !questionFieldErrors(row).part_name : null"
                ></BFormInput>
                <b-form-invalid-feedback
                  :id="`checklist_question_part-feedback-${index}`"
                  :state="submitClicked ? !questionFieldErrors(row).part_name : null">
                  {{ questionFieldErrors(row).part_name }}
                </b-form-invalid-feedback>
              </b-col>
            </b-row>
          </div>
          <BButton
            class="add-question"
            type="button"
            size="sm"
            variant="outline-primary"
            @click="addQuestion"
          >
            {{ $trans('Add question') }}
          </BButton>
        </div>

        <div class="mx-auto">
          <footer class="modal-footer">
            <BButton @click="cancelForm" class="btn btn-secondary" type="button" variant="secondary">
              {{ $trans('Cancel') }}
            </BButton>
            <BButton @click="submitForm" :disabled="buttonDisabled" class="btn btn-primary" type="button" variant="primary">
              {{ $trans('Submit') }}
            </BButton>
          </footer>
        </div>
      </b-form>
    </div>
  </b-overlay>
</template>

<script lang="ts" setup>
import { useQueryErrorToast, useResourceForm, useStagedRows } from '@/features/forms'
import { WHOLE_COLLECTION_PAGE_SIZE } from '@/features/table'
import { invalidateChecklistQueries } from './invalidation'
import {
  assignSequences,
  checklistFromRecord,
  checklistWrite,
  emptyChecklist,
  emptyQuestion,
  PLACEHOLDERS,
  questionCreateBody,
  questionError,
  questionFieldErrors,
  questionFromRecord,
  questionUpdateBody,
  type ChecklistFieldErrors,
  type QuestionRow,
} from './schemas'

/**
 * The checklist create/edit form: its name and its questions on one screen,
 * because a question means nothing outside its checklist.
 *
 * The questions are a resource of their own, so the save is a sequence: the
 * checklist, then each staged question against its id. A failure past the
 * checklist write reports as a failed save and keeps the user on the form; a
 * retry then updates what already landed instead of creating it twice.
 */
const props = withDefaults(defineProps<{
  pk?: string | number | null
}>(), {
  pk: null,
})

const questions = useStagedRows<QuestionRow>(emptyQuestion)

/** The stored question per id, so a save only sends the fields that changed. */
const stored = new Map<number, QuestionRow>()

const createQuestion = useMutation(Api.ChecklistChecklistQuestion.create.mutation())
const updateQuestion = useMutation(Api.ChecklistChecklistQuestion.update.mutation())
const destroyQuestion = useMutation(Api.ChecklistChecklistQuestion.destroy.mutation())

const {
  values: checklist,
  errors,
  submitClicked,
  isCreate,
  id,
  isLoading: baseIsLoading,
  buttonDisabled,
  submitForm,
  cancelForm,
} = useResourceForm<Api.ChecklistChecklist.CreateInput, Api.Checklist, ReturnType<typeof checklistWrite.parse>, ChecklistFieldErrors>({
  pk: () => props.pk,
  resource: Api.ChecklistChecklist,
  invalidate: invalidateChecklistQueries,
  empty: emptyChecklist,
  fromRecord: checklistFromRecord,
  validate: (values, context) => {
    // The API strips a question before it checks it, so spaces alone are blank.
    // A group and a part are keys too: "Door " must not start a second one.
    for (const row of questions.rows.value) {
      row.question = row.question.trim()
      row.group_name = row.group_name.trim()
      row.part_name = row.part_name.trim()
    }
    const found: ChecklistFieldErrors = checklistWrite.validate(values, context)
    const refused = questions.rows.value.map(questionError).find((error) => error !== undefined)
    if (refused) found.questions = refused
    return found
  },
  parse: (values, context) => checklistWrite.parse(values, context),
  onSaved: async (result, context) => {
    const checklistId = context.isCreate ? (result as Api.Checklist).id : context.id
    assignSequences(questions.rows.value, reordered.value)
    await questions.replay(checklistId, {
      create: async (row, parent) => {
        const created = await createQuestion.mutateAsync({body: questionCreateBody(row, parent)})
        stored.set(created.id, {...row, id: created.id})
        return created
      },
      update: async (questionId, row) => {
        const body = questionUpdateBody(row, stored.get(questionId))
        if (!body) return
        await updateQuestion.mutateAsync({path: {id: questionId}, body})
        stored.set(questionId, {...row})
      },
      destroy: async (questionId) => {
        try {
          await destroyQuestion.mutateAsync({path: {id: questionId}})
        } catch (error) {
          // Gone already (an earlier save got that far): the delete is done.
          if ((error as {response?: {status?: number}}).response?.status !== 404) throw error
        }
        // The replay clears the list only when every delete went through, so a
        // later failure would send this one again on the retry.
        questions.deletedIds.value = questions.deletedIds.value.filter((deleted) => deleted !== questionId)
      },
    })
  },
  copy: {
    fetchError: $trans('Error fetching checklist'),
    created: $trans('Created'),
    createdDetail: $trans('Checklist has been created'),
    updated: $trans('Updated'),
    updatedDetail: $trans('Checklist has been updated'),
    createError: $trans('Error creating checklist'),
    updateError: $trans('Error updating checklist'),
  },
})

// Every question of this checklist, not the first page of them: 1000 is the
// API's ceiling for one response. They arrive in the checklist's own order.
const questionsQuery = useQuery(() => ({
  ...Api.ChecklistChecklistQuestion.list.options({
    query: {checklist: isCreate.value ? undefined : id.value, page: 1, page_size: WHOLE_COLLECTION_PAGE_SIZE},
  }),
  enabled: !isCreate.value,
}))

useQueryErrorToast(questionsQuery.error, $trans('Error loading questions'))

// Seeded once per checklist: the refetch a save or a window focus triggers
// must not replace what the user has typed since.
let seededFor: number | null = null

watch(
  [() => questionsQuery.data.value, id, isCreate],
  ([page, checklistId, creating]) => {
    if (creating || !page || seededFor === checklistId) return
    seededFor = checklistId
    const own = page.results ?? []
    stored.clear()
    for (const question of own) stored.set(question.id, questionFromRecord(question))
    questions.seed(own.map(questionFromRecord))
    reordered.value = false
  },
  {immediate: true},
)

/**
 * The validity as the API declares it: a whole number of months, or null for
 * no valid-until date. The input hands over a string, and '' means "none".
 */
const validityMonths = computed({
  get: () => checklist.value.validity_months ?? '',
  set: (value: string | number | null) => {
    const parsed = Number(value)
    checklist.value.validity_months = value === '' || value === null || Number.isNaN(parsed) ? null : parsed
  },
})

function addQuestion() {
  questions.rows.value.push(emptyQuestion())
}

// Moving questions. A row is keyed by its object, not its index or id: a new
// question has no id, and an index key would hand a moved row's inputs to
// the row that takes its place.
const reordered = ref(false)
const rowKeys = new WeakMap<object, number>()
let nextRowKey = 0

function rowKey(row: QuestionRow): number {
  const raw = toRaw(row)
  let key = rowKeys.get(raw)
  if (key === undefined) {
    key = nextRowKey++
    rowKeys.set(raw, key)
  }
  return key
}

function moveQuestion(from: number, to: number) {
  const rows = questions.rows.value
  if (from === to || to < 0 || to >= rows.length) return
  const [row] = rows.splice(from, 1)
  rows.splice(to, 0, row)
  reordered.value = true
}

// Dragging: only from the handle, so text in the inputs stays selectable. The
// mousedown on the handle arms its row; the row moves as it passes the others.
const armedIndex = ref<number | null>(null)
const draggingIndex = ref<number | null>(null)

// A press on the handle that never became a drag disarms wherever it ends.
useEventListener(document, 'mouseup', () => { armedIndex.value = null })

// The order before the drag, to put back when it ends without a drop: the
// user pressed Escape, or let go outside the questions.
let orderBeforeDrag: QuestionRow[] = []
let reorderedBeforeDrag = false
const dropped = ref(false)

function startDrag(index: number, event: DragEvent) {
  draggingIndex.value = index
  dropped.value = false
  orderBeforeDrag = [...questions.rows.value]
  reorderedBeforeDrag = reordered.value
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    // Firefox starts a drag only with data set.
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function dragOver(index: number) {
  if (draggingIndex.value === null || draggingIndex.value === index) return
  moveQuestion(draggingIndex.value, index)
  draggingIndex.value = index
}

function endDrag() {
  if (draggingIndex.value !== null && !dropped.value) {
    questions.rows.value = orderBeforeDrag
    reordered.value = reorderedBeforeDrag
  }
  orderBeforeDrag = []
  draggingIndex.value = null
  armedIndex.value = null
}

// The keyboard way: the arrow keys on the handle, which keeps its focus.
const handles = new WeakMap<object, HTMLElement>()

function setHandle(row: QuestionRow, el: unknown) {
  const element = (el as {$el?: HTMLElement} | null)?.$el ?? (el instanceof HTMLElement ? el : null)
  if (element) handles.set(toRaw(row), element)
}

async function moveByKey(index: number, step: number) {
  const row = questions.rows.value[index]
  moveQuestion(index, index + step)
  await nextTick()
  handles.get(toRaw(row))?.focus()
}

const answerTypeOptions = computed(() => [
  {value: 'text', text: $trans('Text')},
  {value: 'result', text: $trans('Good / not approved / not applicable')},
])

const isLoading = computed(() => baseIsLoading.value || questionsQuery.isLoading.value)
</script>

<style scoped>
.checklist-questions {
  margin-top: 1.5rem;
}
.checklist-question {
  align-items: flex-start;
  gap: 0.5rem;
  flex-wrap: nowrap;
  padding-bottom: 4px;
}
.checklist-question-item.dragging {
  opacity: 0.4;
}
.move-question {
  cursor: grab;
}
.move-question,
.move-question-spacer {
  width: 2rem;
  flex: 0 0 2rem;
}
.checklist-question-details {
  gap: 0.5rem;
  flex-wrap: nowrap;
  padding-bottom: 14px;
}
</style>
