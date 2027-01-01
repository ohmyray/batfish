<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  initialCount: {
    type: Number,
    default: 0
  },
  step: {
    type: Number,
    default: 1
  }
});

const count = ref(props.initialCount);
const doubled = computed(() => count.value * 2);

function increment() {
  count.value += props.step;
}

function reset() {
  count.value = props.initialCount;
}
</script>

<template>
  <div class="vue-counter">
    <div class="island-header">
      <span class="island-badge">Vue 3 SFC</span>
      <span class="island-hint">mounted inside a React page</span>
    </div>

    <div class="island-stats">
      <div class="island-stat">
        <span class="island-stat-label">Vue count</span>
        <strong
          class="island-stat-value"
          data-testid="vue-count"
          aria-live="polite"
        >
          {{ count }}
        </strong>
      </div>
      <div class="island-stat">
        <span class="island-stat-label">Doubled in Vue</span>
        <strong
          class="island-stat-value"
          data-testid="vue-doubled"
          aria-live="polite"
        >
          {{ doubled }}
        </strong>
      </div>
      <div class="island-stat">
        <span class="island-stat-label">Step from React</span>
        <strong class="island-stat-value" data-testid="vue-step">
          {{ step }}
        </strong>
      </div>
    </div>

    <div class="island-actions">
      <button
        class="button button--vue"
        type="button"
        data-testid="vue-increment"
        @click="increment"
      >
        Add {{ step }} in Vue
      </button>
      <button
        class="button"
        type="button"
        data-testid="vue-reset"
        @click="reset"
      >
        Reset Vue count
      </button>
    </div>
  </div>
</template>

<style scoped>
.vue-counter {
  padding: 20px 22px;
  border: 1px solid var(--vue-border);
  border-radius: 12px;
  background: var(--vue-bg);
  box-shadow: 0 10px 28px rgba(47, 179, 68, 0.14);
}

.island-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.island-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--vue-accent);
  color: var(--vue-on-accent);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.island-hint {
  color: var(--text-muted);
  font-size: 13px;
}

.island-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.island-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
}

.island-stat-label {
  color: var(--text-muted);
  font-size: 12px;
}

.island-stat-value {
  font-size: 22px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.island-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

/* Scoped styles can target the host page's shared button tokens. */
.button--vue {
  border-color: var(--vue-accent);
  background: var(--vue-accent);
  color: var(--vue-on-accent);
}

.button--vue:hover {
  border-color: var(--vue-accent);
  color: var(--vue-on-accent);
  filter: brightness(1.06);
}

@media (max-width: 560px) {
  .island-stats {
    grid-template-columns: 1fr;
  }
}
</style>
