import TheAppLayout from '../components/TheAppLayout.vue'
import SubNav from '../components/SubNav.vue'

// The Customer screens and the maintenance-contract screens live in the
// feature folder; this file only routes them. The equipment/location screens
// come from the equipment Slice too — the same components are mounted by
// router/equipment.js and router/settings.js, which is why that Slice owns all
// three name families. Their forms are still the legacy views until the
// equipment Slice's form step.

import {AUTH_LEVELS, EQUIPMENT_TYPES} from "@/constants";

// Route screens, split per chunk: the router holds a loader, not the module.
const ChecklistForm = () => import('@/features/checklist/ChecklistForm.vue')
const ChecklistList = () => import('@/features/checklist/ChecklistList.vue')
const CustomerForm = () => import('@/features/customer/customer/CustomerForm.vue')
const CustomerList = () => import('@/features/customer/customer/CustomerList.vue')
const CustomerView = () => import('@/features/customer/customer/CustomerView.vue')
const EquipmentDetail = () => import('@/features/equipment/equipment/EquipmentDetail.vue')
const EquipmentForm = () => import('@/features/equipment/equipment/EquipmentForm.vue')
const EquipmentList = () => import('@/features/equipment/equipment/EquipmentList.vue')
const LocationDetail = () => import('@/features/equipment/location/LocationDetail.vue')
const LocationForm = () => import('@/features/equipment/location/LocationForm.vue')
const LocationList = () => import('@/features/equipment/location/LocationList.vue')
const MaintenanceContractForm = () => import('@/features/customer/maintenance-contract/MaintenanceContractForm.vue')
const MaintenanceContractList = () => import('@/features/customer/maintenance-contract/MaintenanceContractList.vue')
const MaintenanceContractView = () => import('@/features/customer/maintenance-contract/MaintenanceContractView.vue')

export default [
{
  path: '/customers',
  component: TheAppLayout,
  children: [
    {
      meta: { authLevelNeeded: AUTH_LEVELS.CUSTOMER },
      name: 'customer-dashboard',
      path: 'dashboard',
      components: {
        'app-content': CustomerView,
        'app-subnav': SubNav
      },
      props: {
        'app-subnav': { section: 'customers' },
      },
    },
    {
      name: 'customer-list',
      path: '/customers/customers',
      components: {
        'app-content': CustomerList,
        'app-subnav': SubNav
      },
      props: {
        'app-content': {},
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'customer-edit',
      path: '/customers/customers/form/:pk',
      props: {
        'app-content': route => ({...route.params}),
        'app-subnav': { section: 'customers' }
      },
      components: {
        'app-content': CustomerForm,
        'app-subnav': SubNav
      },
    },
    {
      name: 'customer-add',
      path: '/customers/customers/form',
      components: {
        'app-content': CustomerForm,
        'app-subnav': SubNav
      },
      props: {
        'app-content': {},
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'customer-view',
      path: '/customers/customers/:pk',
      components: {
        'app-content': CustomerView,
        'app-subnav': SubNav
      },
      props: {
        'app-content': route => ({...route.params}),
        'app-subnav': { section: 'customers' }
      },
    },
    // The checklist screens, mounted a second time (see router/settings.js):
    // a tenant without branches has no settings sidebar, so it reaches them
    // here, next to its equipment.
    {
      name: 'customers-checklists',
      path: '/customers/checklists',
      meta: { authLevelNeeded: [AUTH_LEVELS.PLANNING] },
      components: {
        'app-content': ChecklistList,
        'app-subnav': SubNav
      },
      props: {
        'app-content': { section: 'customers' },
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'customers-checklist-edit',
      path: '/customers/checklists/form/:pk',
      meta: { authLevelNeeded: [AUTH_LEVELS.PLANNING] },
      components: {
        'app-content': ChecklistForm,
        'app-subnav': SubNav
      },
      props: {
        'app-content': route => ({pk: route.params.pk}),
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'customers-checklist-add',
      path: '/customers/checklists/form',
      meta: { authLevelNeeded: [AUTH_LEVELS.PLANNING] },
      components: {
        'app-content': ChecklistForm,
        'app-subnav': SubNav
      },
      props: {
        'app-subnav': { section: 'customers' }
      },
    },
    // TODO fix this
    // {
    //   path: 'customers',
    //   components: {
    //     'app-subnav': SubNav,
    //   },
    //   children: [
    //     {
    //       name: 'customer-list',
    //       path: '',
    //       components: {
    //         'app-content': CustomerList,
    //       },
    //     },
    //     {
    //       name: 'customer-edit',
    //       path: 'form/:pk',
    //       components: {
    //         'app-content': CustomerForm,
    //       },
    //     },
    //     {
    //       name: 'customer-add',
    //       path: 'form',
    //       components: {
    //         'app-content': CustomerForm,
    //       },
    //     },
    //     {
    //       name: 'customer-view',
    //       path: ':pk',
    //       components: {
    //         'app-content': CustomerView,
    //       },
    //     },
    //   ],
    // },
    // maintenance contracts
    {
      name: 'maintenance-contracts',
      path: '/customers/maintenance-contracts',
      components: {
        'app-content': MaintenanceContractList,
        'app-subnav': SubNav
      },
      props: {
        'app-content': {},
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'maintenance-contract-edit',
      path: '/customers/maintenance-contracts/form/:pk',
      components: {
        'app-content': MaintenanceContractForm,
        'app-subnav': SubNav
      },
      props: {
        'app-content': route => ({...route.params}),
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'maintenance-contract-add',
      path: '/customers/maintenance-contracts/form',
      components: {
        'app-content': MaintenanceContractForm,
        'app-subnav': SubNav
      },
      props: {
        'app-content': {},
        'app-subnav': { section: 'customers' }
      },
    },
    {
      name: 'maintenance-contract-view',
      path: '/customers/maintenance-contracts/view/:pk',
      components: {
        'app-content': MaintenanceContractView,
        'app-subnav': SubNav
      },
      props: {
        'app-content': route => ({...route.params}),
        'app-subnav': { section: 'customers' }
      },
    },
    // equipment
    {
      path: '/customers/equipment',
      meta: {
        props: {
          route_prefix: 'customers-equipment'
        },
      },
      children: [
        // One list per equipment type, as under router/equipment.js: the
        // subnav has an Equipment (technical) and a Facility entry, and the
        // bare address (old bookmarks) lands on the technical list.
        {
          path: '',
          redirect: { name: 'customers-equipment-list', params: { type: EQUIPMENT_TYPES.TECHNICAL } },
        },
        {
          name: 'customers-equipment-list',
          path: `:type(${Object.values(EQUIPMENT_TYPES).join('|')})`,
          components: {
            'app-content': EquipmentList,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        {
          name: 'customers-equipment-edit',
          path: 'form/:pk',
          components: {
            'app-content': EquipmentForm,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        {
          name: 'customers-equipment-view',
          path: ':pk',
          components: {
            'app-content': EquipmentDetail,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        {
          name: 'customers-equipment-add',
          path: 'form',
          components: {
            'app-content': EquipmentForm,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        // The list links each row to the `-view-<type>` name and the detail
        // page edits through `-edit-<type>`, so the untyped pair above is not
        // enough here. The type rides along in the layout's props, which is
        // what keeps the subnav's Equipment/Facility entry lit and lets an
        // add from the Facility list create a facility.
        ...Object.values(EQUIPMENT_TYPES).map((item) => {
          return {
            name: `customers-equipment-add-${item}`,
            path: `${item}/form`,
            meta: {
              props: { route_prefix: 'customers-equipment', type: item },
            },
            components: {
              'app-content': EquipmentForm,
              'app-subnav': SubNav
            },
            props: {
              'app-subnav': { section: 'customers' },
            },
          }
        }),
        ...Object.values(EQUIPMENT_TYPES).map((item) => {
          return {
            name: `customers-equipment-view-${item}`,
            path: `${item}/:pk`,
            meta: {
              props: { route_prefix: 'customers-equipment', type: item },
            },
            components: {
              'app-content': EquipmentDetail,
              'app-subnav': SubNav
            },
            props: {
              'app-subnav': { section: 'customers' },
            },
          }
        }),
        ...Object.values(EQUIPMENT_TYPES).map((item) => {
          return {
            name: `customers-equipment-edit-${item}`,
            path: `${item}/form/:pk`,
            meta: {
              props: { route_prefix: 'customers-equipment', type: item },
            },
            components: {
              'app-content': EquipmentForm,
              'app-subnav': SubNav
            },
            props: {
              'app-subnav': { section: 'customers' },
            },
          }
        }),
      ],
    },
    // locations
    {
      path: 'locations',
      meta: {
        props: {
          route_prefix: 'customers-location'
        },
      },
      children: [
        {
          name: 'customers-location-list',
          path: '',
          components: {
            'app-content': LocationList,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        {
          name: 'customers-location-edit',
          path: 'form/:pk',
          components: {
            'app-content': LocationForm,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        {
          name: 'customers-location-view',
          path: ':pk',
          components: {
            'app-content': LocationDetail,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
        {
          name: 'customers-location-add',
          path: 'form',
          components: {
            'app-content': LocationForm,
            'app-subnav': SubNav
          },
          props: {
            'app-subnav': { section: 'customers' },
          },
        },
      ],
    },
  ]
}]
