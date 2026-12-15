<script setup lang="ts">
import { Form } from '@adonisjs/inertia/vue'
import MetaHead from '@/components/MetaHead.vue'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent } from '@/components/ui/card'

type ProfileErrors = {
  fullName?: string
  email?: string
  currentPassword?: string
  password?: string
  passwordConfirmation?: string
}

const props = defineProps<{ user: User }>()

const user = computed(() => props.user)

const { t } = useTrans()

const getError = (errors: object, key: keyof ProfileErrors) => (errors as ProfileErrors)[key]
</script>
<template>
  <MetaHead :title="t('profile.title')" />
  <App>
    <div class="flex flex-col gap-6">
      <div>
        <h2 class="text-2xl font-bold sm:text-3xl">{{ t('profile.title') }}</h2>
        <p class="text-muted-foreground">{{ t('profile.description') }}</p>
      </div>
      <Card>
        <CardContent>
          <Form v-slot="{ errors, processing }" route="profile.update" error-bag="profile">
            <FieldGroup>
              <FieldSet>
                <FieldLegend>{{ t('profile.update.profile.title') }}</FieldLegend>
                <FieldDescription> {{ t('profile.update.profile.description') }}</FieldDescription>
                <FieldGroup>
                  <Field :data-invalid="!!getError(errors, 'fullName')">
                    <FieldLabel for="fullName">{{ t('field.full_name') }}</FieldLabel>
                    <Input
                      id="fullName"
                      name="fullName"
                      :default-value="user.fullName ?? ''"
                      :aria-invalid="!!getError(errors, 'fullName')"
                      :placeholder="t('field.full_name')"
                    />
                    <FieldError v-if="getError(errors, 'fullName')">
                      {{ getError(errors, 'fullName') }}
                    </FieldError>
                  </Field>

                  <Field :data-invalid="!!getError(errors, 'email')">
                    <FieldLabel for="email">{{ t('field.email') }}</FieldLabel>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      :default-value="user.email"
                      :aria-invalid="!!getError(errors, 'email')"
                      :placeholder="t('field.email')"
                    />
                    <FieldError v-if="getError(errors, 'email')">{{
                      getError(errors, 'email')
                    }}</FieldError>
                  </Field>

                  <Button type="submit" :disabled="processing">
                    <Spinner v-if="processing" />
                    {{ t('common.save') }}
                  </Button>
                </FieldGroup>
              </FieldSet>
            </FieldGroup>
          </Form>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Form v-slot="{ errors, processing }" route="profile.password" error-bag="password">
            <FieldSet>
              <FieldLegend>{{ t('profile.update.password.title') }}</FieldLegend>
              <FieldDescription> {{ t('profile.update.password.description') }}</FieldDescription>
              <FieldGroup>
                <Field :data-invalid="!!getError(errors, 'currentPassword')">
                  <FieldLabel for="currentPassword">{{ t('field.current_password') }}</FieldLabel>
                  <Input
                    id="currentPassword"
                    name="currentPassword"
                    type="password"
                    :aria-invalid="!!getError(errors, 'currentPassword')"
                    :placeholder="t('field.current_password')"
                  />
                  <FieldError v-if="getError(errors, 'currentPassword')">
                    {{ getError(errors, 'currentPassword') }}
                  </FieldError>
                </Field>

                <Field :data-invalid="!!errors.password">
                  <FieldLabel for="password">{{ t('field.new_password') }}</FieldLabel>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    :aria-invalid="!!errors.password"
                    :placeholder="t('field.new_password')"
                  />
                  <FieldError v-if="errors.password">{{ errors.password }}</FieldError>
                </Field>

                <Field :data-invalid="!!getError(errors, 'passwordConfirmation')">
                  <FieldLabel for="passwordConfirmation">{{
                    t('field.confirm_password')
                  }}</FieldLabel>
                  <Input
                    id="passwordConfirmation"
                    name="passwordConfirmation"
                    type="password"
                    :aria-invalid="!!getError(errors, 'passwordConfirmation')"
                    :placeholder="t('field.confirm_password')"
                  />
                  <FieldError v-if="getError(errors, 'passwordConfirmation')">
                    {{ getError(errors, 'passwordConfirmation') }}
                  </FieldError>
                </Field>

                <Button type="submit" :disabled="processing">
                  <Spinner v-if="processing" />
                  {{ t('common.change') }} {{ t('field.password') }}
                </Button>
              </FieldGroup>
            </FieldSet>
          </Form>
        </CardContent>
      </Card>
    </div>
  </App>
</template>
