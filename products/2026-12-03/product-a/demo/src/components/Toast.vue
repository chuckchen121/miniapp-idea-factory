<script setup lang="ts">
defineProps<{ message: string; visible: boolean }>()
</script>

<template>
  <Transition name="toast">
    <div v-if="visible" class="toast" role="status">{{ message }}</div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 50;
  max-width: min(88vw, 320px);
  padding: 12px 18px;
  border-radius: 10px;
  background: var(--ink);
  color: #fff8ec;
  font-size: 14px;
  line-height: 1.4;
  text-align: center;
  box-shadow: 0 8px 24px rgba(42, 33, 24, 0.25);
  pointer-events: none;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(8px);
}
</style>
