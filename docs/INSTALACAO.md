# Instalar e atualizar

## O que vem no pacote
| Pasta | Para que serve |
|---|---|
| `metacleanfree/public_html` | O site. O conteúdo desta pasta vai para a pasta pública da hospedagem. |
| `metacleanfree/arquivos_seguros` | O núcleo do painel, as senhas e os backups. Fica ao lado da pasta pública, nunca dentro dela. |
| `github` | Código-fonte, testes e estes textos. Vai para o repositório, não para o servidor. |
| `documentacao` | Este manual em um único arquivo. |

As duas pastas do servidor já estão prontas. Não é preciso compilar nada para publicar.

## Requisitos
- PHP 8.1 ou mais novo. Prefira 8.3 ou superior: a 8.1 não recebe mais correções de segurança.
- Extensões `pdo_mysql`, `mbstring` e `openssl`. As extensões `sodium` e `zlib` melhoram os backups.
- MySQL 8 ou MariaDB 10.5 em diante, com um banco e um usuário só para o site.
- HTTPS. Sem ele o painel não abre e o registro de uso fica desligado.
- Apache ou LiteSpeed com `mod_rewrite`, o padrão da hospedagem compartilhada.

## Instalar do zero
1. Crie um banco de dados vazio e um usuário com todas as permissões nele. Anote nome, usuário e senha.
2. Envie `arquivos_seguros` para o mesmo nível da pasta pública. Exemplo: `/home/usuario/arquivos_seguros` ao lado de `/home/usuario/public_html`.
3. Envie o conteúdo de `public_html` para a pasta pública, inclusive os arquivos ocultos `.htaccess` e `.user.ini`.
4. Abra `https://seudominio.com.br/install.php` logo em seguida. Enquanto a instalação não termina, a página fica aberta a qualquer pessoa.
5. Preencha os dados do banco, o seu e-mail e uma senha de pelo menos 12 caracteres. Use uma senha diferente da senha do banco.
6. Toque em **Instalar** e depois em **Apagar instalador e abrir o painel**.
7. Na tela **Visão geral**, siga a lista **Para fazer**.

O instalador grava o endereço oficial do site e os códigos do Google que vieram no pacote do servidor. A publicidade começa na fase de análise, sem nenhum anúncio na tela.

## Atualizar uma instalação
O banco, a conta, os textos de SEO e os backups são mantidos. O site fica fora do ar durante a troca, então escolha um horário de pouco movimento.

1. No painel atual, abra **Backups**, crie um backup e guarde a chave fora do servidor.
2. Pela hospedagem, baixe uma cópia das duas pastas e do banco. Ela serve para voltar atrás.
3. Em `arquivos_seguros`, apague tudo, **menos** os itens que começam com `mcf-`. Eles guardam a senha do banco, a chave e os backups.
4. Na pasta pública, apague os arquivos da versão anterior, inclusive o `.htaccess`, que o gerenciador de arquivos costuma esconder. Se você tem outros sites ou arquivos próprios ali, preserve-os.
5. Envie as duas pastas novas, com os arquivos ocultos.
6. Abra o site. Na primeira visita ele cria o que falta no banco, ajusta os dados antigos e apaga as páginas fixas que sobraram da versão anterior. Depois abra o painel: se o banco não tiver permitido a mudança, a tela diz o que fazer.
7. Apague `install.php` da pasta pública. A tela **Diagnóstico** avisa se ele ainda estiver lá.
8. Troque o comando do agendador pelo da próxima seção.
9. Aprove os guias em **Revisão dos guias**. Os textos mudaram, então as aprovações antigas não valem.

Apagar antes de enviar é importante. Arquivos da versão anterior que não existem mais, como `Mailer.php`, `rotina.php` dentro de `core/admin` e cópias fixas de `robots.txt`, `sitemap.xml` ou `ads.txt`, podem esconder os novos.

**Senha do Gmail.** A versão anterior gravava a senha de app do Gmail em texto aberto no histórico do painel. A atualização apaga esse texto. Mesmo assim, gere uma nova senha de app na sua conta Google e revogue a antiga, porque ela pode estar em backups e cópias do banco.

## Rotina diária
Ela apaga registros com mais de 90 dias e cria o backup do dia. No agendador da hospedagem (cron), uma vez por dia:

```sh
php /home/usuario/arquivos_seguros/rotina.php
```

A tela **Diagnóstico** mostra o comando com o caminho certo do seu servidor, a data da última execução e um botão para executar na hora. O caminho mudou em relação à versão anterior.

**Horário.** O agendador da [Hostinger trabalha em UTC](https://www.hostinger.com/support/1583465-how-to-set-up-a-cron-job-at-hostinger/) e não deixa trocar. Para rodar às 3h de Brasília, programe 6h: `0 6 * * *`. Em outra hospedagem, confira qual fuso o agendador usa.

## E-mail de confirmação
As mensagens do contato chegam ao painel mesmo sem e-mail configurado. Para o visitante receber uma confirmação:

1. Na conta Google, ative a verificação em duas etapas e crie uma **senha de app**.
2. No painel, abra **E-mail**, informe a conta e a senha de 16 caracteres e salve.
3. Toque em **Enviar e-mail de teste agora**.

Em servidor próprio, outro provedor pode ser definido pelas variáveis de ambiente `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` (`tls` ou `ssl`), `SMTP_USERNAME`, `SMTP_PASSWORD` e `CONTACT_SENDER_EMAIL`.

## Conferir depois de publicar
1. Abra a página de contato. O formulário precisa aparecer. Se aparecer um texto dizendo que ele não está disponível, veja **Problemas comuns**.
2. Abra o site no celular e no computador e limpe uma foto, um vídeo e um PDF de teste.
3. Abra `/robots.txt`, `/sitemap.xml` e `/ads.txt`. Os três são gerados pelo painel.
4. Abra `https://seudominio.com.br/arquivos_seguros/`. O resultado precisa ser um erro.
5. Envie uma mensagem pela página de contato e veja se ela chegou em **Mensagens**.
6. Em **Diagnóstico**, resolva o que não estiver com **Certo**.

## Casos especiais
**Site em subpasta.** Envie `public_html` como `site.com.br/pasta/` e `arquivos_seguros` ao lado dela, também fora do acesso público. Se a pasta mãe for pública, prefira um subdomínio.

**Cloudflare ou outro proxy.** Use o SSL no modo **Completo**, para que o servidor também receba HTTPS. Depois ligue **O site está atrás da Cloudflare ou de outro proxy** em **Configurações**. Sem proxy, deixe desligado: qualquer pessoa poderia inventar o próprio endereço.

**Banco em outro servidor.** Só é aceito com conexão cifrada. Coloque o certificado da autoridade em `arquivos_seguros/mcf-mysql-ca.pem` antes de instalar.

**Nginx.** As páginas e o painel funcionam sem regra nenhuma. Faltam três endereços: `robots.txt`, `sitemap.xml` e `ads.txt` precisam chamar `arquivos.php?f=robots`, `?f=sitemap` e `?f=ads`. E `arquivos_seguros` nunca pode ser servida.

**Sem PHP.** Para um site estático, como no GitHub Pages, junte `public_html`, sem os arquivos `.php`, com o conteúdo de `arquivos_seguros/paginas`. A limpeza, os guias e o uso sem internet continuam. Painel, contato, registro, anúncios e dados para buscadores não. O fluxo do GitHub já faz essa junção.

## Problemas comuns
| Sintoma | O que fazer |
|---|---|
| Página em branco ou erro 500 | Veja o registro de erros do PHP na hospedagem. Confira a versão do PHP e se `arquivos_seguros` está no lugar certo. |
| "Falta no servidor" no instalador | Ative a extensão citada ou dê permissão de escrita à pasta `arquivos_seguros`. |
| O painel diz que não está instalado | O arquivo `mcf-config.php` não está em `arquivos_seguros`. Recupere do backup da pasta. |
| Esqueci a senha | Na tela de entrada, toque em **Esqueci minha senha** e siga as instruções. É preciso ter acesso aos arquivos da hospedagem. |
| A página de contato diz que o formulário não está disponível | A página está saindo sem passar pelo PHP. Confira se `contato/index.php` existe e se não sobrou um `contato/index.html`. Abrir o site uma vez apaga as sobras. |
| Corrigi o site, mas ainda vejo a página antiga | O navegador guardou a cópia. Recarregue com Ctrl+F5. No celular, feche a aba e abra de novo. |
| `/robots.txt`, `/sitemap.xml` ou `/ads.txt` dão erro 404 | O `.htaccess` não foi enviado ou o `mod_rewrite` está desligado. |
| O site mostra a versão antiga | Feche e abra a página. Se aparecer **Atualizar**, toque nele. |
| `/ads.txt` mostra conteúdo antigo | Apague o arquivo fixo da pasta pública. O painel gera o atual. |

| As horas parecem erradas | Em **Diagnóstico**, compare o relógio do servidor com o do seu aparelho. Se o do servidor estiver errado, só a hospedagem corrige. |

## Voltar à versão anterior
Restaure as duas pastas da cópia feita no passo 2 da atualização. O banco não precisa ser trocado: as versões anteriores ignoram as colunas novas. O ajuste antigo do ExifTool é removido na atualização e a versão anterior funciona sem ele.
