import '~/runtime-shims'
import './css/app.css'
import 'vue-sonner/style.css'
import { client } from '~/client'
import { createPinia } from 'pinia'
import { createInertiaApp } from '@inertiajs/vue3'
import { TuyauProvider } from '@adonisjs/inertia/vue'
import { createApp, type DefineComponent, h } from 'vue'
import { resolvePageComponent } from '@adonisjs/inertia/helpers'
import Layout from '~/layouts/default.vue'
import Vue3Toastify, { type ToastContainerOptions } from 'vue3-toastify'
import 'vue3-toastify/dist/index.css'

const appName = import.meta.env.VITE_APP_NAME || 'Blazt Go'

createInertiaApp({
  // MetaHead already appends the app name, so only add it when it's missing.
  title: (title) => {
    if (!title) return appName
    return title.includes(appName) ? title : `${title} - ${appName}`
  },
  resolve: (name) => {
    return resolvePageComponent(
      `./pages/${name}.vue`,
      import.meta.glob<DefineComponent>('./pages/**/*.vue'),
      Layout
    )
  },
  setup({ el, App, props, plugin }) {
    const pinia = createPinia()
    createApp({ render: () => h(TuyauProvider, { client }, { default: () => h(App, props) }) })
      .use(plugin)
      .use(pinia)
      .use(Vue3Toastify, {
        autoClose: 3000,
        theme: 'auto',
        transition: 'slide',
        position: 'top-right',
        newestOnTop: true,
        multiple: true,
      } as ToastContainerOptions)
      .mount(el)
  },
  progress: {
    color: '#007a55',
  },
})
