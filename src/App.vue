<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowDownLeft, ArrowUpRight, Check, ChevronDown, CircleHelp, Coins,
  LoaderCircle, LogOut, Plus, Search, ShieldCheck, Trash2, Users, Wallet,
} from 'lucide-vue-next'

const TOKEN_KEY = 'cotisations_admin_session'
const token = ref(localStorage.getItem(TOKEN_KEY) || '')
const payments = ref([])
const loading = ref(false)
const submitting = ref(false)
const loggingIn = ref(false)
const password = ref('')
const error = ref('')
const notice = ref('')
const search = ref('')
const form = ref({ name: '', amount: '', date: new Date().toLocaleDateString('en-CA') })

const formatMoney = (value) => new Intl.NumberFormat('fr-FR', {
  style: 'currency', currency: 'XOF', maximumFractionDigits: 0,
}).format(Number(value || 0))
const formatDate = (value) => new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${value}T00:00:00Z`))
const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')

const total = computed(() => payments.value.reduce((sum, payment) => sum + Number(payment.amount), 0))
const membersCount = computed(() => new Set(payments.value.map((payment) => payment.member_name.trim().toLocaleLowerCase())).size)
const filteredPayments = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  return query ? payments.value.filter((payment) => payment.member_name.toLocaleLowerCase().includes(query)) : payments.value
})
const initialsPalette = ['#e7f3ec', '#f5ecdf', '#ecebfa', '#e4f0f5', '#f8e9e5']
const avatarStyle = (name) => {
  const index = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % initialsPalette.length
  return { background: initialsPalette[index] }
}

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token.value ? { Authorization: `Bearer ${token.value}` } : {}),
      ...options.headers,
    },
  })
  let data = {}
  try { data = await response.json() } catch { /* réponse sans JSON */ }
  if (!response.ok) {
    if (response.status === 401 && path !== '/login') signOut(false)
    throw new Error(data.error || 'Une erreur est survenue.')
  }
  return data
}

async function loadPayments() {
  if (!token.value) return
  loading.value = true
  error.value = ''
  try {
    const data = await api('/payments')
    payments.value = data.payments || []
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function login() {
  if (!password.value) {
    error.value = 'Saisissez le mot de passe administrateur.'
    return
  }
  loggingIn.value = true
  error.value = ''
  try {
    const data = await api('/login', { method: 'POST', body: JSON.stringify({ password: password.value }) })
    token.value = data.token
    localStorage.setItem(TOKEN_KEY, data.token)
    password.value = ''
    await loadPayments()
  } catch (err) {
    error.value = err.message
  } finally {
    loggingIn.value = false
  }
}

function signOut(showNotice = true) {
  token.value = ''
  payments.value = []
  localStorage.removeItem(TOKEN_KEY)
  error.value = ''
  if (showNotice) notice.value = 'Vous êtes déconnecté.'
}

async function addPayment() {
  error.value = ''
  notice.value = ''
  submitting.value = true
  try {
    const data = await api('/payments', {
      method: 'POST',
      body: JSON.stringify({ name: form.value.name, amount: form.value.amount, date: form.value.date }),
    })
    payments.value.unshift(data.payment)
    form.value = { name: '', amount: '', date: new Date().toLocaleDateString('en-CA') }
    notice.value = 'Le paiement a bien été enregistré.'
  } catch (err) {
    error.value = err.message
  } finally {
    submitting.value = false
  }
}

async function removePayment(payment) {
  if (!window.confirm(`Supprimer le paiement de ${formatMoney(payment.amount)} enregistré au nom de ${payment.member_name} ?`)) return
  error.value = ''
  try {
    await api('/payments', { method: 'DELETE', body: JSON.stringify({ id: payment.id }) })
    payments.value = payments.value.filter((item) => item.id !== payment.id)
    notice.value = 'Le paiement a été supprimé.'
  } catch (err) {
    error.value = err.message
  }
}

onMounted(() => {
  if (token.value) loadPayments()
})
</script>

<template>
  <main v-if="!token" class="login-page">
    <div class="login-card">
      <div class="brand-mark"><Wallet :size="23" :stroke-width="1.8" /></div>
      <p class="eyebrow">GESTION DE GROUPE</p>
      <h1>Bienvenue.</h1>
      <p class="login-copy">Connectez-vous pour accéder au suivi des cotisations de votre groupe.</p>
      <form class="login-form" @submit.prevent="login">
        <label for="admin-password">Mot de passe administrateur</label>
        <input id="admin-password" v-model="password" type="password" autocomplete="current-password" placeholder="Saisir votre mot de passe" autofocus />
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <button class="primary-button login-button" type="submit" :disabled="loggingIn">
          <LoaderCircle v-if="loggingIn" class="spin" :size="17" />
          <span>{{ loggingIn ? 'Connexion…' : 'Se connecter' }}</span>
          <ArrowUpRight v-if="!loggingIn" :size="17" />
        </button>
      </form>
      <div class="login-foot"><ShieldCheck :size="15" /> Accès réservé à l’administrateur</div>
    </div>
    <span class="login-copyright">Un suivi clair, en toute simplicité.</span>
  </main>

  <div v-else class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#top" aria-label="Accueil Cotisations">
        <span class="brand-mark"><Wallet :size="21" :stroke-width="1.8" /></span>
        <span class="brand-name">coti<span>.</span></span>
      </a>
      <div class="workspace-label">ESPACE DE TRAVAIL</div>
      <button class="nav-item active" type="button"><span class="nav-dot"></span>Vue d’ensemble</button>
      <div class="sidebar-bottom">
        <div class="secure-card"><span class="secure-icon"><ShieldCheck :size="16" /></span><div><strong>Espace sécurisé</strong><small>Session administrateur</small></div><span class="online-dot"></span></div>
        <button class="logout-button" @click="signOut()"><LogOut :size="17" /> Se déconnecter</button>
        <div class="sidebar-footer">COTI. <span>·</span> SUIVI DES COTISATIONS</div>
      </div>
    </aside>

    <main id="top" class="main-area">
      <header class="topbar">
        <div class="breadcrumb"><span>Mon espace</span><ChevronDown :size="14" /><strong>Vue d’ensemble</strong></div>
        <div class="topbar-right"><span class="today-label">{{ new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()) }}</span><span class="admin-avatar">A</span></div>
      </header>

      <div class="dashboard-content">
        <section class="page-heading">
          <div><p class="eyebrow">TABLEAU DE BORD</p><h1>Bonjour, administrateur <span>✳</span></h1><p class="page-subtitle">Voici le récapitulatif des cotisations de votre groupe.</p></div>
          <div class="heading-badge"><span></span> Données à jour</div>
        </section>

        <section class="stats-grid" aria-label="Résumé des cotisations">
          <article class="stat-card total-card">
            <div class="stat-top"><span class="stat-label">Total encaissé</span><span class="stat-icon green"><Coins :size="19" /></span></div>
            <div class="stat-value">{{ formatMoney(total) }}</div>
            <div class="stat-foot"><span class="stat-foot-icon"><ArrowDownLeft :size="13" /></span>Somme de toutes les cotisations reçues</div>
            <div class="card-decoration"></div>
          </article>
          <article class="stat-card">
            <div class="stat-top"><span class="stat-label">Membres ayant cotisé</span><span class="stat-icon blue"><Users :size="19" /></span></div>
            <div class="stat-value">{{ membersCount }}<small> membre{{ membersCount > 1 ? 's' : '' }}</small></div>
            <div class="stat-foot"><span class="stat-foot-dot blue-dot"></span>{{ payments.length }} versement{{ payments.length > 1 ? 's' : '' }} enregistré{{ payments.length > 1 ? 's' : '' }}</div>
          </article>
          <article class="stat-card">
            <div class="stat-top"><span class="stat-label">Dernier versement</span><span class="stat-icon peach"><ArrowDownLeft :size="19" /></span></div>
            <div v-if="payments.length" class="stat-value last-payment-value">{{ formatMoney(payments[0].amount) }}</div>
            <div v-else class="stat-value empty-stat">—</div>
            <div class="stat-foot"><span class="stat-foot-dot peach-dot"></span>{{ payments.length ? `${payments[0].member_name} · ${formatDate(payments[0].paid_at)}` : 'Aucun paiement pour le moment' }}</div>
          </article>
        </section>

        <section class="content-grid">
          <article class="panel add-panel">
            <div class="panel-heading"><div><div class="panel-icon"><Plus :size="18" /></div><h2>Ajouter un paiement</h2><p>Enregistrez une nouvelle cotisation.</p></div><span class="step-number">01</span></div>
            <form class="payment-form" @submit.prevent="addPayment">
              <div class="field"><label for="member-name">Nom du membre</label><input id="member-name" v-model="form.name" type="text" maxlength="120" placeholder="Ex. Aminata Koné" required /></div>
              <div class="field-row">
                <div class="field"><label for="amount">Montant versé</label><div class="amount-input"><input id="amount" v-model="form.amount" type="number" min="1" step="1" placeholder="0" required /><span>FCFA</span></div></div>
                <div class="field"><label for="payment-date">Date du paiement</label><input id="payment-date" v-model="form.date" type="date" required /></div>
              </div>
              <p v-if="error" class="form-error" role="alert">{{ error }}</p>
              <p v-if="notice" class="form-success" role="status"><Check :size="15" />{{ notice }}</p>
              <button class="primary-button add-button" type="submit" :disabled="submitting"><LoaderCircle v-if="submitting" class="spin" :size="16" /><Plus v-else :size="17" /><span>{{ submitting ? 'Enregistrement…' : 'Enregistrer le paiement' }}</span></button>
            </form>
            <div class="secure-note"><ShieldCheck :size="15" /><span>Vos données sont enregistrées de façon sécurisée.</span></div>
          </article>

          <article class="panel payments-panel">
            <div class="payments-heading"><div><div class="heading-title-row"><h2>Derniers paiements</h2><span class="count-pill">{{ payments.length }}</span></div><p>Historique des cotisations reçues.</p></div><div class="search-box"><Search :size="16" /><input v-model="search" type="search" placeholder="Rechercher…" aria-label="Rechercher un membre" /></div></div>
            <div v-if="loading" class="loading-state"><LoaderCircle class="spin" :size="22" /><span>Chargement des paiements…</span></div>
            <div v-else-if="!filteredPayments.length" class="empty-state"><div class="empty-icon"><CircleHelp :size="21" /></div><strong>{{ search ? 'Aucun résultat' : 'Pas encore de paiement' }}</strong><span>{{ search ? 'Essayez un autre nom.' : 'Les cotisations ajoutées apparaîtront ici.' }}</span></div>
            <div v-else class="table-wrap">
              <table><thead><tr><th>MEMBRE</th><th>DATE</th><th>MONTANT</th><th><span class="sr-only">Actions</span></th></tr></thead>
                <tbody><tr v-for="payment in filteredPayments" :key="payment.id"><td><div class="member-cell"><span class="member-avatar" :style="avatarStyle(payment.member_name)">{{ initials(payment.member_name) }}</span><span class="member-name">{{ payment.member_name }}</span></div></td><td class="date-cell">{{ formatDate(payment.paid_at) }}</td><td class="amount-cell">{{ formatMoney(payment.amount) }}</td><td class="action-cell"><button class="delete-button" type="button" :aria-label="`Supprimer le paiement de ${payment.member_name}`" title="Supprimer le paiement" @click="removePayment(payment)"><Trash2 :size="16" /></button></td></tr></tbody>
              </table>
            </div>
            <div class="table-footer"><span>Affichage de {{ filteredPayments.length }} paiement{{ filteredPayments.length > 1 ? 's' : '' }}</span><span class="footer-total">Total <strong>{{ formatMoney(total) }}</strong></span></div>
          </article>
        </section>
        <footer class="page-footer"><span>Une gestion simple pour votre groupe.</span><span><span class="footer-green-dot"></span> Connecté à Supabase</span></footer>
      </div>
    </main>
  </div>
</template>
