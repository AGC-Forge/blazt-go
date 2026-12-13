/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
| Keep this file, `.env.example` and the compose `x-app-env` block in sync.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  APP_ROLE: Env.schema.string.optional(),
  LOG_FILE: Env.schema.string.optional(),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_NAME: Env.schema.string.optional(),
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string(),

  // Session + rate limiter
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),
  LIMITER_STORE: Env.schema.enum(['redis', 'memory'] as const),

  // Mail
  MAIL_MAILER: Env.schema.enum(['smtp', 'resend'] as const),
  MAIL_FROM_NAME: Env.schema.string(),
  MAIL_FROM_ADDRESS: Env.schema.string(),
  RESEND_API_KEY: Env.schema.string.optional(),
  SMTP_HOST: Env.schema.string.optional(),
  SMTP_PORT: Env.schema.number.optional(),
  SMTP_USER: Env.schema.string.optional(),
  SMTP_PASSWORD: Env.schema.string.optional(),
  SMTP_FROM_NAME: Env.schema.string.optional(),
  SMTP_FROM_EMAIL: Env.schema.string.optional(),

  // Database (PostgreSQL)
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.string.optional(),
  DB_DATABASE: Env.schema.string(),

  // Redis
  REDIS_HOST: Env.schema.string({ format: 'host' }),
  REDIS_PORT: Env.schema.number(),
  REDIS_PASSWORD: Env.schema.string.optional(),
  // Logical database; a test run uses another one so it never shares the campaign schedule.
  REDIS_DB: Env.schema.number.optional(),

  // RabbitMQ (job queue)
  RABBITMQ_HOST: Env.schema.string({ format: 'host' }),
  RABBITMQ_PORT: Env.schema.number(),
  RABBITMQ_USER: Env.schema.string(),
  RABBITMQ_PASSWORD: Env.schema.string(),
  RABBITMQ_VHOST: Env.schema.string(),

  // MinIO (S3-compatible storage)
  // SERVER_URL: how this process reaches MinIO. INTERNAL_URL: how WAHA (inside
  // docker) reaches it. PUBLIC_URL: how the browser reaches it. Presigned URLs
  // are signed for one host, so each audience gets its own.
  MINIO_SERVER_URL: Env.schema.string(),
  MINIO_INTERNAL_URL: Env.schema.string.optional(),
  MINIO_PUBLIC_URL: Env.schema.string.optional(),
  MINIO_ACCESS_KEY: Env.schema.string(),
  MINIO_SECRET_KEY: Env.schema.string(),
  MINIO_REGION: Env.schema.string(),
  MINIO_BUCKET: Env.schema.string(),

  // Centrifugo (realtime)
  CENTRIFUGO_URL: Env.schema.string(),
  CENTRIFUGO_WS_URL: Env.schema.string(),
  CENTRIFUGO_TOKEN_SECRET: Env.schema.string(),
  CENTRIFUGO_API_KEY: Env.schema.string(),

  // Typesense (search)
  TYPESENSE_API_KEY: Env.schema.string.optional(),
  TYPESENSE_HOST: Env.schema.string.optional(),
  TYPESENSE_PORT: Env.schema.number.optional(),
  TYPESENSE_PROTOCOL: Env.schema.enum.optional(['http', 'https'] as const),

  // Accounts
  ENABLE_REGISTRATION: Env.schema.boolean.optional(),
  DEFAULT_ADMIN_EMAIL: Env.schema.string.optional(),
  DEFAULT_ADMIN_PASSWORD: Env.schema.string.optional(),

  // OAuth (ally)
  GOOGLE_CLIENT_ID: Env.schema.string(),
  GOOGLE_CLIENT_SECRET: Env.schema.string(),
  GOOGLE_CALLBACK_URL: Env.schema.string.optional(),

  // WAHA (WhatsApp HTTP API, GOWS engine)
  WAHA_HOST: Env.schema.string(),
  WAHA_GOWS_API_KEY: Env.schema.string(),
  WAHA_WEBHOOK_SECRET: Env.schema.string(),
  // Base URL WAHA posts webhooks to. WAHA runs in docker, so when the app runs
  // on the host this is http://host.docker.internal:3333, not localhost.
  WAHA_WEBHOOK_BASE_URL: Env.schema.string.optional(),

  // Meta WhatsApp Cloud API (WABA)
  META_APP_SECRET: Env.schema.string.optional(),
  META_WEBHOOK_VERIFY_TOKEN: Env.schema.string.optional(),
  META_GRAPH_API_VERSION: Env.schema.string.optional(),
  // Graph API origin; only changed to point tests at a mock.
  META_GRAPH_URL: Env.schema.string.optional({ format: 'url', tld: false }),
})
