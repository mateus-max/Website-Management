/* APSAN — acesso incorporado ao Zoho Mail, sem API, OAuth ou tokens. */
(function(){
  const MAIL_URL = "https://mail.zoho.com";
  const css = `
    .zoho-frame-shell{display:flex;flex-direction:column;gap:12px;width:100%;height:calc(100vh - 150px);min-height:520px}
    .zoho-frame-note{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 15px;border:1px solid #dce7f6;border-radius:12px;background:#f4f8ff;color:#315477;font-size:13px}
    .zoho-frame-note a{display:inline-flex;align-items:center;justify-content:center;padding:10px 15px;border-radius:9px;background:#0868e8;color:#fff;text-decoration:none;font-weight:750;white-space:nowrap}
    .zoho-frame{width:100%;flex:1;min-height:420px;border:1px solid #dce7f6;border-radius:14px;background:#fff}
    @media(max-width:700px){.zoho-frame-shell{height:calc(100vh - 125px);min-height:480px}.zoho-frame-note{align-items:flex-start}.zoho-frame-note a{width:100%}}
  `;
  function render(){
    const view=document.getElementById("view");
    if(!view)return;
    if(!document.getElementById("zohoEmbedStyles")){
      const style=document.createElement("style");style.id="zohoEmbedStyles";style.textContent=css;document.head.appendChild(style);
    }
    view.innerHTML=`
      <div class="panel-head"><div><h3>E-mail corporativo</h3><p>Aceda à sua caixa de correio Zoho dentro do painel APSAN.</p></div></div>
      <div class="zoho-frame-shell">
        <div class="zoho-frame-note">
          <span>O Zoho Mail pode impedir a abertura dentro de outros sites. Se o quadro abaixo não carregar, abra o serviço numa nova aba.</span>
          <a href="${MAIL_URL}" target="_blank" rel="noopener noreferrer">Abrir Zoho Mail numa nova aba ↗</a>
        </div>
        <iframe class="zoho-frame" src="${MAIL_URL}" title="Zoho Mail" allow="clipboard-read; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>`;
  }
  window.apsanOpenZohoMail=render;
})();
