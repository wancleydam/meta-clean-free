---
titulo: Metadados em Word: autor, revisões e dados do DOCX
descricao: Um DOCX guarda autor, empresa, tempo de edição, nomes em comentários e caminho das pastas. Veja o que revisar e como limpar.
tema: Documentos
ordem: 3
palavra: metadados word
outras: remover autor do word; inspecionar documento word; dados ocultos docx
publicado: 2026-06-21
atualizado: 2026-12-31
ferramenta: remover-metadados-de-word-e-excel
relacionados: metadados-excel-xlsx, dados-ocultos-documentos-profissionais, como-remover-autor-de-pdf
---
Troque a extensão de um DOCX para `.zip`, abra e você verá pastas e arquivos XML. O texto está em um deles. Os outros contam a história do documento.

## O que o Word registra
| Dado | Onde aparece no Word | O que revela |
|---|---|---|
| Autor e último editor | Arquivo → Informações | Quem criou e quem mexeu por último |
| Empresa e gerente | Propriedades avançadas | Onde a pessoa trabalha ou trabalhava |
| Tempo total de edição | Propriedades → Estatísticas | Se levou 3 horas ou 3 minutos |
| Comentários e revisões | Guia Revisão | Nome e horário de cada mudança |
| Modelo usado | Opções de suplementos | Caminho da pasta, com o nome do usuário |
| Fotos | Dentro do texto | GPS e celular, se a foto veio com eles |

Há ainda códigos aleatórios que o Word grava em cada parágrafo para comparar versões. Eles não têm nome, mas permitem mostrar que dois documentos nasceram do mesmo arquivo.

## Revisões: aceite antes de limpar
Texto excluído com o **Controlar Alterações** ligado não some. Ele fica no arquivo, riscado, e qualquer pessoa pode ver. Antes de enviar:

1. Vá em **Revisão → Aceitar → Aceitar todas as alterações**.
2. Apague os comentários que não devem ir.
3. Salve e só então limpe os metadados.

A nossa ferramenta **não** apaga revisões nem comentários, porque eles são conteúdo. Ela troca o nome das pessoas por "Autor 1", "Autor 2" e retira as datas.

## O recurso do próprio Word
Em **Arquivo → Informações → Verificar Problemas → Inspecionar Documento**, o Word procura propriedades, comentários, texto oculto e cabeçalhos, e oferece apagar por categoria. É um bom recurso, com dois limites: ele não limpa o EXIF das fotos inseridas e só existe na versão instalada.

Usar os dois em sequência dá o melhor resultado: a inspeção do Word para o conteúdo escondido, a [limpeza no navegador](remover-metadados-de-word-e-excel) para o resto.

## O que a limpeza muda no arquivo
- Remove o bloco de propriedades, a miniatura e a lista de pessoas.
- Anonimiza autores de comentários e revisões.
- Limpa cada foto, vídeo ou planilha inserida no documento.
- Retira o caminho do modelo e os campos do SharePoint.

Estilos, sumário, tabelas, notas e numeração continuam iguais.

## Currículos, contratos e editais
**Currículo:** confira o autor. Modelos baixados trazem o nome de quem criou.

**Contrato:** o histórico de revisões pode mostrar o preço que você aceitaria. Envie em PDF, gerado depois de aceitar as alterações.

**Trabalho anônimo:** em concursos e revistas com avaliação cega, o nome nas propriedades pode desclassificar. Limpe e confira.

## Perguntas frequentes
### DOC antigo funciona?
Não diretamente. Abra e salve como DOCX, depois limpe.

### O Google Docs grava esses dados?
O DOCX exportado traz poucos: título e, às vezes, comentários com nome. O histórico de versões fica na nuvem, não no arquivo.
