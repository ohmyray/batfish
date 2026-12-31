import { defineComponent } from 'vue';

// Default Vue application wrapper used when `appWrapper` is not configured.
export default defineComponent({
  name: 'BatfishEmptyApplicationWrapper',
  setup(_props, { slots }) {
    return () => slots.default?.();
  }
});
