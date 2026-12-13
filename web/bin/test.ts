/*
|--------------------------------------------------------------------------
| Test runner entrypoint
|--------------------------------------------------------------------------
|
| The "test.ts" file is the entrypoint for running tests using Japa.
|
| Either you can run this file directly or use the "test"
| command to run this file and monitor file changes.
|
*/

process.env.NODE_ENV = 'test'

/**
 * Tests never touch development data: their own Postgres database (created on
 * first run), Redis db, RabbitMQ vhost and HTTP port, and an in-memory limiter.
 * Values set here win over the .env files.
 */
process.env.DB_DATABASE = process.env.TEST_DB_DATABASE || 'blazt_go_test'
process.env.REDIS_DB = process.env.TEST_REDIS_DB || '7'
process.env.RABBITMQ_VHOST = process.env.TEST_RABBITMQ_VHOST || 'blazt_test_suite'
process.env.PORT = process.env.TEST_PORT || '3339'
process.env.HOST = '127.0.0.1'
process.env.LIMITER_STORE = 'memory'
process.env.SESSION_DRIVER = 'memory'
process.env.LOG_LEVEL = process.env.TEST_LOG_LEVEL || 'warn'

import 'reflect-metadata'
import { Ignitor, prettyPrintError } from '@adonisjs/core/ignitor'
import { configure, processCLIArgs, run } from '@japa/runner'

/**
 * URL to the application root. AdonisJS need it to resolve
 * paths to file and directories for scaffolding commands
 */
const APP_ROOT = new URL('../', import.meta.url)

/**
 * The importer is used to import files in context of the
 * application.
 */
const IMPORTER = (filePath: string) => {
  if (filePath.startsWith('./') || filePath.startsWith('../')) {
    return import(new URL(filePath, APP_ROOT).href)
  }
  return import(filePath)
}

new Ignitor(APP_ROOT, { importer: IMPORTER })
  .tap((app) => {
    app.booting(async () => {
      await import('#start/env')
    })
    app.listen('SIGTERM', () => app.terminate())
    app.listenIf(app.managedByPm2, 'SIGINT', () => app.terminate())
  })
  .testRunner()
  .configure(async (app) => {
    const { runnerHooks, ...config } = await import('../tests/bootstrap.js')

    processCLIArgs(process.argv.splice(2))
    configure({
      ...app.rcFile.tests,
      ...config,
      ...{
        setup: runnerHooks.setup,
        teardown: runnerHooks.teardown.concat([() => app.terminate()]),
      },
    })
  })
  .run(() => run())
  .catch((error) => {
    process.exitCode = 1
    prettyPrintError(error)
  })
