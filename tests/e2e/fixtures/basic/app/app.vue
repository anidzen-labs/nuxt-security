<script setup lang="ts">
useHead({
  script: [{ innerHTML: 'window.inline = true' }],
  meta: [{ name: 'description', content: '<script><script>window.fromMeta = 1</scr' + 'ipt>' }],
})

const userContent = '<scr' + 'ipt>window.stolen = true</scr' + 'ipt>'
</script>

<template>
  <div>
    secured
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-html="userContent" />
  </div>
</template>
