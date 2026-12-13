<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowDownLeft, ArrowUpRight, Check, ChevronDown, CircleHelp, Coins,
  Download, FileSpreadsheet, LoaderCircle, LogOut, Plus, Search, ShieldCheck, Trash2, Users, Wallet,
} from '@lucide/vue'

const PAYMENTS_KEY = 'cotisations_payments'
const SESSION_KEY = 'cotisations_admin_session'
// Verrouillage d'interface uniquement : un mot de passe embarqué dans une app statique
// n'est pas un mécanisme d'authentification sécurisé.
const INITIAL_PASSWORD_HASH = '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4'
const token = ref(sessionStorage.getItem(SESSION_KEY) || '')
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

function sortPayments(items) {
  return [...items].sort((a, b) => b.paid_at.localeCompare(a.paid_at) || b.created_at.localeCompare(a.created_at))
}

function loadPayments() {
  loading.value = true
  error.value = ''
  try {
    const saved = localStorage.getItem(PAYMENTS_KEY)
    const parsed = saved ? JSON.parse(saved) : []
    payments.value = Array.isArray(parsed) ? sortPayments(parsed) : []
  } catch {
    payments.value = []
    error.value = 'Impossible de lire les données enregistrées dans ce navigateur.'
  } finally {
    loading.value = false
  }
}

function savePayments(items) {
  try {
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify(items))
    payments.value = sortPayments(items)
    return true
  } catch {
    error.value = 'Enregistrement impossible. Vérifiez l’espace disponible dans ce navigateur.'
    return false
  }
}

async function sha256(value) {
  const encoded = new TextEncoder().encode(value)
  const digest = await window.crypto.subtle.digest('SHA-256', encoded)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function login() {
  if (!password.value) {
    error.value = 'Saisissez le mot de passe administrateur.'
    return
  }
  loggingIn.value = true
  error.value = ''
  try {
    if (await sha256(password.value) !== INITIAL_PASSWORD_HASH) {
      error.value = 'Mot de passe incorrect.'
      return
    }
    sessionStorage.setItem(SESSION_KEY, 'connected')
    token.value = 'connected'
    password.value = ''
    loadPayments()
  } catch {
    error.value = 'La vérification du mot de passe n’est pas disponible dans ce navigateur.'
  } finally {
    loggingIn.value = false
  }
}

function signOut(showNotice = true) {
  token.value = ''
  payments.value = []
  sessionStorage.removeItem(SESSION_KEY)
  error.value = ''
  if (showNotice) notice.value = 'Vous êtes déconnecté.'
}

function addPayment() {
  error.value = ''
  notice.value = ''
  const name = form.value.name.trim()
  const amount = Number(form.value.amount)
  if (!name || name.length > 120 || !Number.isFinite(amount) || amount <= 0 || !form.value.date) {
    error.value = 'Vérifiez le nom, le montant et la date du paiement.'
    return
  }
  submitting.value = true
  const payment = {
    id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    member_name: name,
    amount: Math.round(amount),
    paid_at: form.value.date,
    created_at: new Date().toISOString(),
  }
  if (savePayments([payment, ...payments.value])) {
    form.value = { name: '', amount: '', date: new Date().toLocaleDateString('en-CA') }
    notice.value = 'Le paiement a bien été enregistré sur cet appareil.'
  }
  submitting.value = false
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exportJson() {
  if (!payments.value.length) return
  error.value = ''
  const backup = {
    format: 'coti-payments-backup',
    version: 1,
    exported_at: new Date().toISOString(),
    payments: payments.value,
  }
  downloadFile(JSON.stringify(backup, null, 2), `cotisations-sauvegarde-${new Date().toLocaleDateString('en-CA')}.json`, 'application/json;charset=utf-8')
  notice.value = 'La sauvegarde JSON a été téléchargée.'
}

function exportCsv() {
  if (!payments.value.length) return
  error.value = ''
  const quote = (value) => {
    const text = String(value ?? '')
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text
    return `"${safeText.replaceAll('"', '""')}"`
  }
  const rows = [
    ['Nom', 'Montant (FCFA)', 'Date'],
    ...payments.value.map((payment) => [payment.member_name, payment.amount, payment.paid_at]),
  ]
  const csv = `\uFEFF${rows.map((row) => row.map(quote).join(';')).join('\r\n')}`
  downloadFile(csv, `cotisations-${new Date().toLocaleDateString('en-CA')}.csv`, 'text/csv;charset=utf-8')
  notice.value = 'Le fichier CSV a été téléchargé.'
}

function removePayment(payment) {
  if (!window.confirm(`Supprimer le paiement de ${formatMoney(payment.amount)} enregistré au nom de ${payment.member_name} ?`)) return
  error.value = ''
  if (savePayments(payments.value.filter((item) => item.id !== payment.id))) {
    notice.value = 'Le paiement a été supprimé.'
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
      <div class="login-foot"><ShieldCheck :size="15" /> Verrouillage simple sur cet appareil</div>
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
        <div class="secure-card"><span class="secure-icon"><ShieldCheck :size="16" /></span><div><strong>Stockage local</strong><small>Données sur cet appareil</small></div><span class="online-dot"></span></div>
        <button class="logout-button" @click="signOut()"><LogOut :size="17" /> Se déconnecter</button>
        <div class="sidebar-footer">COTI. <span>·</span> SUIVI DES COTISATIONS</div>
      </div>
    </aside>

    <main id="top" class="main-area">
      <header class="topbar">
        <div class="breadcrumb"><span>Mon espace</span><ChevronDown :size="14" /><strong>Vue d’ensemble</strong></div>
        <div class="topbar-right"><span class="today-label">{{ new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()) }}</span><button class="mobile-logout" type="button" aria-label="Se déconnecter" title="Se déconnecter" @click="signOut()"><LogOut :size="19" /></button><span class="admin-avatar">A</span></div>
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
            <div class="secure-note"><ShieldCheck :size="15" /><span>Les données restent dans le stockage de ce navigateur.</span></div>
          </article>

          <article class="panel payments-panel">
            <div class="payments-heading">
              <div><div class="heading-title-row"><h2>Derniers paiements</h2><span class="count-pill">{{ payments.length }}</span></div><p>Historique des cotisations reçues.</p></div>
              <div class="payments-tools">
                <div class="export-actions">
                  <button class="export-button" type="button" :disabled="!payments.length" title="Télécharger une sauvegarde complète" aria-label="Télécharger une sauvegarde JSON" @click="exportJson"><Download :size="14" /><span>JSON</span></button>
                  <button class="export-button" type="button" :disabled="!payments.length" title="Exporter pour ouvrir dans un tableur" aria-label="Exporter les paiements en CSV" @click="exportCsv"><FileSpreadsheet :size="14" /><span>CSV</span></button>
                </div>
                <div class="search-box"><Search :size="16" /><input v-model="search" type="search" placeholder="Rechercher…" aria-label="Rechercher un membre" /></div>
              </div>
            </div>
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
        <footer class="page-footer"><span>Une gestion simple pour votre groupe.</span><span><span class="footer-green-dot"></span> Stockage local · ce navigateur</span></footer>
      </div>
    </main>
  </div>
</template>
