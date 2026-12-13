/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string(),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),
  LIMITER_STORE: Env.schema.enum(['redis', 'memory'] as const),

  // Mail
  MAIL_MAILER: Env.schema.enum(['smtp', 'resend'] as const),
  MAIL_FROM_NAME: Env.schema.string(),
  MAIL_FROM_ADDRESS: Env.schema.string(),
  RESEND_API_KEY: Env.schema.string(),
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
  REDIS_DB: Env.schema.number(),
  REDIS_INSTANCE: Env.schema.string(),
  REDIS_POOL_SIZE: Env.schema.number(),
  REDIS_URL: Env.schema.string.optional(),

  // RabbitMQ
  RABBITMQ_URL: Env.schema.string.optional(),
  RABBITMQ_HOST: Env.schema.string.optional(),
  RABBITMQ_PORT: Env.schema.number.optional(),
  RABBITMQ_USER: Env.schema.string.optional(),
  RABBITMQ_PASSWORD: Env.schema.string.optional(),
  RABBITMQ_VHOST: Env.schema.string.optional(),

  // Minio
  MINIO_ACCESS_KEY: Env.schema.string(),
  MINIO_SECRET_KEY: Env.schema.string(),
  MINIO_REGION: Env.schema.string(),
  MINIO_BUCKET_NAME: Env.schema.string(),
  MINIO_BROWSER_REDIRECT_URL: Env.schema.string(),
  MINIO_SERVER_URL: Env.schema.string(),

  // Centrifugo
  CENTRIFUGO_URL: Env.schema.string.optional(),
  CENTRIFUGO_WS_URL: Env.schema.string.optional(),
  CENTRIFUGO_TOKEN_SECRET: Env.schema.string(),
  CENTRIFUGO_API_KEY: Env.schema.string(),
  CENTRIFUGO_ADMIN_PASSWORD: Env.schema.string(),
  CENTRIFUGO_ADMIN_SECRET: Env.schema.string(),

  // Typesense (search)
  TYPESENSE_API_KEY: Env.schema.string.optional(),
  TYPESENSE_HOST: Env.schema.string.optional(),
  TYPESENSE_PORT: Env.schema.number.optional(),
  TYPESENSE_PROTOCOL: Env.schema.enum.optional(['http', 'https'] as const),

  // Other
  ENABLE_REGISTRATION: Env.schema.boolean.optional(),
  DEFAULT_ADMIN_EMAIL: Env.schema.string.optional(),
  DEFAULT_ADMIN_PASSWORD: Env.schema.string.optional(),

  // Drive Storage
  DRIVE_DISK: Env.schema.enum(['fs', 's3'] as const),
  AWS_ACCESS_KEY_ID: Env.schema.string(),
  AWS_SECRET_ACCESS_KEY: Env.schema.string(),
  AWS_REGION: Env.schema.string(),
  S3_BUCKET: Env.schema.string(),

  /*
  |----------------------------------------------------------
  | Variables for configuring ally package
  |----------------------------------------------------------
  */
  GOOGLE_CLIENT_ID: Env.schema.string(),
  GOOGLE_CLIENT_SECRET: Env.schema.string(),
  GOOGLE_CALLBACK_URL: Env.schema.string.optional(),

  /*
  |--------------------------------------------------------------------------
  | WAHA (WhatsApp API)
  |--------------------------------------------------------------------------
  */
  WAHA_GOWS_PORT: Env.schema.number(),
  WAHA_GOWS_WORKER_ID: Env.schema.string(),
  WAHA_GOWS_API_KEY: Env.schema.string(),
  WAHA_HOST: Env.schema.string(),
  WAHA_WEBHOOK_SECRET: Env.schema.string(),
  WHATSAPP_SESSIONS_POSTGRESQL_URL: Env.schema.string(),
})
