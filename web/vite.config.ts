import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import adonisjs from '@adonisjs/vite/client'
import tailwindcss from '@tailwindcss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'

const isTest = process.env.NODE_ENV === 'test'

export default defineConfig({
  publicDir: 'public',
  // Adonis serves public/ itself; copying it into public/assets (the build
  // output, which lives inside public/) would nest it into itself.
  build: { copyPublicDir: false },
  define: {
    __VUE_PROD_DEVTOOLS__: false,
    __VUE_OPTIONS_API__: true,
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
  },
  ssr: {
    // Bundled into the SSR build: @iconify/vue is a devDependency aliased to
    // inertia/lib/iconify-offline.ts, so it must not stay an external import.
    noExternal: ['pinia', '@iconify/vue'],
  },
  optimizeDeps: isTest ? { noDiscovery: true, include: [] } : {},
  plugins: [
    AutoImport({
      include: [/\.[tj]sx?$/, /\.vue$/, /\.vue\?vue/, /\.ts$/],
      imports: [
        'vue',
        'pinia',
        '@vueuse/core',
        '@vueuse/head',
        'vue-router',
        'vue-i18n',
        '@vueuse/math',
        {
          '@inertiajs/vue3': [
            'usePage',
            'Head',
            'Deferred',
            'useForm',
            'router',
            'InfiniteScroll',
            'useHttp',
            'usePoll',
            'usePrefetch',
            'useRemember',
            'WhenVisible',
          ],
        },
      ],
      dts: 'inertia/auto-imports.d.ts',
      dirs: [
        'inertia/composables',
        'inertia/types',
        'inertia/stores',
        'inertia/utils',
        'inertia/lib',
      ],
      vueTemplate: true,
    }),
    Components({
      dirs: ['inertia/components', 'inertia/layouts'],
      dts: 'inertia/components.d.ts',
      include: [/\.vue$/, /\.vue\?vue/, /\.vue\.[tj]sx?\?vue/],
    }),
    vue({
      template: {
        transformAssetUrls: {
          base: null,
          includeAbsolute: false,
        },
      },
    }),
    tailwindcss(),
    adonisjs({
      entryPoints: ['inertia/app.ts', 'inertia/css/app.css'],
      // SSR bundle for production builds (dev SSR goes through the Vite server).
      serverEntryPoints: ['inertia/ssr.ts'],
      reload: ['resources/views/**/*.edge', 'inertia/pages/**/*.vue'],
    }),
  ],

  resolve: {
    alias: [
      {
        find: /^@iconify\/vue$/,
        replacement: fileURLToPath(new URL('./inertia/lib/iconify-offline.ts', import.meta.url)),
      },
      {
        find: '~/',
        replacement: `${import.meta.dirname}/inertia/`,
      },
      {
        find: '@generated',
        replacement: `${import.meta.dirname}/.adonisjs/client/`,
      },
      {
        find: '@/',
        replacement: `${new URL('./inertia/', import.meta.url).pathname}`,
      },
    ],
  },

  server: {
    // WAHA (in Docker) posts webhooks to the dev server via host.docker.internal.
    allowedHosts: ['host.docker.internal'],
    watch: {
      ignored: ['**/storage/**', '**/tmp/**'],
    },
  },
})
