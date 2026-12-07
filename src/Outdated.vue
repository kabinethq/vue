<script setup vapor lang="ts">
// Mounted in place of the app once the server answers 426 (35): its protocol is one this client doesn't speak.
import { t } from './i18n'
const reload = () => location.reload()
</script>

<template>
  <main class="panel-outdated" role="alert">
    <p>{{ t('The panel was updated. Reload the page.') }}</p>
    <button type="button" class="panel-button" @click="reload">{{ t('Reload') }}</button>
  </main>
</template>
