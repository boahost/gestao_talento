<script setup>
import { useRouter } from 'vue-router';
import Icon from '../components/Icon.vue';
const router = useRouter();
</script>

<template>
  <div class="card empty" style="padding:90px 24px">
    <Icon name="shield" :size="46" class="empty__ico" />
    <h2 style="margin-bottom:6px">Sem acesso</h2>
    <p class="muted" style="max-width:460px;margin:0 auto 18px">
      Seu perfil não tem permissão para visualizar esta área. Solicite acesso ao administrador.
    </p>
    <button class="btn btn--gold" @click="router.push('/dashboard')">Voltar ao Dashboard</button>
  </div>
</template>
