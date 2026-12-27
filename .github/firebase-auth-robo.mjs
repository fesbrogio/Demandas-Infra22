// Faz o "robô" do GitHub (backup semanal e aviso do Telegram) entrar com uma
// conta própria no Firebase. Basta importar este arquivo na primeira linha do
// script:   import './firebase-auth-robo.mjs';
//
// Ele guarda um "crachá" (token) e passa a anexá-lo automaticamente em todo
// pedido ao Firestore, sem que o resto do script precise mudar.
//
// Segredos (GitHub → Settings → Secrets and variables → Actions):
//   ROBO_EMAIL  e  ROBO_SENHA
// Se os dois NÃO estiverem definidos, o script segue sem login (isso só
// funciona enquanto as regras do Firestore ainda estiverem abertas).

const API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyAOeJwqEKzVQNtKdQgFmgo7F4w1Xl2gno8';
const EMAIL = process.env.ROBO_EMAIL;
const SENHA = process.env.ROBO_SENHA;
const fetchOriginal = globalThis.fetch.bind(globalThis);
let idToken = null;

async function login() {
  const r = await fetchOriginal(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: 'https://fesbrogio.github.io/' },
      body: JSON.stringify({ email: EMAIL, password: SENHA, returnSecureToken: true }),
    });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.idToken) {
    throw new Error(`Login do robô falhou (${j.error?.message || 'HTTP ' + r.status}). Confira os segredos ROBO_EMAIL / ROBO_SENHA e se a conta existe em Authentication.`);
  }
  idToken = j.idToken;
}

if (EMAIL && SENHA) {
  await login();
  console.log('✓ Login do robô OK');
  globalThis.fetch = async (url, opts = {}) => {
    const alvo = typeof url === 'string' ? url : (url instanceof URL ? url.href : '');
    if (!alvo.startsWith('https://firestore.googleapis.com/')) return fetchOriginal(url, opts);
    const comToken = () => {
      const h = new Headers(opts.headers || {});
      h.set('Authorization', 'Bearer ' + idToken);
      return { ...opts, headers: h };
    };
    let r = await fetchOriginal(url, comToken());
    if (r.status === 401) { await login(); r = await fetchOriginal(url, comToken()); } // token vence em 1 h
    return r;
  };
} else {
  console.warn('⚠ ROBO_EMAIL/ROBO_SENHA não definidos: acessando o Firestore SEM login (só funciona com regras abertas).');
}
