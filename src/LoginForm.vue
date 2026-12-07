<script setup vapor lang="ts">
import { t } from './i18n'
import { inject, ref } from 'vue'
import { api, type Errors, type Invalid } from './api'
import { LoginNoteKey } from './renderer/panel'

const note = inject(LoginNoteKey, '')

const email = ref('')
const password = ref('')
const errors = ref<Errors>({})
const busy = ref(false)

async function submit() {
  busy.value = true
  try {
    await api.login(email.value, password.value)
  } catch (error) {
    if (!(error as Invalid).errors) throw error
    errors.value = (error as Invalid).errors
    password.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="panel-login">
    <form class="panel-card panel-form" @submit.prevent="submit">
      <h1>{{ t('Sign in') }}</h1>
      <label class="panel-field" :data-state="errors.email ? 'invalid' : undefined">
        <span data-part="label">{{ t('Email') }}</span>
        <input v-model="email" data-part="control" type="email" autocomplete="username" required />
        <span v-if="errors.email" data-part="error">{{ errors.email[0] }}</span>
      </label>
      <label class="panel-field" :data-state="errors.password ? 'invalid' : undefined">
        <span data-part="label">{{ t('Password') }}</span>
        <input v-model="password" data-part="control" type="password" autocomplete="current-password" required />
        <span v-if="errors.password" data-part="error">{{ errors.password[0] }}</span>
      </label>
      <p class="panel-actions">
        <button class="panel-button" type="submit" :disabled="busy">{{ t('Sign in') }}</button>
      </p>
      <p v-if="note" data-part="note">{{ note }}</p>
    </form>
  </main>
</template>
