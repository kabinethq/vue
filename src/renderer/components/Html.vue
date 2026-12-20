<script setup vapor lang="ts">
// A whole HTML document, such as a rendered email, for a `modal` effect. A sandbox with no permissions runs no
// script and can't reach the panel, so the document needs no cleaning and keeps its own styles.
defineProps<{ html: string }>()
</script>

<template>
  <iframe :srcdoc="html" sandbox="" data-part="html-frame"></iframe>
</template>
