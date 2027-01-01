# Painel, tela por tela

Todas as datas e horas do painel estão na hora de Brasília. O relógio no alto do menu é o do servidor, não o do seu aparelho.

O painel fica em `/admin/`. Tem uma única conta, a sessão termina após 30 minutos parada ou 8 horas de uso, e oito senhas erradas em 15 minutos bloqueiam novas tentativas por esse período.

## Operação
**Visão geral.** Mostra o que falta fazer, os números dos últimos 30 dias, a atividade de 14 dias e as últimas mudanças feitas no painel. A lista **Para fazer** some quando tudo está resolvido.

**Atividade.** Lista os eventos dos últimos 90 dias, com filtro por data, operação, resultado, formato, página, endereço, visitante, fuso e tarefa. Cada registro mostra o fuso de quem acessou e, quando é diferente, a hora no relógio da pessoa. Toque em um código de tarefa para ver a limpeza inteira, da escolha do arquivo ao download. **Exportar CSV** baixa a seleção atual, com a hora de Brasília, a hora UTC e a do visitante. O nome e o conteúdo dos arquivos nunca são registrados.

**Mensagens.** O que chegou pela página de contato, com a hora de Brasília e a de quem escreveu. Marque como lida, arquive ou apague. Aqui também se liga e desliga o formulário.

## Marketing
**Buscadores.** Título, descrição e visibilidade de cada página, com amostra do resultado no Google e contador de caracteres. Em branco vale o texto padrão. **Tirar esta página das buscas** remove a página do sitemap e do Google, mas ela continua acessível por link.

**Google e verificações.** Códigos do Search Console, Google Analytics 4, Bing e Meta. Cole o código ou a etiqueta inteira: o painel separa a parte certa.

**AdSense.** Situação da conta (desligado, em análise ou aprovado), posições dos anúncios, formato e linhas extras do `ads.txt`. A lista de prontidão mostra o que falta antes de pedir a aprovação. Veja o capítulo de marketing.

**Links de campanha.** Monta endereços com origem, mídia e campanha para descobrir no Analytics de onde veio a visita.

## Conteúdo
**Revisão dos guias.** Cada guia precisa ser lido e aprovado para exibir anúncios. A aprovação vale para o texto exato: se o texto mudar, o guia volta para a fila. Há espaço para uma nota editorial e para um caso real que você testou.

**Aparência.** Nove temas de cor, cor própria, fonte, formato e estilo dos botões. O sistema ajusta sozinho as cores que ficariam difíceis de ler. Nove datas comemorativas podem trocar a faixa e o cenário por conta própria, e há um enfeite opcional para o resto do ano; **Ver um enfeite fora da data** serve para conferir antes. Páginas legais nunca recebem enfeite.

**Assinatura.** Crédito do desenvolvedor no rodapé e no topo.

## Sistema
**Configurações.** Nome do site, endereço oficial, responsável, e-mail público, uso de proxy e quantidade de backups. Responsável e e-mail aparecem nas páginas de privacidade e são exigidos pela lista do AdSense.

**E-mail.** Conta do Gmail usada na confirmação do contato e botão de teste. A senha fica no banco, não aparece na tela nem no histórico.

**Backups.** Cópias cifradas da conta, dos ajustes, do SEO, das revisões e do histórico. Guarde a chave de oito grupos fora do servidor: sem ela o backup não abre. Restaurar guarda antes uma cópia do estado atual. Mensagens de contato e registros de uso não entram no backup.

**Diagnóstico.** PHP, banco, relógios do servidor e do seu aparelho, extensões, permissões, espaço, instalador esquecido, arquivos antigos, proxy e rotina diária. Cada item diz o que fazer.

**Minha conta.** Troca de e-mail e senha, encerramento de todas as sessões e remoção antecipada de registros vencidos.

## Recuperar o acesso
1. Na tela de entrada, toque em **Esqueci minha senha**. A tela mostra um código.
2. Pela hospedagem, crie o arquivo `arquivos_seguros/mcf-recuperar.txt` com esse código dentro.
3. Volte à mesma tela, defina o novo e-mail e a nova senha e salve.

O arquivo vale por 30 minutos e é apagado depois do uso. Só quem controla a hospedagem consegue criá-lo.
