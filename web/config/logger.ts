import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig, targets } from '@adonisjs/core/logger'

/**
 * Development: pretty logs in the terminal.
 * Production: one JSON object per line on stdout (docker collects it; see
 * DEPLOY.md for `docker compose logs` and the Dozzle log viewer), plus an
 * optional file when LOG_FILE is set. Every line carries the process role
 * (APP_ROLE: web, scheduler, worker-sender, ...) and HTTP lines a request_id.
 */
const logFile = env.get('LOG_FILE')

const loggerConfig = defineConfig({
  default: 'app',

  loggers: {
    app: {
      enabled: true,
      name: env.get('APP_NAME'),
      level: env.get('LOG_LEVEL'),
      base: { role: env.get('APP_ROLE', 'web') },
      // Never write secrets, even when a whole request or error object is logged.
      redact: {
        paths: [
          'password',
          '*.password',
          'passwordConfirmation',
          '*.token',
          'headers.authorization',
          'headers.cookie',
          'req.headers.authorization',
          'req.headers.cookie',
        ],
        censor: '[redacted]',
      },
      transport: {
        targets: targets()
          .pushIf(!app.inProduction, targets.pretty())
          .pushIf(app.inProduction, targets.file({ destination: 1 }))
          .pushIf(
            app.inProduction && !!logFile,
            targets.file({ destination: logFile!, mkdir: true })
          )
          .toArray(),
      },
    },
  },
})

export default loggerConfig

declare module '@adonisjs/core/types' {
  export interface LoggersList extends InferLoggers<typeof loggerConfig> {}
}
