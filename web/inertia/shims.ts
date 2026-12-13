declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

// CSS-only entry of vue3-flag-icons (imported for its side effect).
declare module 'vue3-flag-icons/styles'
