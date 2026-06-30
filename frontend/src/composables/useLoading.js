import { reactive } from 'vue';

// Controla o overlay de carregamento (padrão "SARA").
// Mantém um tempo mínimo visível para a animação aparecer mesmo em rotas instantâneas.
const MIN_VISIBLE = 650;

const state = reactive({ visible: true, since: Date.now() });
let hideTimer = null;

export function useLoading() {
  function start() {
    clearTimeout(hideTimer);
    state.visible = true;
    state.since = Date.now();
  }
  function stop() {
    clearTimeout(hideTimer);
    const elapsed = Date.now() - state.since;
    const wait = Math.max(0, MIN_VISIBLE - elapsed);
    hideTimer = setTimeout(() => { state.visible = false; }, wait);
  }
  return { state, start, stop };
}
