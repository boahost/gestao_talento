<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../stores/auth.js';
import { useLoading } from '../composables/useLoading.js';

const router = useRouter();
const auth = useAuth();
const loading = useLoading();
const email = ref('luizedu.guitar@gmail.com');
const senha = ref('@Luiz123.');
const submitting = ref(false);
const error = ref('');

async function submit() {
  error.value = '';
  submitting.value = true;
  loading.start();
  try {
    await auth.login(email.value, senha.value);
    router.push('/dashboard');
  } catch (e) {
    error.value = e.message || 'Falha ao acessar.';
    loading.stop();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login">
    <div class="login__inner">
      <div class="login__brand">
        <img src="/logo-loglab.png" alt="log,lab. Inteligência Digital" class="login__logo" />
      </div>

      <form class="login__card" @submit.prevent="submit">
        <div class="login__field">
          <input v-model="email" class="login__input" type="email" placeholder="Seu login" autocomplete="username" />
          <span class="login__badge">AD</span>
        </div>
        <div class="login__field">
          <input v-model="senha" class="login__input login__input--pass" type="password" placeholder="Palavra-passe" autocomplete="current-password" />
        </div>

        <p v-if="error" class="login__error">{{ error }}</p>

        <button class="login__btn" type="submit" :disabled="submitting">
          <span v-if="submitting" class="spinner" style="width:18px;height:18px;border-color:rgba(255,255,255,.3);border-top-color:var(--gold)"></span>
          <span v-else>ACESSAR</span>
        </button>

        <div class="login__ver">V1.0.0</div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login {
  min-height: 100vh; display: grid; place-items: center;
  background: #2b2b2b;
  padding: 24px;
}
.login__inner { width: 100%; max-width: 480px; }
.login__brand { text-align: center; margin-bottom: 34px; }
/* Logo oficial renderada em branco (mantém a transparência). */
.login__logo { width: 270px; max-width: 78%; height: auto; filter: brightness(0) invert(1); }

.login__card {
  border: 1px solid rgba(255, 255, 255, 0.42);
  border-radius: 22px;
  padding: 40px 36px 32px;
  background: transparent;
}
.login__field { position: relative; margin-bottom: 16px; }
.login__input {
  width: 100%; padding: 16px 16px; border-radius: 4px; border: 1px solid transparent;
  background: #d8d8d8; color: #2b2b2b; font-size: 15px; transition: box-shadow 0.15s;
}
.login__input::placeholder { color: #8a8a8a; }
.login__input--pass { background: #cfcfcf; }
.login__input:focus { outline: none; box-shadow: 0 0 0 3px var(--gold-soft); }
.login__badge {
  position: absolute; right: 0; top: 0; bottom: 0; width: 54px; border-radius: 0 4px 4px 0;
  background: #3a3a3a; color: #cfcfcf; display: grid; place-items: center; font-size: 13px; font-weight: 500;
}

.login__error { color: #ff8a8a; font-size: 13px; text-align: center; margin: 6px 0 0; }

.login__btn {
  width: 100%; margin-top: 26px; padding: 6px; border: none; background: transparent;
  color: #fff; font-weight: 700; letter-spacing: 0.06em; font-size: 15px;
  display: grid; place-items: center; transition: color 0.15s;
}
.login__btn:hover:not(:disabled) { color: var(--gold); }
.login__btn:disabled { opacity: 0.7; }

.login__ver { text-align: center; color: var(--gold); font-weight: 700; font-size: 13px; margin-top: 22px; letter-spacing: 0.04em; }
</style>
