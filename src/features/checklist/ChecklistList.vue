<template>
  <div class="app-page">
    <ServerTable
      ref="tableRef"
      v-model:search-draft="searchDraft"
      :table="table"
      :pagination="pagination"
      :count="count"
      :is-loading="isLoading"
      :is-fetching="isFetching"
      :title="$trans('Checklists')"
      :search-label="$trans('Search checklists')"
      :searchable="false"
      :refresh="refresh"
      :empty-text="$trans('No checklists found')"
      :label="$trans('Checklist')"
      :delete-modal="{
        modalId: 'delete-checklist-modal',
        confirmText: $trans('Are you sure you want to delete this checklist?'),
        resource: Api.ChecklistChecklist,
        invalidate: (queryClient) => invalidateChecklistQueries(queryClient),
        deletedDetail: $trans('Checklist has been deleted'),
        deleteError: $trans('Error deleting checklist'),
        refusedDetail: $trans('This checklist is in use and cannot be deleted. Archive it instead.'),
      }"
    >
      <template #add>
        <router-link
          :to="addRoute"
          class="btn"
        >
          {{$trans('Add checklist')}}
        </router-link>
      </template>
    </ServerTable>
  </div>
</template>

<script lang="ts" setup>
import { RouterLink } from 'vue-router'
import { invalidateChecklistQueries } from './invalidation'
import { ServerTable, createActionColumn, createAppColumnHelper, useServerTable, type ListRow } from '@/features/table'

/**
 * The checklists an engineer fills in on an assigned order. The endpoint
 * declares neither a search nor an ordering, so the table offers neither.
 */
type ChecklistRow = ListRow<Api.PaginatedChecklistList>

/**
 * Where the screens are mounted: under /settings for a tenant with branches,
 * under /customers for one without. The links stay in that section.
 */
const props = withDefaults(defineProps<{
  section?: 'settings' | 'customers'
}>(), {
  section: 'settings',
})

const addRoute = computed(() =>
  props.section === 'customers' ? toRoute('customers-checklist-add') : toRoute('settings-checklist-add'))
const editRouteName = computed(() =>
  props.section === 'customers' ? 'customers-checklist-edit' : 'settings-checklist-edit')

// The screen's handle on the table: the icon column calls the delete modal
// through it, before this ref is populated. Typed structurally because
// ServerTable is generic over the row type.
const tableRef = useTemplateRef<{showDeleteModal: (id: number) => void}>('tableRef')

const columnHelper = createAppColumnHelper<ChecklistRow>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: $trans('Name'),
    enableSorting: false,
    meta: {width: '85%'},
    // An archived checklist is not offered for new work, but stays in the list:
    // its finished records still point at it.
    cell: ({row}) => h('span', [
      h(RouterLink, {
        to: toRoute(editRouteName.value, {pk: row.original.id}),
      }, () => row.original.name),
      row.original.archived
        ? h('span', {class: 'badge text-bg-secondary ms-2 archived'}, $trans('Archived'))
        : null,
    ]),
  }),
  // Wide enough for both icons side by side: at 10% they wrap below ~1600px.
  createActionColumn(columnHelper, {
    editRoute: editRouteName.value,
    onDelete: (id) => tableRef.value?.showDeleteModal(id),
    width: '15%',
  }),
])

const {table, searchDraft, pagination, count, isLoading, isFetching, refresh} = useServerTable<ChecklistRow>({
  key: 'checklist-table',
  columns,
  resource: Api.ChecklistChecklist,
  urlSync: true,
  loadError: $trans('Error loading checklists'),
})
</script>
