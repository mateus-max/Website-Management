import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getDatabase, ref, get, set, push, onValue } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyBe28uhKKzOycocioX0YyyUZ0jmODDAnCM",
  authDomain: "apsan-web-manegment.firebaseapp.com",
  databaseURL: "https://apsan-web-manegment-default-rtdb.firebaseio.com",
  projectId: "apsan-web-manegment",
  storageBucket: "apsan-web-manegment.firebasestorage.app",
  messagingSenderId: "1026894206568",
  appId: "1:1026894206568:web:a8896e7caf7f14d6118ddd"
};
const app = getApps().find(x => x.name === "[DEFAULT]") || initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const ADMIN = "eduardo.gabriel@apsanlda.com";
const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let currentRates = null;
let ready = false;

function money(value, currency) {
  return new Intl.NumberFormat("pt-AO", { maximumFractionDigits: 2 }).format(value) + " " + currency;
}
function renderRates(data) {
  currentRates = data || null;
  const nad = $("exchangeNadToKz"), kz = $("exchangeKzToNad"), stamp = $("exchangeUpdated");
  if (nad) nad.textContent = Number(data?.nadToKz) > 0 ? money(Number(data.nadToKz), "Kz") : "—";
  if (kz) kz.textContent = Number(data?.kzToNad) > 0 ? money(Number(data.kzToNad), "NAD") : "—";
  if (stamp) stamp.textContent = data?.updatedAt ? "Última actualização: " + new Date(data.updatedAt).toLocaleString("pt-AO") : "Ainda não foi publicado um câmbio.";
  if ($("exchangeNadInput") && document.activeElement !== $("exchangeNadInput")) $("exchangeNadInput").value = data?.nadToKz ?? "";
  if ($("exchangeKzInput") && document.activeElement !== $("exchangeKzInput")) $("exchangeKzInput").value = data?.kzToNad ?? "";
  if ($("exchangeStatus")) $("exchangeStatus").textContent = data ? "Câmbio publicado e sincronizado em tempo real." : "Preencha as taxas para publicar o câmbio do dia.";
}
function renderExchangeModule() {
  $("view").innerHTML = `
    <section class="exchange-admin">
      <div class="exchange-admin-hero">
        <div><span class="exchange-kicker">APSAN · ANGOLA — NAMÍBIA</span><h2>Gestão de câmbio</h2><p>Actualize as taxas do dia. Depois de guardar, o website oficial recebe os novos valores automaticamente.</p></div>
        <div class="exchange-hero-icon">⇄</div>
      </div>
      <div class="exchange-admin-grid">
        <article class="exchange-rate-card"><span>1 NAD equivale a</span><strong id="exchangeNadToKz">—</strong><small>NAD → Kwanza (AOA)</small></article>
        <article class="exchange-rate-card"><span>1 Kwanza equivale a</span><strong id="exchangeKzToNad">—</strong><small>Kwanza (AOA) → NAD</small></article>
      </div>
      <div class="exchange-editor">
        <div class="exchange-editor-heading"><div><span class="exchange-kicker">ACTUALIZAÇÃO DIÁRIA</span><h3>Editar taxas de câmbio</h3><p>Introduza o valor equivalente de uma unidade da moeda de origem.</p></div><span class="exchange-live-pill">● Sincronização activa</span></div>
        <div class="exchange-fields">
          <label>1 NAD = <span>Kwanzas (AOA)</span><input id="exchangeNadInput" type="number" min="0.000001" step="any" placeholder="Ex.: 67"></label>
          <label>1 Kwanza (AOA) = <span>Dólares namibianos (NAD)</span><input id="exchangeKzInput" type="number" min="0.000001" step="any" placeholder="Introduza a taxa inversa"></label>
        </div>
        <div class="exchange-save-row"><small id="exchangeUpdated">A carregar o câmbio actual…</small><button type="button" class="btn primary" id="exchangeSaveBtn">Guardar câmbio do dia</button></div>
        <div class="exchange-admin-status" id="exchangeStatus" role="status">A verificar permissões…</div>
      </div>
      <div class="exchange-note"><strong>Nota:</strong> As taxas são definidas manualmente pela APSAN. O website apresenta os valores guardados aqui, sem recorrer a uma cotação automática de terceiros.</div>
    </section>`;
  const style = document.createElement("style");
  style.textContent = `
  .exchange-admin{max-width:1120px;margin:0 auto;color:#102b55}.exchange-admin-hero{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:28px 32px;border-radius:20px;background:linear-gradient(115deg,#061d42,#0a4d91);color:white}.exchange-kicker{font-size:10px;font-weight:900;letter-spacing:1.6px;color:#e9bd52}.exchange-admin-hero h2{font-size:30px;margin:8px 0}.exchange-admin-hero p{font-size:13px;color:#d6e7fa;line-height:1.6;max-width:650px}.exchange-hero-icon{font-size:58px;color:#f4c85b}.exchange-admin-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:18px 0}.exchange-rate-card,.exchange-editor,.exchange-note{background:#fff;border:1px solid #dce7f6;border-radius:17px;padding:20px;box-shadow:0 7px 20px #0a32600a}.exchange-rate-card span,.exchange-rate-card small{display:block;color:#74859b;font-size:12px}.exchange-rate-card strong{display:block;font-size:27px;color:#092e68;margin:8px 0}.exchange-editor-heading{display:flex;justify-content:space-between;gap:14px;align-items:center}.exchange-editor h3{font-size:20px;margin:5px 0;color:#092e68}.exchange-editor p{font-size:12px;color:#7789a0}.exchange-live-pill{font-size:10px;font-weight:800;color:#087d53;background:#e7f8ef;padding:8px 10px;border-radius:20px;white-space:nowrap}.exchange-fields{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:22px 0}.exchange-fields label{font-size:13px;font-weight:800;color:#25466c}.exchange-fields label span{font-weight:500;color:#71839a}.exchange-fields input{display:block;margin-top:8px;height:50px}.exchange-save-row{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #e7edf5;padding-top:17px}.exchange-save-row small{font-size:11px;color:#7a8ca2}.exchange-admin-status{margin-top:13px;font-size:12px;color:#55708f}.exchange-note{margin-top:15px;font-size:12px;line-height:1.6;color:#526982}.exchange-note strong{color:#173b68}@media(max-width:650px){.exchange-admin-hero{padding:22px 18px}.exchange-admin-hero h2{font-size:24px}.exchange-hero-icon{font-size:40px}.exchange-admin-grid,.exchange-fields{grid-template-columns:1fr}.exchange-rate-card strong{font-size:24px}.exchange-editor-heading{align-items:flex-start;flex-direction:column}.exchange-save-row{align-items:stretch;flex-direction:column}.exchange-save-row button{width:100%}}`;
  $("view").appendChild(style);
  renderRates(currentRates);
  $("exchangeSaveBtn").onclick = saveRates;
}
async function saveRates() {
  const nadToKz = Number($("exchangeNadInput").value);
  const kzToNad = Number($("exchangeKzInput").value);
  if (!(nadToKz > 0) || !(kzToNad > 0) || !Number.isFinite(nadToKz) || !Number.isFinite(kzToNad)) {
    $("exchangeStatus").textContent = "Introduza duas taxas numéricas superiores a zero.";
    return;
  }
  const button = $("exchangeSaveBtn");
  button.disabled = true; button.textContent = "A guardar…";
  try {
    const user = auth.currentUser;
    if (!user || user.email?.toLowerCase() !== ADMIN) throw new Error("Apenas o administrador autorizado pode actualizar o câmbio.");
    const now = Date.now();
    const payload = { nadToKz, kzToNad, updatedAt: now, updatedBy: user.email, currencyBase: "NAD/AOA" };
    await set(ref(db, "apsanExchangeRates/current"), payload);
    await set(push(ref(db, "apsanExchangeRates/history")), payload);
    renderRates(payload);
    $("exchangeStatus").textContent = "Câmbio guardado com sucesso. O website oficial será actualizado em tempo real.";
  } catch (error) {
    $("exchangeStatus").textContent = "Não foi possível guardar: " + error.message;
  } finally {
    button.disabled = false; button.textContent = "Guardar câmbio do dia";
  }
}
window.apsanOpenExchangeRates = async function() {
  const fb = window.apsanFirebase;
  if (!fb) throw new Error("A ligação Firebase ainda está a iniciar. Tente novamente.");
  renderExchangeModule();
  if (!ready) {
    ready = true;
    onValue(ref(db, "apsanExchangeRates/current"), snap => renderRates(snap.val()), error => {
      if ($("exchangeStatus")) $("exchangeStatus").textContent = "Erro ao ler as taxas: " + error.message;
    });
  }
};
onAuthStateChanged(auth, user => {
  if (user && user.email?.toLowerCase() === ADMIN) {
    window.apsanExchangeAdminReady = true;
  }
});
