# Código, arquivo por arquivo

Cada arquivo do projeto, para que serve e o que faz cada função. O gerador da documentação falha se um arquivo ou uma função ficar sem explicação, ou se sobrar explicação de algo que não existe mais.

## src/engine/core.js
Peças comuns a todos os formatos: erros com texto para o usuário, categorias mostradas na tela, CRC e compressão nativa.
- `check`: interrompe a limpeza com um erro controlado quando a condição não vale.
- `latin`: converte bytes em texto, um byte por caractere, sem perda.
- `bytes`: faz o caminho inverso.
- `crc32`: soma de verificação usada por PNG e ZIP. Aceita cálculo em partes.
- `pump`: passa dados por um fluxo nativo do navegador, com teto de tamanho.
- `inflate`: descompacta, com proteção contra bombas de descompressão.
- `deflate`: compacta.

## src/engine/io.js
Leitura em páginas de 256 KB e montagem da cópia por trechos. É o que mantém a memória baixa.
- `page`: devolve uma página da origem, do cache ou do disco. Lê adiante quando o acesso é sequencial.
- `read`: lê um intervalo, mesmo que atravesse páginas.
- `fromBytes`: cria uma origem a partir da memória.
- `fromBlob`: cria uma origem a partir do arquivo escolhido. Só funciona no processo em segundo plano.
- `fromReader`: cria uma origem com leitura própria, usada nos testes.
- `sub`: abre uma janela menor sobre a mesma origem.
- `at`: lê um byte.
- `u16`: lê um número de 16 bits.
- `u32`: lê um número de 32 bits.
- `u64`: lê um número de 64 bits e recusa os que passam do seguro.
- `bytes`: lê um trecho.
- `tag`: lê um trecho como texto.
- `indexOf`: procura um byte com a busca nativa.
- `copy`: acrescenta à cópia um trecho do original, por referência.
- `write`: acrescenta bytes novos.
- `zeros`: acrescenta zeros sem ocupar memória.
- `append`: junta outra cópia, como uma foto interna já limpa.
- `settle`: fecha o trecho pequeno em andamento.
- `put`: corrige bytes já escritos, como um tamanho no cabeçalho.
- `close`: encerra a montagem.
- `done`: devolve a lista de trechos.
- `blob`: cria o arquivo final para baixar.
- `origin`: permite reler a cópia antes de criar o arquivo.

## src/engine/index.js
Entrada única do motor.
- `detect`: reconhece o formato pelos primeiros bytes.
- `clean`: limpa um trecho dentro de outra cópia. Usado nas mídias de documentos.
- `cleanFile`: limpa o arquivo inteiro, relê a cópia e só a libera se nada removível restar.

## src/engine/meta.js
Classifica o que será descartado, para informar na tela.
- `readExif`: lê os diretórios EXIF, anota as categorias e devolve a orientação.
- `readText`: classifica XMP e blocos de texto por amostra.
- `orientationExif`: cria um EXIF só com a orientação.
- `isMinimal`: diz se o EXIF já é o criado por este motor.

## src/engine/images.js
JPG, PNG, WebP, GIF, BMP, TIFF e JPEG 2000.
- `be16`: escreve um número de 16 bits.
- `be32`: escreve um número de 32 bits.
- `le32`: o mesmo, na ordem inversa.
- `jpeg`: copia só os segmentos de imagem, cor e rotação.
- `pngText`: classifica um bloco de texto de PNG.
- `png`: copia os blocos da lista de permissão e confere o CRC.
- `webp`: copia imagem, animação e cor, e corrige o cabeçalho.
- `jp2`: retira caixas de texto de JPEG 2000, usado em PDF digitalizado.
- `gif`: copia quadros, tempos e repetição.
- `bmp`: remonta o cabeçalho e copia os pixels.
- `tiff`: remonta o índice de cada página com os campos que desenham a imagem.

## src/engine/media.js
HEIC, HEIF, AVIF, MP4, MOV, M4V, M4A e MP3.
- `box`: lê o cabeçalho de uma caixa.
- `boxes`: lista as caixas de um trecho.
- `child`: encontra uma caixa dentro de outra.
- `iso`: troca por espaço livre as caixas que não são de conteúdo. Nada muda de lugar.
- `movie`: trata o índice de vídeo ou áudio.
- `track`: trata uma trilha: datas, gravador, telemetria.
- `chunks`: percorre os blocos de dados de uma trilha.
- `samples`: apaga os dados de uma trilha removida.
- `tracker`: reconhece legendas de drone com coordenadas.
- `items`: retira EXIF e XMP do índice de fotos HEIC e AVIF.
- `isFrame`: confere se há um quadro de áudio MP3 naquela posição.
- `mp3`: retira etiquetas do início e do fim e copia só o áudio.
- `tags`: classifica as etiquetas encontradas.

## src/engine/documents.js
DOCX, XLSX, PPTX, ODT, ODS e ODP.
- `readZip`: lê o índice do pacote sem descompactar.
- `zipWriter`: escreve o pacote novo, com data fixa.
- `local`: devolve o nome de um elemento XML.
- `attr`: lê um atributo.
- `setAttr`: troca um atributo.
- `dropAttr`: retira um atributo.
- `mapTags`: aplica uma função a cada marca do XML.
- `dropElements`: retira elementos com o conteúdo.
- `setText`: troca o texto de elementos simples.
- `documentType`: identifica o tipo de documento.
- `open`: descompacta uma parte e confere tamanho e CRC.
- `office`: limpa o pacote: descarta partes, aplica regras e limpa mídias internas.
- `svgRules`: regras de desenhos SVG.
- `wordRules`: regras de Word.
- `sheetRules`: regras de Excel.
- `slideRules`: regras de PowerPoint.
- `odfRules`: regras de OpenDocument.

## src/engine/pdf.js
Leitor e gravador de PDF. Copia só os objetos que o documento usa.
- `parse`: lê um valor PDF e guarda as posições, sem copiar.
- `at`: lê um byte ou avisa que o arquivo acabou.
- `skip`: pula espaços e comentários.
- `word`: lê uma palavra.
- `get`: busca uma chave em um dicionário.
- `nameOf`: devolve um nome ou vazio.
- `ascii85`: lê bytes escritos como texto em base 85.
- `asciiHex`: lê bytes escritos em hexadecimal.
- `unpredict`: desfaz o filtro usado em índices compactados.
- `pdf`: conduz a leitura, a limpeza e a gravação.
- `object`: lê um objeto numerado.
- `stream`: encontra os limites de um fluxo, mesmo com tamanho errado.
- `decode`: descompacta um fluxo de estrutura.
- `trailer`: lê o fim do índice e recusa PDF com senha.
- `index`: lê os índices, inclusive os de versões anteriores do documento.
- `rebuild`: refaz o índice quando ele falta ou está errado.
- `container`: abre um grupo de objetos compactados.
- `locate`: encontra um objeto pelo número.
- `review`: marca o que sai e reúne as referências do que fica.
- `walk`: percorre o documento a partir do catálogo.
- `photo`: limpa uma foto dentro do PDF, inclusive as gravadas como texto ou em camadas.
- `trim`: retira espaços que sobrariam depois de um corte.
- `copy`: copia um trecho pulando os cortes.
- `describe`: anota o que havia nas propriedades descartadas.

## src/formats.js
Lista única de formatos e limite. Usada pela tela, pelas páginas e pelos testes.
- `validate`: confere nome e tamanho e devolve a extensão.
- `readable`: escreve o tamanho em KB, MB ou GB.

## src/worker.js
Executa o motor em segundo plano. Recebe o arquivo, informa o avanço e devolve a cópia, o que saiu e os avisos.

## src/app.js
Tela da ferramenta, instalação do aplicativo, busca nos guias e formulário de contato.
- `done`: mostra o resultado e prepara o botão de baixar.
- `start`: confere o arquivo e inicia a limpeza.
- `network`: mostra ou esconde o aviso de falta de internet.

## src/audit.js
Envia ao próprio site o fuso do aparelho e as etapas da limpeza, sem nome nem conteúdo.
- `auditTrail`: cria o registro da tarefa, só quando o painel está instalado.
- `flush`: envia o fuso e as etapas acumuladas em um pedido, cada uma com o tempo que passou.

## src/google.js
Escolha de privacidade, Analytics e AdSense. Só é carregado nas páginas em que o painel liga algum deles.
- `load`: carrega um programa do Google uma única vez.
- `measure`: inicia o Analytics sem parâmetros pessoais na URL.
- `advertise`: pede os anúncios, com ou sem personalização.
- `apply`: aplica a escolha do visitante.
- `open`: abre a barra com a escolha atual.

## src/sw.js
Uso sem internet. Guarda a ferramenta e as páginas visitadas. Nunca guarda arquivos do usuário, painel ou contato.

## public/style.css
Folha única do site. As cores ficam em variáveis no começo do arquivo.

## public/campanha.js
Enfeites das datas comemorativas. Começa depois da página e para quando a aba fica oculta.
- `molde`: desenha uma forma uma vez e a reaproveita.
- `morcego`: desenha o morcego do Halloween.
- `aviao`: desenha o avião de papel do Dia dos Pais.
- `serpentina`: desenha a serpentina do Carnaval.
- `medir`: ajusta a área ao tamanho da tela.
- `criar`: prepara as partículas.
- `quadro`: desenha um quadro da animação.
- `pendurar`: monta o varal do topo.
- `soprar`: balança o varal com o ponteiro.
- `encostar`: posiciona as figuras nos cantos.
- `ceder`: esconde figuras que cobririam o conteúdo.
- `marcar`: atualiza o botão de pausar.
- `comecar`: inicia tudo quando a página está pronta.

## public/campanha.css
Estilo da faixa, do varal e do cenário.

## public/temas
Uma pasta por data comemorativa, com `tema.css` (cores e cenário), `tema.json` (enfeites) e figuras.

## public/licenses.txt
Licenças das fontes e dos ícones.

## public/compartilhar.png
Imagem de 1.200 por 630 pixels mostrada quando o endereço é colado em aplicativos de mensagem.

## php/public_html/.htaccess
HTTPS, cabeçalhos de segurança, compressão, cache, arquivos para buscadores e endereços antigos.

## php/public_html/.user.ini
Limites do PHP. Desliga o envio de arquivos.

## php/public_html/pagina.php
Entrada das páginas públicas, chamada pelo `index.php` de cada uma. Só carrega o núcleo, como as quatro seguintes.

## php/public_html/api.php
Entrada do contato.

## php/public_html/arquivos.php
Entrada de `robots.txt`, `sitemap.xml` e `ads.txt`.

## php/public_html/consentimento.php
Entrada da escolha de privacidade.

## php/public_html/registro.php
Entrada das etapas da limpeza.

## php/public_html/install.php
Instalador em uma tela: confere o servidor, testa o banco, cria a conta e se apaga.

## php/public_html/admin/index.php
Entrada do painel.

## php/public_html/admin/painel.css
Visual do painel.

## php/public_html/admin/painel.js
Menu, contadores, amostra do Google, links de campanha, confirmações e relógio do painel.
- `copyText`: copia um texto para a área de transferência.
- `fallbackCopy`: copia pelo método antigo quando o navegador não permite o novo.

## php/arquivos_seguros/.htaccess
Bloqueia qualquer acesso pela web, caso a pasta fique em lugar errado.

## php/arquivos_seguros/bootstrap.php
Define os caminhos e carrega cada classe quando ela é usada.

## php/arquivos_seguros/rotina.php
Comando do agendador. Só funciona pela linha de comando.

## php/arquivos_seguros/core/Ajustes.php
Configurações do painel, com regra de validação para cada uma e espelho em disco.
- `cachePath`: caminho do espelho.
- `writeAtomic`: grava o espelho sem risco de arquivo pela metade.
- `readJson`: lê o espelho.
- `todos`: devolve os ajustes, do espelho ou do banco. Senhas nunca entram no espelho.
- `raw`: devolve um ajuste no tipo certo.
- `texto`: lê um ajuste de texto.
- `segredo`: lê uma senha direto do banco.
- `inteiro`: lê um número.
- `sim`: lê um ajuste de ligar e desligar.
- `siteUrl`: devolve o endereço oficial do site.
- `conferir`: valida e normaliza um valor.
- `gravar`: salva vários ajustes de uma vez e anota no histórico.
- `seoOverrides`: títulos e descrições trocados no painel.
- `revisoes`: guias aprovados.
- `invalidar`: apaga o espelho para que seja refeito.

## php/arquivos_seguros/core/Audit.php
Banco, registro de uso, limites por endereço e histórico.
- `__construct`: guarda a conexão e a chave do site.
- `privateDir`: pasta privada.
- `configPath`: arquivo com o acesso ao banco.
- `secure`: diz se a conexão é HTTPS.
- `local`: diz se o acesso é do próprio computador.
- `mesmaOrigem`: aceita só pedidos feitos pelas páginas do site.
- `ip`: endereço do visitante. Só confia no proxy se ele foi declarado.
- `path`: pasta do site no endereço.
- `elapsed`: tempo desde o começo do pedido.
- `finishResponse`: entrega a página e continua trabalhando.
- `config`: lê o acesso ao banco.
- `connect`: abre a conexão. Banco remoto só com cifra.
- `open`: abre o banco com a configuração salva e o atualiza depois de uma troca de versão.
- `optional`: abre o banco ou devolve nada, sem derrubar o site.
- `sql`: executa uma consulta preparada.
- `identificar`: reconhece o navegador por um cookie assinado.
- `marcar`: entrega o cookie com identificador, prazo e fuso.
- `fuso`: fuso que o navegador já informou.
- `informarFuso`: guarda o fuso e completa os registros recentes que não o tinham.
- `allowed`: conta usos em uma janela de tempo e diz se passou do limite.
- `record`: grava um evento no instante em que ele aconteceu.
- `safeRecord`: grava um evento sem interromper o site em caso de falha.
- `visit`: registra uma visita.
- `history`: anota uma mudança feita no painel.
- `purge`: apaga em lotes o que venceu.

## php/arquivos_seguros/core/Hora.php
Datas e horas. Único lugar que converte o UTC do banco para a hora de Brasília ou do visitante.
- `em`: um momento do banco em qualquer fuso.
- `mostrar`: um momento do banco escrito na hora de Brasília.
- `utc`: um momento qualquer no formato do banco.
- `iso`: uma data com fuso, para os buscadores.
- `porDia`: soma por dia de Brasília o que o banco agrupou por hora.
- `fusoValido`: aceita só nomes da lista mundial de fusos.
- `nomear`: troca os códigos de fuso por nomes em uma lista de totais.
- `nomeDoFuso`: nome legível, como "Manaus, UTC−4".
- `doVisitante`: hora no relógio de quem acessou, quando é diferente da de Brasília.

## php/arquivos_seguros/core/ContactMailer.php
E-mail de confirmação do contato, com cifra obrigatória.
- `smtpConfig`: lê a conta do Gmail ou as variáveis do servidor.
- `available`: diz se há e-mail configurado.
- `sendConfirmation`: avisa o visitante que a mensagem chegou.
- `testarSmtp`: envia um e-mail de teste.
- `enviar`: monta a mensagem e conduz o envio.
- `conectar`: usa a primeira porta que responder.
- `conversar`: troca os comandos com o servidor. A senha só sai depois da cifra.

## php/arquivos_seguros/core/SeoRuntime.php
Buscadores, serviços do Google e textos que dependem do painel.
- `catalogo`: lista de páginas gerada na compilação.
- `versao`: código da versão dos arquivos.
- `esc`: trata um texto para entrar no HTML.
- `comMarca`: acrescenta o nome do site ao título quando cabe.
- `visivel`: diz se a página pode aparecer nas buscas.
- `adsenseLigado`: diz se há conta de anúncios em uso.
- `adsensePermitido`: diz se aquela página pode exibir anúncios.
- `gaPermitido`: diz se aquela página pode usar o Analytics.
- `head`: monta o cabeçalho da página.
- `jsonLd`: monta os dados estruturados.
- `csp`: política de segurança da página.
- `anuncio`: espaço de um anúncio.
- `consentimento`: barra de escolha.
- `credito`: assinatura do desenvolvedor.
- `textoServicos`: texto da política sobre os serviços ligados.
- `textoRegistro`: texto sobre o que o site registra.
- `textoResponsavel`: quem responde pelo site.
- `formulario`: formulário de contato.
- `sitemap`: gera o `sitemap.xml`.
- `robots`: gera o `robots.txt`.
- `adsTxt`: gera o `ads.txt`.

## php/arquivos_seguros/core/Temas.php
Cores do site e datas comemorativas.
- `pascoa`: calcula a Páscoa, base do Carnaval.
- `janelaMovel`: início e fim das datas que mudam a cada ano.
- `naJanela`: diz se um dia está no período, inclusive na virada do ano.
- `calendario`: datas e frases em vigor.
- `ativo`: tema que vale hoje.
- `rgb`: separa os componentes de uma cor.
- `mistura`: mistura duas cores.
- `luminancia`: brilho percebido de uma cor.
- `contraste`: contraste entre duas cores.
- `legivel`: troca uma cor difícil de ler pela melhor alternativa.
- `variaveis`: escreve as cores do tema.
- `descricao`: lê o arquivo do tema.
- `imagens`: endereços das figuras do tema.
- `figura`: figura pequena que representa o tema.
- `estilo`: folhas e programa do tema para a página.
- `faixa`: faixa do topo.
- `cartaz`: cenário da página inicial.

## php/arquivos_seguros/core/pagina.php
Entrega as páginas: confere a rota, encaixa os trechos do painel, define a segurança e registra a visita depois da resposta.

## php/arquivos_seguros/core/api.php
Recebe a mensagem de contato, confere os campos, aplica os limites, guarda e confirma.

## php/arquivos_seguros/core/arquivos.php
Entrega `robots.txt`, `sitemap.xml` e `ads.txt`.

## php/arquivos_seguros/core/consentimento.php
Guarda por 180 dias a escolha sobre os serviços do Google.

## php/arquivos_seguros/core/registro.php
Recebe o fuso do navegador e as etapas da limpeza. Só aceita códigos de uma lista fechada.

## php/arquivos_seguros/core/admin/index.php
Controlador do painel: sessão, entrada, ações e telas.

## php/arquivos_seguros/core/admin/Setup.php
Tabelas, instalação, atualização e recuperação da conta.
- `atualizar`: traz um banco antigo para o formato atual e apaga páginas fixas que sobraram, uma vez por versão.
- `tabelas`: cria tabelas e colunas que faltam.
- `datasMoveis`: solta as datas comemorativas que ficaram presas a um ano.
- `paginasAntigas`: lista as páginas fixas de versões anteriores.
- `semear`: aplica os valores iniciais sem trocar o que já existe.
- `gravar`: escreve um arquivo privado.
- `conta`: valida e-mail e senha.
- `instalar`: cria tabelas, conta e configuração.
- `provaValida`: confere o arquivo que prova o controle da hospedagem.
- `recuperar`: define novo e-mail e nova senha.

## php/arquivos_seguros/core/admin/Tela.php
Telas de quem ainda não entrou.
- `render`: monta a tela de entrada, de recuperação ou de sistema ausente.
- `recuperar`: instruções e código da recuperação.
- `credenciais`: campos de e-mail e senha.

## php/arquivos_seguros/core/admin/Moldura.php
Menu, barra do celular e diálogo de confirmação.
- `render`: monta a página do painel.

## php/arquivos_seguros/core/admin/Ui.php
Peças visuais do painel.
- `e`: trata um texto para o HTML.
- `num`: escreve um número no padrão brasileiro.
- `plural`: escolhe singular ou plural.
- `bytes`: escreve um tamanho.
- `barras`: gráfico dos últimos 14 dias.
- `ranking`: cartão com nomes e totais.
- `csrf`: campo que protege o formulário.
- `form`: formulário de uma ação.
- `selo`: etiqueta colorida.
- `campo`: campo de texto com dica.
- `area`: campo de várias linhas.
- `chave`: opção de ligar e desligar.
- `escolha`: lista de opções.
- `escolhas`: opções com explicação.
- `salvar`: botão principal.
- `icone`: ícone.

## php/arquivos_seguros/core/admin/VisaoGeral.php
Primeira tela do painel.
- `badges`: números ao lado dos itens do menu.
- `render`: monta a tela.
- `pendencias`: lista **Para fazer**.

## php/arquivos_seguros/core/admin/Report.php
Consulta aos registros de uso.
- `__construct`: recebe os filtros.
- `filtrar`: confere um filtro e o acrescenta à consulta.
- `tela`: monta a tela **Atividade**.
- `query`: executa a consulta com os filtros.
- `overview`: números, gráfico e uma folha da lista.
- `csv`: exporta a seleção linha por linha.

## php/arquivos_seguros/core/admin/TelaRelatorio.php
Modelo da tela **Atividade**.

## php/arquivos_seguros/core/admin/TelaContato.php
Mensagens recebidas.
- `novas`: conta as não lidas.
- `render`: monta a tela.
- `salvarAtivo`: liga ou desliga o formulário.
- `alterarStatus`: marca como lida ou arquiva.
- `apagar`: apaga uma mensagem.

## php/arquivos_seguros/core/admin/Marketing.php
Buscadores, Google e AdSense.
- `seo`: tela de páginas e textos de busca.
- `salvarSeoGeral`: visibilidade do site.
- `salvarSeoPagina`: textos de uma página.
- `google`: tela dos códigos.
- `salvarGoogle`: salva os códigos.
- `adsense`: tela dos anúncios.
- `salvarAdsense`: salva a situação e as posições.

## php/arquivos_seguros/core/admin/Prontidao.php
Lista do que falta para o AdSense.
- `itens`: cada exigência e se foi atendida.
- `resumo`: quantas faltam.

## php/arquivos_seguros/core/admin/Revisao.php
Aprovação dos guias, ligada ao texto exato.
- `pendentes`: conta os guias sem aprovação.
- `separarNota`: separa a nota editorial do caso real.
- `render`: monta a tela.
- `aprovarUm`: aprova um guia.
- `aprovarTodos`: aprova todos na versão atual.

## php/arquivos_seguros/core/admin/Utm.php
Links de campanha.
- `render`: monta a tela.

## php/arquivos_seguros/core/admin/TelaTemas.php
Cores e datas comemorativas.
- `salvar`: valida e salva.
- `render`: monta a tela.

## php/arquivos_seguros/core/admin/TelaCriador.php
Assinatura do desenvolvedor.
- `render`: monta a tela.
- `salvar`: salva.

## php/arquivos_seguros/core/admin/TelaSmtp.php
Conta de e-mail.
- `render`: monta a tela.
- `testar`: envia o teste e mostra o motivo se falhar.
- `salvar`: salva a conta e a senha.

## php/arquivos_seguros/core/admin/Configuracoes.php
Configurações e conta.
- `render`: tela de configurações.
- `salvar`: salva as configurações.
- `conta`: tela **Minha conta**.

## php/arquivos_seguros/core/admin/Copia.php
Backups cifrados.
- `pasta`: pasta dos backups.
- `arquivoChave`: arquivo da chave.
- `chaves`: lê as chaves conhecidas.
- `chave`: devolve a chave atual ou cria uma.
- `guardouChave`: diz se você confirmou que guardou a chave.
- `confirmarChave`: anota essa confirmação.
- `gravarMeta`: salva o arquivo da chave.
- `derivarChave`: transforma a chave escrita em chave de cifra.
- `cifrar`: cifra um backup.
- `decifrar`: abre um backup e confere a integridade.
- `lista`: backups existentes.
- `caminho`: valida o nome e devolve o caminho.
- `criar`: cria um backup e o relê para conferir.
- `rotacionar`: apaga os automáticos mais antigos.
- `baixar`: entrega o arquivo.
- `apagar`: apaga um backup.
- `restaurar`: guarda o estado atual e volta ao do backup.
- `render`: monta a tela.

## php/arquivos_seguros/core/admin/Diagnostico.php
Saúde do servidor.
- `render`: monta a tela com o que fazer em cada caso.

## php/arquivos_seguros/core/admin/Rotina.php
Tarefa diária.
- `executar`: apaga registros vencidos e cria o backup.
- `ultima`: quando foi a última execução.

## scripts/build.mjs
Gera em `dist/` as duas pastas do servidor, com um `index.php` para cada página.
- `put`: grava um arquivo.
- `bundle`: junta e reduz o JavaScript.
- `string`: escreve um texto em PHP.
- `row`: escreve uma lista em PHP.
- `size`: soma tamanhos para o resumo.

## scripts/pages.mjs
Monta as 40 páginas a partir de `content/`.
- `slot`: marca o lugar de um trecho que o painel preenche.
- `words`: conta palavras.
- `day`: escreve uma data.
- `readGuides`: lê e confere os guias.
- `readTools`: lê as páginas da ferramenta.
- `questions`: transforma perguntas em blocos que abrem e fecham.
- `buildPages`: monta todas as páginas e a lista de rotas.
- `page`: monta uma página.
- `readTexts`: lê as páginas institucionais.

## scripts/markdown.mjs
Conversor de Markdown usado no site e neste manual.
- `esc`: trata um texto para o HTML.
- `slug`: transforma um título em endereço.
- `frontMatter`: separa o cabeçalho do texto.
- `inline`: negrito, itálico, código e links.
- `markdown`: converte o texto inteiro.

## scripts/icons.mjs
Ícones do site.
- `icon`: devolve o desenho de um ícone.

## scripts/serve.mjs
Servidor local sem PHP. Junta a pasta pública e o HTML das páginas.
- `serve`: inicia o servidor.

## scripts/benchmark.mjs
Mede tempo e memória com arquivos de 1 GB criados na hora.
- `text`: texto para bytes.
- `be32`: número de 32 bits.
- `be16`: número de 16 bits.
- `le32`: número de 32 bits na ordem inversa.
- `box`: caixa de vídeo.
- `fill`: preenche com dados que não comprimem.
- `writeBig`: grava um arquivo grande do formato pedido.
- `measure`: limpa um arquivo e mostra tempo e memória.

## scripts/docs.mjs
Gera o manual em um único arquivo e confere se tudo está explicado.
- `chapterId`: endereço de um capítulo.
- `table`: monta uma tabela.
- `functions`: lista as funções de um arquivo.
- `sources`: lista os arquivos do projeto.
- `reference`: junta as explicações deste capítulo ao código.
- `keywords`: tabela de palavras-chave dos guias.
- `routes`: tabela de endereços do site.
- `buildDocs`: monta o manual.
- `go`: abre o capítulo pedido no endereço da página.

## scripts/package.mjs
Monta o pacote final com as três pastas.
- `step`: executa uma etapa e para tudo se ela falhar.
- `walk`: lista os arquivos de uma pasta.
- `inspect`: recusa códigos, senhas e caminhos pessoais na pasta pública.
- `zip`: grava o pacote.
- `add`: acrescenta uma pasta ao pacote.

## tests/motor.test.mjs
Motor: regras, casos montados à mão, corrupção ao acaso e a bateria de 105 arquivos.
- `be`: escreve um número em bytes.
- `join8`: junta bytes e textos.
- `pack`: monta um ZIP.
- `unpack`: abre um ZIP.
- `box`: monta uma caixa de vídeo.
- `clean`: limpa dados em memória.

## tests/fixtures.py
Cria os arquivos de teste e confere as cópias com leitores independentes.
- `noise`: imagem de teste com cantos coloridos.
- `exif`: EXIF completo com a palavra secreta.
- `generate_images`: cria as imagens.
- `ff`: chama o FFmpeg.
- `rename_box`: troca o nome de uma caixa de vídeo.
- `generate_media`: cria vídeos e áudios.
- `generate_documents`: cria documentos.
- `generate_pdf`: cria PDFs de várias origens.
- `generate`: cria tudo.
- `has_secret`: procura a palavra secreta.
- `check_zip`: procura dentro de pacotes.
- `compare_image`: compara pixels, quadros, cor e resolução.
- `media_hash`: soma de verificação das trilhas.
- `compare_media`: compara vídeo e áudio.
- `compare_pdf`: compara páginas, texto e formulários.
- `compare_document`: compara o conteúdo de documentos.
- `check_exiftool`: confere o que o ExifTool ainda enxerga.
- `verify`: confere todas as cópias.

## tests/tela.test.mjs
Tela, uso sem internet, acessibilidade e 1 GB no navegador.
- `open`: abre uma página.
- `finish`: espera o resultado.
- `upload`: envia um arquivo à ferramenta e espera.
- `virtual`: cria um arquivo na memória.
- `png`: imagem de exemplo.

## tests/painel.test.mjs
Instalação, painel, registros, horários, fuso do visitante, contato, backup, busca, Google e atualização.
- `sql`: consulta o banco de teste.
- `wipe`: apaga as tabelas de teste.
- `photo`: grava uma imagem da tela, se pedido.
- `press`: toca em um botão e espera a página.
- `open`: abre uma tela do painel.
- `enter`: entra no painel.
- `main`: texto da tela.
- `set`: muda ajustes direto no banco.
- `count`: conta eventos.
- `until`: espera uma condição.
- `clock`: escreve um momento no relógio de um fuso.
- `utcText`: escreve um momento como o banco grava.
- `moment`: lê o momento de um registro.

## tests/aparencia.test.mjs
Contraste dos temas e datas comemorativas.
- `photo`: grava uma imagem da tela, se pedido.
- `visit`: abre um site próprio para o grupo de testes.

## tests/servidor.test.mjs
Partes do PHP que não dependem de banco: entrega das páginas em cada servidor, endereço do site, sintaxe, datas, proxy, ajustes e e-mail.
- `code`: carrega o núcleo em um comando PHP.
- `php`: executa um trecho de PHP e devolve o resultado.
- `mailbox`: servidor de e-mail de mentira.

## tests/navegadores.mjs
Conferência manual em outro navegador instalado.
- `finish`: espera o resultado.

## tests/files.mjs
Leitura e gravação de arquivos grandes nos testes.
- `openFile`: abre um arquivo do disco para o motor.
- `saveSink`: grava a cópia montada.

## tests/site.mjs
Sobe uma cópia descartável do pacote com PHP.
- `launch`: abre o navegador.
- `freePort`: encontra uma porta livre.
- `startSite`: copia o pacote e inicia o servidor.

## tests/router.php
Faz o servidor de testes do PHP obedecer ao `.htaccess` do pacote, imitando o LiteSpeed ou o Apache.

## tests/requirements.txt
Bibliotecas Python dos testes.

## .github/workflows/validar.yml
Validação automática no GitHub e publicação opcional da parte estática.

## package.json
Comandos do projeto e as três ferramentas de desenvolvimento.
