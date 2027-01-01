# Arquitetura

## Princípios
- **O arquivo não sai do aparelho.** Não existe rota que receba arquivos, e o PHP está configurado para recusar envios.
- **Nada de framework.** HTML pronto, um CSS, JavaScript nativo e PHP sem bibliotecas. Menos código para baixar, atualizar e proteger.
- **Trabalho feito uma vez.** O que não muda por visita é gerado na compilação. O que muda pelo painel fica em um arquivo pequeno, lido sem consultar o banco.
- **Uma fonte para cada coisa.** Formatos em `src/formats.js`, textos em `content/`, cores no início de `public/style.css`, ajustes em `Ajustes::LISTA`.

## Escolhas e motivos
| Decisão | Motivo | O que foi descartado |
|---|---|---|
| Motor próprio, por referência | É o que permite 1 GB com pouca memória e 48 KB de código | `pdf-lib`, `fflate` e `xmldom`, usados na versão anterior, e envio ao servidor. Todos exigem o arquivo inteiro na memória ou na hospedagem. |
| Leitura síncrona dentro de um Web Worker | O código fica linear e fácil de conferir, e a tela não trava | Leitura assíncrona por blocos, mais lenta e com o dobro de estados |
| Compressão nativa do navegador | Já vem pronta nos navegadores aceitos: Chrome e Edge 111, Firefox 113 e Safari 16.4 | Biblioteca de ZIP |
| HTML gerado na compilação | Página rápida, legível por buscadores e utilizável sem PHP | Montagem no navegador ou em modelo PHP |
| PHP sem framework e MySQL | Funciona na hospedagem compartilhada mais simples | Node em produção, Redis, filas |
| Espelho dos ajustes em disco | A página pública abre sem nenhuma consulta ao banco | Cache externo |
| Uma edição só | O mesmo HTML serve com e sem PHP | Duas compilações com textos diferentes |
| Cada página é uma pasta com `index.php` | Funciona em qualquer servidor, com ou sem `.htaccess`. O HTML fica na pasta privada, então não há como entregar a página sem o painel. | Regra de endereço no `.htaccess`. O Apache e o LiteSpeed interpretam a mesma regra de modos diferentes. |

## Pastas
| Caminho | Conteúdo |
|---|---|
| `src/engine/` | Motor de limpeza |
| `src/` | Tela, processo em segundo plano, registro, Google e uso sem internet |
| `content/` | Todos os textos do site, em Markdown |
| `public/` | CSS, imagens, fontes e temas |
| `php/arquivos_seguros/` | Núcleo do servidor, fora da pasta pública |
| `php/public_html/` | Entradas do servidor: cada uma só carrega o núcleo |
| `scripts/` | Compilação, documentação, medição e empacotamento |
| `tests/` | Testes |
| `docs/` | Estes textos |

## Caminho de uma visita
1. O endereço, como `/contato/`, é uma pasta. O servidor abre o `index.php` dela, que informa a rota e chama `pagina.php`.
2. O PHP confere a rota na lista gerada na compilação. Endereço que não existe recebe 404 do próprio servidor.
3. O HTML pronto é lido de `arquivos_seguros/paginas`. Marcas como `<!--head-->` recebem o que depende do painel: título, tema, privacidade, anúncio.
4. A resposta sai com uma política de conteúdo própria daquela página.
5. Só depois da resposta o banco é aberto para registrar a visita.

## Caminho de uma limpeza
1. `app.js` confere extensão e tamanho e entrega o arquivo a `worker.js`.
2. O motor lê, monta e confere a cópia, e informa o avanço real.
3. A tela mostra o que saiu, os avisos e o botão de baixar.
4. `audit.js` envia ao próprio site as etapas, em lotes, sem nome nem conteúdo.
5. Ao escolher outro arquivo ou sair da página, a cópia é liberada da memória.

## Datas, horas e fuso
O banco grava em UTC e as telas mostram a hora de Brasília. Gravar já na hora local parece mais simples, mas deixa uma hora ambígua por ano quando há horário de verão e obriga a refazer as contas para quem acessa de outro fuso.

| Decisão | Como funciona |
|---|---|
| Um relógio só | Toda data gravada vem do relógio do banco. O PHP e o navegador não escrevem a própria hora. |
| Uma conversão só | O arquivo `core/Hora.php` é o único que converte. Ele usa o fuso oficial `America/Sao_Paulo`, e não "menos três horas" fixo. Se o horário de verão voltar, as horas antigas e as novas saem certas. |
| Dia de Brasília | Filtros, gráficos, rotina diária e datas comemorativas viram à meia-noite daqui, não às 21h. |
| Fuso do visitante | O navegador informa o nome do fuso, como `America/Manaus`. O servidor confere contra a lista mundial e grava em cada registro. A hora local é calculada na tela. |
| Instante real | O navegador junta etapas antes de enviar e diz há quantos milissegundos cada uma aconteceu. O servidor desconta do relógio dele, então um aparelho com a hora errada não atrapalha. |

A primeira página que alguém abre é registrada antes de qualquer JavaScript rodar. Por isso ela nasce sem fuso e é completada cerca de um segundo depois, ou na saída, se a pessoa sair antes. O fuso vai no cookie assinado `mcf_visita`, e as páginas seguintes já chegam com ele. Robôs e navegadores sem JavaScript ficam como **Fuso não informado**.

O fuso vem da configuração do aparelho, não do lugar. Quem viaja sem acertar o relógio, ou escolhe outro fuso, aparece com o que está configurado.

## Acrescentar um guia
Crie `content/guias/nome-do-endereco.md` com o cabeçalho abaixo e rode `npm run build`. Índice, sitemap, links relacionados, tempo de leitura e lista de revisão se ajustam sozinhos.

```text
---
titulo: Até 60 caracteres, com a palavra-chave no começo
descricao: Até 155 caracteres, dizendo o que a pessoa vai resolver
tema: Fotos
ordem: 5
palavra: busca principal
outras: outra busca; mais uma busca
publicado: 2027-01-15
atualizado: 2027-01-15
ferramenta: remover-metadados-de-fotos
relacionados: o-que-e-exif, metadados-jpg-jpeg
---
```

## Segurança
| Risco | Proteção |
|---|---|
| Arquivo malicioso no motor | Limites de leitura, de profundidade e de descompressão. Erro controlado em qualquer dado inválido. O processo é encerrado se parar de avançar. |
| Código injetado na página | Política de conteúdo com código de uso único por resposta. Nenhum texto do visitante volta para o HTML sem tratamento. |
| Acesso indevido ao painel | Senha com bcrypt, limite por endereço e no total, sessão que expira, cookie restrito a `/admin/`. Trocar a senha encerra as outras sessões. |
| Formulário falsificado por outro site | Código por sessão no painel. Cabeçalho próprio e conferência de origem nas rotas públicas. |
| Injeção de SQL | Consultas sempre preparadas, com campos vindos de listas fixas. |
| Vazamento de credenciais | Pasta privada fora do site e arquivo de configuração que não imprime nada se for aberto. Senhas fora do espelho, da tela e do histórico. |
| Contato usado para spam | Três mensagens por hora por endereço, 60 no total, uma confirmação por dia para cada destinatário, sem repetir o texto recebido. |
| Planilha com fórmula no CSV | Valores que começam com sinais de fórmula são neutralizados. |
| Backup roubado | Cifra autenticada e chave que não fica no arquivo. |

## Dados guardados
| Tabela | Conteúdo | Prazo |
|---|---|---|
| `mcf_conta` | E-mail e senha cifrada do administrador | Enquanto a conta existir |
| `mcf_eventos` | Página, etapa, resultado, formato, duração, endereço IP, fuso, identificador do navegador e tipo de aparelho | 90 dias |
| `mcf_limites` | Contadores por código derivado do endereço | Minutos a um dia |
| `mcf_contatos` | Mensagens recebidas, com o fuso de quem escreveu | Até você apagar |
| `mcf_ajustes`, `mcf_seo`, `mcf_revisoes` | Configurações, textos de busca e aprovações | Permanente |
| `mcf_historico` | Mudanças feitas no painel | Permanente |

Arquivos em `arquivos_seguros/` com prefixo `mcf-`:

| Arquivo | Conteúdo |
|---|---|
| `mcf-config.php` | Acesso ao banco e chave do site |
| `mcf-padroes.php` | Valores iniciais que vieram no pacote |
| `mcf-cache-*.json` | Espelho dos ajustes. Pode ser apagado: é refeito sozinho. |
| `mcf-copias/` e `mcf-copias-chave.json` | Backups e a chave deles |
| `mcf-esquema.txt`, `mcf-rotina-ultima.txt` | Marcas da atualização e da rotina |

## Cookies
| Nome | Finalidade | Prazo |
|---|---|---|
| `mcf_visita` | Reconhecer o navegador nas estatísticas próprias e lembrar o fuso dele | 90 dias |
| `mcf_privacidade` | Guardar a escolha sobre serviços do Google | 180 dias |
| `mcf_efeitos` | Lembrar se o visitante pausou as animações | 30 dias |
| `MCFPAINEL` | Sessão do administrador, só em `/admin/` | Até sair |

O Google Analytics e o AdSense usam cookies próprios quando estão ligados e conforme a escolha do visitante.
