/**
 * APSAN Zoho Mail gateway — Cloudflare Worker
 * Required bindings/secrets:
 * KV namespace MAIL_TOKENS
 * Secrets: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, TOKEN_ENCRYPTION_KEY (base64 32-byte key)
 * Vars: FRONTEND_ORIGIN, ZOHO_ACCOUNTS_BASE, ZOHO_API_BASE, FIREBASE_PROJECT_ID, ZOHO_REDIRECT_URI
 */
const ADMIN_EMAIL="eduardo.gabriel@apsanlda.com";
const DEFAULT_SCOPES="ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.READ,ZohoMail.messages.CREATE,ZohoMail.messages.UPDATE";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function cors(req,env){const origin=req.headers.get("Origin")||"";const allowed=env.FRONTEND_ORIGIN||"https://mateus-max.github.io";return {"Access-Control-Allow-Origin":origin===allowed?origin:allowed,"Access-Control-Allow-Methods":"GET,POST,PUT,OPTIONS","Access-Control-Allow-Headers":"Authorization,Content-Type","Access-Control-Max-Age":"86400","Vary":"Origin"}}
function response(data,status,req,env){const h=new Headers(json(data,status).headers);Object.entries(cors(req,env)).forEach(([k,v])=>h.set(k,v));return new Response(JSON.stringify(data),{status,headers:h})}
function b64u(s){return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_")}
function fromB64u(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((s.length+3)%4)),c=>c.charCodeAt(0))}
async function verifyFirebase(req,env){
 const h=req.headers.get("Authorization")||"",token=h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)throw new Error("Sessão administrativa não fornecida.");
 const [head,payload,sig]=token.split(".");if(!head||!payload||!sig)throw new Error("Token de sessão inválido.");
 const hd=JSON.parse(new TextDecoder().decode(fromB64u(head))),p=JSON.parse(new TextDecoder().decode(fromB64u(payload)));
 const project=env.FIREBASE_PROJECT_ID||"apsan-web-manegment",now=Math.floor(Date.now()/1000);
 if(p.aud!==project||p.iss!=="https://securetoken.google.com/"+project||p.exp<now||p.iat>now+60||p.email!==ADMIN_EMAIL||p.email_verified!==true)throw new Error("Acesso restrito ao administrador APSAN.");
 const keys=await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com").then(r=>r.json());
 const jwk=keys.keys.find(k=>k.kid===hd.kid);if(!jwk)throw new Error("Chave de autenticação Firebase não reconhecida.");
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,fromB64u(sig),new TextEncoder().encode(head+"."+payload));
 if(!valid)throw new Error("Assinatura da sessão inválida.");return p;
}
async function enc(text,env){const raw=fromB64u(env.TOKEN_ENCRYPTION_KEY);if(raw.length!==32)throw new Error("TOKEN_ENCRYPTION_KEY deve ser uma chave base64 de 32 bytes.");const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt"]);const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(text));return btoa(String.fromCharCode(...iv,...new Uint8Array(data)))}
async function dec(value,env){const raw=fromB64u(env.TOKEN_ENCRYPTION_KEY);const key=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);const all=Uint8Array.from(atob(value),c=>c.charCodeAt(0));const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:all.slice(0,12)},key,all.slice(12));return new TextDecoder().decode(data)}
const accountsBase=e=>(e.ZOHO_ACCOUNTS_BASE||"https://accounts.zoho.com").replace(/\/$/,"");
const apiBase=e=>(e.ZOHO_API_BASE||"https://mail.zoho.com").replace(/\/$/,"");
async function tokens(env){const s=await env.MAIL_TOKENS.get("zoho-refresh");if(!s)throw new Error("Zoho Mail ainda não está ligado. Use Ligar ao Zoho Mail.");return JSON.parse(await dec(s,env))}
async function saveTokens(value,env){await env.MAIL_TOKENS.put("zoho-refresh",await enc(JSON.stringify(value),env))}
async function accessToken(env){const t=await tokens(env);if(t.access_token&&t.expires_at>Date.now()+60000)return t.access_token;const body=new URLSearchParams({refresh_token:t.refresh_token,client_id:env.ZOHO_CLIENT_ID,client_secret:env.ZOHO_CLIENT_SECRET,grant_type:"refresh_token"});const r=await fetch(accountsBase(env)+"/oauth/v2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});const d=await r.json();if(!r.ok||d.error)throw new Error("Zoho não renovou a sessão: "+(d.error||r.status));const next={...t,access_token:d.access_token,expires_at:Date.now()+Number(d.expires_in||3600)*1000};await saveTokens(next,env);return next.access_token}
async function zoho(path,env,method="GET",body){const access=await accessToken(env);const r=await fetch(apiBase(env)+path,{method,headers:{"Authorization":"Zoho-oauthtoken "+access,"Accept":"application/json","Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});const raw=await r.text();let data;try{data=raw?JSON.parse(raw):{}}catch{data={raw}}if(!r.ok)throw new Error(data.data?.errorMessage||data.message||data.error||"Zoho Mail respondeu "+r.status);return data}
async function handle(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(req,env)});
 if(path==="/health")return response({ok:true,service:"APSAN Zoho Mail gateway"},200,req,env);
 if(path==="/auth/start"){
  await verifyFirebase(req,env);const state=crypto.randomUUID();await env.MAIL_TOKENS.put("oauth-state:"+state,JSON.stringify({created:Date.now()}),{expirationTtl:600});
  const q=new URLSearchParams({scope:DEFAULT_SCOPES,client_id:env.ZOHO_CLIENT_ID,response_type:"code",access_type:"offline",prompt:"consent",redirect_uri:env.ZOHO_REDIRECT_URI||"https://YOUR-WORKER.workers.dev/auth/callback",state});
  return response({url:accountsBase(env)+"/oauth/v2/auth?"+q.toString()},200,req,env)
 }
 if(path==="/auth/callback"){
  const state=url.searchParams.get("state"),code=url.searchParams.get("code");const pending=state&&await env.MAIL_TOKENS.get("oauth-state:"+state);
  if(!pending||!code)return new Response("Autorização Zoho inválida ou expirada. Volte ao painel e tente novamente.",{status:400});
  await env.MAIL_TOKENS.delete("oauth-state:"+state);
  const form=new URLSearchParams({grant_type:"authorization_code",client_id:env.ZOHO_CLIENT_ID,client_secret:env.ZOHO_CLIENT_SECRET,redirect_uri:env.ZOHO_REDIRECT_URI,code});
  const r=await fetch(accountsBase(env)+"/oauth/v2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});const d=await r.json();
  if(!r.ok||d.error||!d.refresh_token)return new Response("Não foi possível concluir a ligação Zoho: "+(d.error||"refresh token não recebido"),{status:400});
  await saveTokens({refresh_token:d.refresh_token,access_token:d.access_token,expires_at:Date.now()+Number(d.expires_in||3600)*1000},env);
  return Response.redirect((env.FRONTEND_ORIGIN||"https://mateus-max.github.io")+"/Website-Management/?mail_connected=1",302)
 }
 await verifyFirebase(req,env);
 if(path==="/api/status"){try{await tokens(env);const a=await zoho("/api/accounts",env);return response({connected:true,accounts:a.data||a},200,req,env)}catch(e){return response({connected:false,error:e.message},200,req,env)}}
 if(path==="/api/disconnect"&&req.method==="POST"){await env.MAIL_TOKENS.delete("zoho-refresh");return response({ok:true},200,req,env)}
 const account=url.searchParams.get("accountId");if(!account&&path!=="/api/accounts")return response({error:"accountId obrigatório"},400,req,env);
 if(path==="/api/accounts")return response(await zoho("/api/accounts",env),200,req,env);
 if(path==="/api/folders")return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/folders",env),200,req,env);
 if(path==="/api/messages")return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/messages/view?"+url.searchParams.toString().replace(/(^|&)accountId=[^&]*/,"").replace(/^&/,""),env),200,req,env);
 if(path==="/api/search")return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/messages/search?"+url.searchParams.toString().replace(/(^|&)accountId=[^&]*/,"").replace(/^&/,""),env),200,req,env);
 if(path==="/api/content"){const {folderId,messageId}=Object.fromEntries(url.searchParams);return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/folders/"+encodeURIComponent(folderId)+"/messages/"+encodeURIComponent(messageId)+"/content",env),200,req,env)}
 if(path==="/api/send"&&req.method==="POST"){const d=await req.json();return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/messages",env,"POST",d),200,req,env)}
 if(path==="/api/reply"&&req.method==="POST"){const d=await req.json();const id=d.messageId;delete d.messageId;return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/messages/"+encodeURIComponent(id),env,"POST",d),200,req,env)}
 if(path==="/api/update-message"&&req.method==="POST"){const d=await req.json();return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/updatemessage",env,"PUT",d),200,req,env)}
 if(path==="/api/update-thread"&&req.method==="POST"){const d=await req.json();return response(await zoho("/api/accounts/"+encodeURIComponent(account)+"/updatethread",env,"PUT",d),200,req,env)}
 return response({error:"Endpoint não encontrado"},404,req,env)
}
export default {async fetch(req,env){try{return await handle(req,env)}catch(e){const status=/Sessão|Acesso restrito|Token de sessão|Assinatura/.test(e.message)?401:500;return response({error:e.message},status,req,env)}}};
