/* APSAN CMS bridge — reads public content from Website-Management */
(function () {
  "use strict";
  const OWNER = "mateus-max";
  const REPO = "Website-Management";
  const BRANCH = "main";
  const API = "https://api.github.com/repos/" + OWNER + "/" + REPO + "/contents/";
  const RAW = "https://raw.githubusercontent.com/" + OWNER + "/" + REPO + "/" + BRANCH + "/";
  const esc = (v) => String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const asset = (v) => {
    if (!v) return "";
    if (/^https?:\/\//i.test(v) || v.startsWith("data:")) return v;
    return RAW + "public/" + (v.startsWith("/") ? v.slice(1) : v);
  };
  function parseMarkdown(text) {
    const match = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
    const meta = {};
    let body = "";
    if (match) {
      body = match[2] || "";
      match[1].split(/\r?\n/).forEach(line => {
        const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if (!m) return;
        let value = m[2].trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        meta[m[1]] = value;
      });
    } else body = text;
    meta.body = meta.body || body;
    return meta;
  }
  const isPublished = item => ["true","yes","1"].includes(String(item.published || "").toLowerCase());
  async function loadCollection(folder) {
    try {
      const res = await fetch(API + folder + "?ref=" + BRANCH, {cache:"no-store", headers:{"Accept":"application/vnd.github+json"}});
      if (!res.ok) return [];
      const files = await res.json();
      return Promise.all(files.filter(f => f.type === "file" && /\.md$/i.test(f.name)).map(async f => {
        const r = await fetch(f.download_url + "?v=" + Date.now(), {cache:"no-store"});
        if (!r.ok) return null;
        const data = parseMarkdown(await r.text());
        data._filename = f.name;
        return data;
      }));
    } catch (e) {
      console.warn("[APSAN CMS] Não foi possível carregar " + folder, e);
      return [];
    }
  }
  function serviceCard(item, index) {
    const icon = item.icon ? '<i class="' + esc(item.icon) + '"></i>' : '<i class="fas fa-briefcase"></i>';
    const image = item.image ? '<img src="' + esc(asset(item.image)) + '" alt="' + esc(item.title) + '" loading="lazy">' : "";
    return '<article class="service-card apsan-cms-card">' +
      (image ? '<div class="apsan-cms-image">' + image + '</div>' : '<div class="apsan-cms-icon">' + icon + '</div>') +
      '<h3>' + esc(item.title) + '</h3><p>' + esc(item.summary || "") + '</p>' +
      (item.price ? '<strong class="apsan-cms-price">' + esc(item.price) + '</strong>' : '') +
      (item.details ? '<details><summary>Ver detalhes</summary><p>' + esc(item.details) + '</p></details>' : '') +
      '</article>';
  }
  function postCard(item) {
    const image = item.coverImage || item.image;
    const body = String(item.body || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return '<article class="apsan-cms-post">' +
      (image ? '<img src="' + esc(asset(image)) + '" alt="' + esc(item.title) + '" loading="lazy">' : '') +
      '<div class="apsan-cms-post-body"><small>' + esc(item.category || "Notícias APSAN") + (item.date ? " · " + esc(item.date) : "") + '</small>' +
      '<h3>' + esc(item.title) + '</h3><p>' + esc(item.excerpt || body.slice(0,190)) + '</p>' +
      (body ? '<details><summary>Ler publicação</summary><p>' + esc(body) + '</p></details>' : '') +
      '</div></article>';
  }
  function youtubeId(url) {
    try {
      const u = new URL(url);
      if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).split("/")[0];
      if (u.hostname.includes("youtube.com")) return u.searchParams.get("v") || (u.pathname.match(/\/embed\/([^/]+)/) || [])[1] || (u.pathname.match(/\/shorts\/([^/]+)/) || [])[1];
    } catch (_) {}
    return null;
  }
  function videoCard(item) {
    const id = youtubeId(item.url || "");
    if (!id) return "";
    return '<article class="apsan-cms-video"><div class="apsan-cms-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '" title="' + esc(item.title) + '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><div class="apsan-cms-video-copy"><h3>' + esc(item.title) + '</h3><p>' + esc(item.description || "") + '</p></div></article>';
  }
  function markdownHtml(source) {
    const lines=String(source||"").split(/\r?\n/),out=[];let list=false;
    const closeList=()=>{if(list){out.push("</ul>");list=false;}};
    lines.forEach(line=>{
      const t=line.trim();
      if(!t){closeList();return;}
      if(/^### /.test(t)){closeList();out.push("<h3>"+esc(t.slice(4))+"</h3>");}
      else if(/^## /.test(t)){closeList();out.push("<h2>"+esc(t.slice(3))+"</h2>");}
      else if(/^# /.test(t)){closeList();out.push("<h1>"+esc(t.slice(2))+"</h1>");}
      else if(/^- /.test(t)){if(!list){out.push("<ul>");list=true;}out.push("<li>"+esc(t.slice(2))+"</li>");}
      else {closeList();out.push("<p>"+esc(t).replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/\*(.*?)\*/g,"<em>$1</em>")+"</p>");}
    });closeList();return out.join("");
  }
  function renderDynamicPage(pages) {
    const slug=new URLSearchParams(window.location.search).get("page");
    if(!slug)return;
    const page=pages.find(p=>p.slug===slug&&isPublished(p));
    const host=document.querySelector("main")||document.body;
    const box=document.createElement("article");box.id="apsanCmsDynamicPage";
    const style=document.createElement("style");style.textContent="#apsanCmsDynamicPage{max-width:1080px;margin:38px auto;padding:38px 28px;background:#fff;border:1px solid #e3eaf2;border-radius:18px;box-shadow:0 12px 35px #102d500d;color:#203c5d;min-height:45vh}#apsanCmsDynamicPage h1{font-size:clamp(28px,4vw,42px);color:#0b3265;margin:0 0 12px}#apsanCmsDynamicPage h2{color:#0b3265;margin:28px 0 10px}#apsanCmsDynamicPage h3{color:#174a7e;margin:22px 0 8px}#apsanCmsDynamicPage p,#apsanCmsDynamicPage li{line-height:1.8;color:#526982}#apsanCmsDynamicPage .apsan-page-summary{font-size:17px;color:#71839b;border-bottom:1px solid #e6edf5;padding-bottom:22px;margin-bottom:24px}#apsanCmsDynamicPage .apsan-page-back{display:inline-block;margin-top:28px;color:#075fc4;font-weight:700;text-decoration:none}@media(max-width:700px){#apsanCmsDynamicPage{margin:15px;padding:22px 17px;border-radius:12px}}";
    document.head.appendChild(style);
    if(!page){box.innerHTML="<h1>Página não encontrada</h1><p>Esta página não existe ou ainda não está publicada.</p><a class='apsan-page-back' href='"+esc(window.location.pathname)+"'>← Voltar ao início</a>";}
    else{document.title=(page.title||"Página")+" | APSAN, LDA";box.innerHTML="<h1>"+esc(page.title||"")+"</h1>"+(page.summary?"<div class='apsan-page-summary'>"+esc(page.summary)+"</div>":"")+"<div class='apsan-page-content'>"+markdownHtml(page.body||"")+"</div><a class='apsan-page-back' href='"+esc(window.location.pathname)+"'>← Voltar ao início</a>";}
    host.insertBefore(box,host.firstChild);
    document.body.classList.add("apsan-cms-page-mode");
    ["#home","#services","#home-posts","#postsPageContainer","#about","#contact","#apsanCmsVideos"].forEach(sel=>document.querySelectorAll(sel).forEach(el=>{if(el!==box)el.style.display="none";}));
  }
  async function init() {
    const [services, posts, videos, pages] = await Promise.all([
      loadCollection("content/services"), loadCollection("content/posts"), loadCollection("content/videos"), loadCollection("content/pages")
    ]);
    const liveServices = services.filter(isPublished);
    const livePosts = posts.filter(isPublished).sort((a,b) => String(b.date || "").localeCompare(String(a.date || "")));
    const liveVideos = videos.filter(isPublished);
    renderDynamicPage(pages);
    const serviceSection = document.querySelector("#services");
    if (serviceSection && liveServices.length) {
      let box = document.getElementById("apsanCmsServices");
      if (!box) {
        box = document.createElement("div");
        box.id = "apsanCmsServices";
        box.className = "apsan-cms-services";
        box.innerHTML = '<h2>Outros serviços e soluções</h2><div class="apsan-cms-service-grid"></div>';
        serviceSection.appendChild(box);
      }
      box.querySelector(".apsan-cms-service-grid").innerHTML = liveServices.map(serviceCard).join("");
    }
    const postsHost = document.getElementById("postsPageContainer");
    if (postsHost && livePosts.length) {
      let box = document.getElementById("apsanCmsPosts");
      if (!box) { box = document.createElement("div"); box.id = "apsanCmsPosts"; box.className = "apsan-cms-posts"; postsHost.appendChild(box); }
      box.innerHTML = livePosts.map(postCard).join("");
    }
    if (liveVideos.length) {
      let section = document.getElementById("apsanCmsVideos");
      if (!section) {
        section = document.createElement("section");
        section.id = "apsanCmsVideos";
        section.className = "apsan-cms-video-section";
        const home = document.querySelector("#home");
        const postsSection = document.getElementById("home-posts");
        if (postsSection && postsSection.parentNode) postsSection.insertAdjacentElement("afterend", section);
        else if (home) home.appendChild(section);
      }
      section.innerHTML = '<div class="apsan-cms-section-heading"><h2><i class="fab fa-youtube"></i> Vídeos da APSAN</h2><p>Conheça as nossas atividades, serviços e soluções em vídeo.</p></div><div class="apsan-cms-video-grid">' + liveVideos.map(videoCard).join("") + '</div>';
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
