import { reactive } from 'vue';

const state = reactive({ items: [] });
let seq = 1;

export function useToast() {
  function push(msg, type = 'info') {
    const id = seq++;
    state.items.push({ id, msg, type });
    setTimeout(() => dismiss(id), 3200);
  }
  function dismiss(id) {
    const i = state.items.findIndex((t) => t.id === id);
    if (i !== -1) state.items.splice(i, 1);
  }
  return {
    items: state.items,
    success: (m) => push(m, 'ok'),
    error: (m) => push(m, 'err'),
    info: (m) => push(m, 'info'),
    dismiss,
  };
}
