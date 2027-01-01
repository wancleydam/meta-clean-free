---
titulo: PDF, Word, Excel ou PowerPoint: o que cada um expõe
descricao: Compare os metadados e o conteúdo oculto de PDF, DOCX, XLSX, PPTX e OpenDocument, e escolha o formato certo para cada envio.
tema: Documentos
ordem: 7
palavra: comparar formatos de documentos
outras: enviar em pdf ou word; formato mais seguro para enviar documento; odt metadados
publicado: 2026-06-16
atualizado: 2026-12-31
ferramenta: remover-metadados-de-word-e-excel
relacionados: metadados-em-pdf, metadados-word-docx, metadados-excel-xlsx
---
Escolher o formato é a primeira decisão de privacidade. Um arquivo editável leva os bastidores; um arquivo final leva só o resultado, com algumas surpresas.

## Lado a lado
| | PDF | DOCX | XLSX | PPTX | ODT, ODS, ODP |
|---|---|---|---|---|---|
| Autor e datas | Sim | Sim | Sim | Sim | Sim |
| Empresa e tempo de edição | Não | Sim | Sim | Sim | Tempo e contagem |
| Nomes em comentários | Sim | Sim | Sim | Sim | Sim |
| Alterações controladas | Não | Sim | Antigas | Não | Sim |
| Conteúdo escondido típico | Texto sob tarja | Texto oculto | Abas, base de tabela dinâmica | Notas, cortes | Texto oculto, abas |
| Fotos com GPS | Possível | Possível | Possível | Possível | Possível |
| Versões antigas no arquivo | Possível | Não | Não | Não | Opcional |

## Qual enviar em cada caso
**O destinatário só vai ler.** PDF. A aparência fica fixa, e revisões, fórmulas e notas não acompanham.

**Ele vai editar junto.** DOCX, XLSX ou PPTX, depois de aceitar as alterações e revisar abas e notas.

**Ele precisa só dos números.** CSV ou uma planilha nova com valores colados.

**O documento será assinado.** PDF, limpo **antes** da assinatura.

**É para guardar por muitos anos.** PDF/A, com o original. Nesse caso os metadados fazem parte do arquivo e não devem ser retirados.

## O que se ganha e se perde ao exportar para PDF
Exportar do Word descarta propriedades como tempo de edição e revisões. Em troca, copia título e autor, e acrescenta o nome do programa. Se o DOCX tinha a foto com GPS, ela pode ir para o PDF com o GPS.

Por isso a ordem segura é: revisar o conteúdo, exportar, limpar o PDF.

## OpenDocument
ODT, ODS e ODP são os formatos do LibreOffice e de vários órgãos públicos. A organização lembra a do Office: um pacote compactado, com um arquivo só para metadados. Eles guardam autor inicial, quem modificou, contagem de edições, tempo total, impressora e miniatura da primeira página.

O LibreOffice tem uma boa defesa embutida: em Ferramentas → Opções → LibreOffice → Segurança → Opções, marque a remoção de informações pessoais ao salvar.

## Como a ferramenta trata cada um
Os pacotes do Office e do OpenDocument são refeitos sem as partes de metadados, e as mídias internas são limpas uma a uma. O PDF é percorrido objeto por objeto, a partir das páginas. Nos dois casos, o conteúdo é copiado sem conversão.

Você não precisa escolher o tipo: a [ferramenta](/) reconhece o formato pelo conteúdo.

## Perguntas frequentes
### Existe um formato sem metadados?
Texto puro, em TXT ou CSV, não tem onde guardar autor nem histórico. Perde toda a formatação.

### Enviar o link da nuvem é mais seguro que anexar?
É outro risco. O link permite retirar o acesso depois, mas pode mostrar histórico de versões e nome de quem compartilhou. Confira a permissão antes de copiar.
