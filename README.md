# APSAN Website Management

Painel administrativo próprio da APSAN, LDA, com acesso direto e sem ecrã de login.

## Funcionalidades
- Dashboard com contagem de serviços, publicações e vídeos;
- Criar, editar, pesquisar e eliminar serviços;
- Criar, editar, pesquisar e eliminar notícias e artigos;
- Criar, editar, pesquisar e eliminar páginas institucionais com modelos, editor Markdown, pré-visualização e URLs por slug;
- Editor de texto simples com negrito, itálico, títulos e listas;
- Pré-visualização antes de publicar;
- Carregamento de imagens diretamente do telemóvel/computador (PNG, JPG, WEBP e GIF, até 8 MB);
- Adicionar vídeos públicos do YouTube com validação do link e pré-visualização;
- Marcar conteúdos como publicados ou rascunhos;
- Atualizar a lista de conteúdos a partir do repositório.

## Acesso e gravação
O painel não exige login para ser aberto ou consultado. Para gravar conteúdos CMS e aplicar alterações visuais às páginas reais do website, são necessárias autorizações de escrita.

Em **Definições de publicação**, configure dois tokens independentes: um com permissão Contents: Read and write no repositório `mateus-max/Website-Management` e outro com a mesma permissão no repositório `apsanlda1-ctrl/APSAN-LDA`. Cada token fica apenas no `sessionStorage` da sessão atual do navegador. Não são colocados no código nem enviados ao website. Esta separação permite usar tokens Fine-grained pertencentes a cada proprietário de repositório.

**Atenção:** como o painel é de acesso direto, qualquer pessoa pode abrir a interface. Não introduza nem deixe ativa a autorização de publicação num dispositivo partilhado ou não confiável.

## Integração com o site oficial
O site https://apsanlda.com consulta os conteúdos publicados através de `apsan-sync.js`.

Pastas:
- `content/services`: serviços;
- `content/posts`: notícias e artigos;
- `content/videos`: vídeos YouTube;
- `public/uploads`: imagens carregadas.

Depois de guardar no GitHub, o site apresenta os conteúdos marcados como publicados na próxima leitura da fonte, sujeito à atualização da cache do GitHub/CDN. As páginas institucionais publicadas podem ser abertas através de `https://apsanlda.com/?page=slug-da-pagina`, usando o slug definido no painel.

## Publicação do painel
O ficheiro `index.html` é a interface do painel. Para o abrir publicamente, o GitHub Pages deve estar ativado neste repositório e configurado para publicar a branch `main` a partir da raiz.


## Integração Zoho Mail (Cloudflare Worker)

O painel inclui a secção **E-mail corporativo**, com interface para ligar a conta Zoho por OAuth 2.0 e consultar pastas/mensagens, pesquisar, abrir mensagens, escrever e enviar e-mails. O backend fica em `cloudflare/zoho-mail-worker/src/index.js`; o painel em `email-admin.js`.

### Configuração obrigatória antes de utilizar

Esta integração não fica activa apenas com o GitHub Pages. É necessário publicar o Worker na conta Cloudflare da APSAN e registar uma aplicação Server-based no Zoho API Console.

1. Criar uma namespace **Workers KV** chamada `MAIL_TOKENS` e copiar o respetivo ID para `cloudflare/zoho-mail-worker/wrangler.toml`, substituindo `SUBSTITUIR_PELO_ID_DO_KV`.
2. No Zoho API Console, criar uma aplicação do tipo **Server-based Applications**. Configurar como Redirect URI exactamente o endereço `https://SEU-WORKER.workers.dev/auth/callback`.
3. Na configuração do Worker, adicionar estes secrets:
   - `ZOHO_CLIENT_ID`: Client ID da aplicação Zoho;
   - `ZOHO_CLIENT_SECRET`: Client Secret da aplicação Zoho;
   - `TOKEN_ENCRYPTION_KEY`: chave aleatória base64 de 32 bytes (gerar com `openssl rand -base64 32`).
4. Confirmar as variáveis `FIREBASE_PROJECT_ID`, `FRONTEND_ORIGIN`, `ZOHO_ACCOUNTS_BASE`, `ZOHO_API_BASE` e `ZOHO_REDIRECT_URI` no `wrangler.toml`. Os endereços Zoho devem corresponder ao data center onde a conta está alojada; os valores .com são apenas o padrão inicial.
5. Publicar o Worker com Wrangler a partir da raiz do repositório: `npx wrangler deploy --config cloudflare/zoho-mail-worker/wrangler.toml`.
6. No `index.html`, substituir o valor vazio de `window.APSAN_ZOHO_API` pelo URL HTTPS do Worker, por exemplo `https://SEU-WORKER.workers.dev`, e publicar a alteração no GitHub Pages.
7. No Zoho, autorizar a aplicação através do botão **Ligar ao Zoho Mail** no painel.

### Segurança

- O Worker valida o Firebase ID token e limita o acesso ao administrador `eduardo.gabriel@apsanlda.com`.
- O Client Secret e os tokens Zoho não são colocados no JavaScript do painel.
- O refresh token é cifrado com AES-GCM antes de ser guardado no Workers KV.
- Nunca inserir credenciais Zoho, tokens ou segredos no GitHub, no HTML ou no Firebase Realtime Database.

### Limitações desta primeira versão

A interface já permite iniciar OAuth, listar pastas e mensagens, pesquisar, abrir conteúdo, marcar mensagens como lidas, compor, enviar e responder mensagens. O suporte a anexos, rascunhos, etiquetas, marcar como não lida e mover mensagens ainda exige implementação/teste adicional dos respectivos endpoints e payloads Zoho. O Worker e a interface ainda precisam de configuração e validação com uma conta Zoho real antes de serem considerados operacionais.
\n## Acesso ao Zoho Mail\n\nO painel disponibiliza a secção **E-mail corporativo**, que tenta apresentar `https://mail.zoho.com` num quadro incorporado (iframe). Não utiliza OAuth, tokens, Cloudflare Worker ou backend adicional.\n\n**Nota:** a incorporação depende das políticas de segurança do próprio Zoho Mail e do navegador. Se o Zoho bloquear a apresentação dentro do painel, utilize o botão **Abrir Zoho Mail numa nova aba**. O painel não consegue contornar essa restrição.\n

## Gestão das páginas existentes do website

A secção **Páginas do website** lê as páginas reais do repositório `apsanlda1-ctrl/APSAN-LDA` e apresenta-as num editor visual. Inclui a página inicial (`index.html`), Publicações (`publicacoes.html` e `publicacoes/index.html`), Produtos e serviços (`produtos.html` e `produtos/index.html`), Vídeos (`videos.html`) e Canal (`canal/index.html`).

O botão **Editar** abre uma pré-visualização da própria página. O administrador pode activar **Editar textos** e alterar directamente os textos visíveis, incluindo cabeçalho, secções e rodapé; pode seleccionar imagens para as substituir por um endereço público ou por uma imagem da Biblioteca de Multimédia; e pode pré-visualizar antes de guardar. O botão **Guardar e aplicar alterações** actualiza o ficheiro original no repositório oficial, mantendo o URL da página e preservando os estilos e scripts existentes. O editor não apresenta nem exige a edição de código HTML. Para publicar é obrigatório configurar o token específico de `apsanlda1-ctrl/APSAN-LDA` em Definições de publicação.
