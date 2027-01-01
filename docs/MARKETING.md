# SEO, Google e marketing

## Posicionamento
**Frase central:** limpe os metadados de fotos, vídeos, PDFs e documentos sem enviar o arquivo.

Três diferenças que valem repetir em todo texto, porque são verificáveis:

1. O arquivo não sai do aparelho. Funciona até sem internet.
2. Aceita vídeo e áudio, além de foto, PDF e Office, até 1 GB.
3. É grátis, sem cadastro e sem perda de qualidade.

Em uma busca em português feita em 31/12/2026, os resultados para remover metadados traziam ferramentas de foto e de PDF, e nenhuma de vídeo. A página de vídeos é a melhor chance de aparecer cedo.

Evite prometer anonimato. Metadado removido não esconde o que aparece na imagem, e o site explica isso em um guia próprio.

## Como o site está organizado para as buscas
| Tipo de página | Quantidade | Papel |
|---|---|---|
| Início | 1 | Busca principal e a ferramenta |
| Páginas da ferramenta | 4 | Quem já quer limpar: fotos, vídeos, PDF, Word e Excel |
| Guias | 27 | Quem tem uma dúvida. Cada guia leva à página da ferramenta certa. |
| Institucionais | 8 | Confiança: sobre, contato, ajuda, privacidade, cookies, LGPD, termos e índice de guias |

O que já sai pronto em cada página:

- título de até 65 caracteres e descrição própria, editáveis no painel;
- endereço canônico, imagem de compartilhamento e textos para redes sociais;
- dados estruturados de organização, site, trilha, aplicativo e artigo, com as datas no fuso de Brasília, como o [Google recomenda](https://developers.google.com/search/docs/appearance/structured-data/article);
- sitemap com data de atualização, robots e `ads.txt` gerados na hora;
- links entre guias do mesmo assunto e entre guia e ferramenta.

As perguntas frequentes estão no texto, sem marcação de FAQ. O Google [deixou de mostrar esse resultado especial em maio de 2026](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957), e o de passo a passo [em 2023](https://developers.google.com/search/blog/2023/08/howto-faq-changes).

## Mapa de palavras-chave
Cada busca principal tem uma única página, para que duas páginas do site não disputem a mesma posição.

| Página da ferramenta | Busca principal | Outras buscas |
|---|---|---|
| Início | remover metadados | limpar metadados; remover metadados online; apagar metadados |
| Fotos | remover metadados de fotos | tirar metadados de foto; remover exif; remover metadados de imagem |
| Vídeos | remover metadados de vídeo | remover metadados mp4; tirar localização de vídeo |
| PDF | remover metadados de pdf | limpar metadados pdf; remover autor pdf online |
| Word e Excel | remover metadados do word | remover metadados excel; limpar documento word |

<!-- palavras -->

A lista dos guias fica no cabeçalho de cada arquivo de `content/guias`, nos campos `palavra` e `outras`. O manual em HTML mostra a tabela completa.

## Search Console
1. Abra o [Search Console](https://search.google.com/search-console/) e adicione a propriedade com o endereço exato do site.
2. Escolha a verificação por etiqueta HTML. O código deste site já vem no pacote do servidor. Se for outro, cole em **Google e verificações**.
3. Em **Sitemaps**, envie `sitemap.xml`.
4. Em **Inspeção de URL**, peça a indexação do início e das quatro páginas da ferramenta.
5. Se o site antigo tinha outros endereços, confira em **Páginas** se eles redirecionam. As rotas da versão anterior já estão no `.htaccess`.

## Google Analytics 4
O identificador já vem no pacote do servidor. O Analytics só carrega depois que o visitante aceita, e não recebe nome de arquivo nem parâmetros além dos de campanha. Por isso os números serão menores que os da tela **Atividade**, que conta todas as visitas pelo próprio servidor.

## AdSense
**Situação do pacote:** fase de análise. O código de editor e o `ads.txt` já são publicados. Nenhum anúncio aparece.

### Antes de pedir a aprovação
1. Preencha responsável e e-mail público em **Configurações**.
2. Leia e aprove os 27 guias em **Revisão dos guias**. A leitura é sua: confira se concorda com cada orientação.
3. Na tela **AdSense**, resolva os itens obrigatórios da lista de prontidão.
4. Abra `seudominio.com.br/ads.txt` e confira a linha com o seu código de editor.

Não envie o `ads.txt` que estava na pasta do projeto. Além da linha correta, ele tem três linhas soltas com outros códigos (editor, Search Console e Analytics), que não são válidas nesse arquivo. O painel gera o certo.

### Pedir a aprovação
1. No [AdSense](https://www.google.com/adsense/), abra **Sites** e adicione o domínio.
2. Escolha a verificação por metatag ou por `ads.txt`. As duas já estão no ar.
3. Peça a análise e mantenha o site como está até a resposta.

O Google decide. Ele avalia [conteúdo próprio, útil e fácil de navegar](https://support.google.com/adsense/answer/7299563?hl=pt-BR), e não informa um número mínimo de páginas ou de visitas.

### Depois de aprovado
1. No AdSense, abra **Privacidade e mensagens** e ative a mensagem de consentimento. Para visitantes da Europa, do Reino Unido e da Suíça ela é [obrigatória e precisa ser certificada](https://support.google.com/adsense/answer/13554116?hl=pt-BR). A do próprio Google serve.
2. Crie dois blocos de anúncio responsivos: um para o meio do guia e outro para o fim.
3. No painel, mude a situação para **Aprovado**, escolha **Blocos fixos responsivos**, cole os dois números e marque que configurou a privacidade.
4. Abra um guia em janela anônima e confira. Nunca clique nos próprios anúncios.

Deixe os anúncios só nos guias. Perto do botão de baixar eles geram clique acidental, e isso pode [suspender a conta](https://support.google.com/adsense/answer/1346295?hl=pt-BR). Nas páginas com anúncio o site usa a [política de segurança que o AdSense exige](https://support.google.com/adsense/answer/16283098).

### Se algo der errado
| Sinal | O que conferir |
|---|---|
| Site não verificado | Endereço com e sem `www`, redirecionamento e se a página inicial está visível nas buscas |
| `ads.txt` não encontrado | Arquivo fixo antigo na pasta pública e cache da hospedagem |
| "Conteúdo de baixo valor" | Acrescente casos reais aos guias mais visitados. Peça nova análise só depois de mudar algo. |
| Aprovado e sem anúncio | Situação no painel, números dos blocos, guia aprovado e bloqueador do seu navegador |

## Plano dos primeiros 90 dias
### Semana 1: base
1. Publicar, resolver a lista **Para fazer** e enviar o sitemap.
2. Instalar o aplicativo no próprio celular e limpar um arquivo de cada tipo.
3. Pedir a indexação das cinco páginas principais.
4. Pedir a análise do AdSense.

### Semanas 2 a 4: primeiras visitas
1. Gravar um vídeo curto mostrando o GPS de uma foto no mapa e a mesma foto depois da limpeza. Use uma foto feita em lugar público.
2. Publicar o vídeo no Instagram, no TikTok e no YouTube com o link da página de fotos.
3. Responder dúvidas reais em comunidades de fotografia, direito, RH e segurança, com o guia que resolve a pergunta. Sem repetir o mesmo texto.
4. Sugerir a ferramenta a listas de utilidades gratuitas e de software livre.

### Meses 2 e 3: autoridade
1. Escrever um guia por quinzena a partir das buscas que o Search Console mostrar.
2. Oferecer um texto a blogs de advocacia, imprensa e escolas sobre arquivos e LGPD.
3. Acrescentar um caso real, com imagem de tela, aos cinco guias mais vistos.
4. Rever título e descrição das páginas com muitas impressões e poucos cliques.

### Datas para aproveitar
| Data | Gancho |
|---|---|
| 28 de janeiro | Dia Internacional da Proteção de Dados |
| Segunda terça-feira de fevereiro | Dia da Internet Segura |
| Março a maio | Envio de documentos do Imposto de Renda por e-mail |
| Férias de julho e dezembro | Fotos de viagem com localização |
| Novembro | Black Friday: fotos de produtos anunciados de casa |

## Rotina
| Quando | O que fazer |
|---|---|
| Toda semana | Ler **Mensagens** e o Search Console. Anotar dúvidas que ainda não têm guia. |
| Todo mês | Comparar buscas, cliques e limpezas concluídas. Ajustar dois títulos. |
| A cada três meses | Rever guias, políticas e links externos. Testar a restauração de um backup. |

## O que acompanhar
| Número | Onde | Para que serve |
|---|---|---|
| Limpezas concluídas por visita | Atividade | Mostra se a pessoa conseguiu usar |
| Recusas por formato | Atividade, resultado **Recusado** | Mostra que formato falta |
| Impressões e posição por busca | Search Console | Mostra que assunto escrever |
| Cliques por campanha | Analytics, com **Links de campanha** | Mostra que canal funciona |

## Textos prontos
**Descrição curta (até 80 caracteres)**

> Limpe metadados de fotos, vídeos e documentos sem enviar o arquivo.

**Publicação sobre fotos**

> Uma foto tirada em casa pode levar o endereço da sua casa junto. Antes de anunciar, vender ou postar, apague a localização. É grátis e a foto não sai do seu celular.

**Publicação sobre documentos**

> O PDF que você mandou ao cliente mostra quem escreveu, em que programa e quando? Abra as propriedades do arquivo e veja. Dá para apagar em segundos, sem enviar o documento a ninguém.

**Publicação sobre vídeos**

> Vídeo de celular guarda o lugar e a hora da gravação. O de drone guarda o voo inteiro. Remova antes de publicar, sem perder qualidade, em arquivos de até 1 GB.

**Mensagem para blogs e imprensa**

> Olá. Criei uma ferramenta brasileira e gratuita que remove metadados de fotos, vídeos, PDFs e documentos do Office no próprio navegador. O arquivo não é enviado, o que dá para confirmar desligando a internet. O código é aberto. Se fizer sentido para os seus leitores, posso explicar os cuidados mais comuns ou preparar um exemplo.
