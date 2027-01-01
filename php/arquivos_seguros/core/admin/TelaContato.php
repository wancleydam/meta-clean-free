<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Painel dedicado de mensagens de contato dos visitantes (independente da aba SMTP). */
final class TelaContato
{
    public static function novas(Audit $audit): int
    {
        try {
            return (int) $audit->sql("SELECT COUNT(*) FROM mcf_contatos WHERE status = 'nova'")->fetchColumn();
        } catch (Throwable) {
            return 0;
        }
    }

    public static function render(Audit $audit): string
    {
        $ativo = Ajustes::sim('contato.ativo', $audit);
        $filtro = (string) ($_GET['status'] ?? 'todas');
        if (!in_array($filtro, ['todas', 'nova', 'lida', 'arquivada'], true)) {
            $filtro = 'todas';
        }

        $total = (int) $audit->sql('SELECT COUNT(*) FROM mcf_contatos')->fetchColumn();
        $novas = (int) $audit->sql("SELECT COUNT(*) FROM mcf_contatos WHERE status = 'nova'")->fetchColumn();
        $lidas = (int) $audit->sql("SELECT COUNT(*) FROM mcf_contatos WHERE status = 'lida'")->fetchColumn();

        $resumo = '<div class="stats">'
            . '<div class="card stat"><span>Mensagens recebidas</span><b>' . Ui::num($total) . '</b><small>Armazenadas no painel</small></div>'
            . '<div class="card stat"><span>Novas</span><b>' . Ui::num($novas) . '</b><small>Aguardando leitura</small></div>'
            . '<div class="card stat"><span>Lidas</span><b>' . Ui::num($lidas) . '</b><small>Atendidas</small></div>'
            . '</div>';

        $cfgForm = Ui::form(
            'salvar_contato_status',
            '<h2>Página pública de contato (/contato/)</h2>'
            . Ui::chave('Habilitar formulário de contato público', 'contato_ativo', $ativo, 'As mensagens chegam diretamente nesta caixa de entrada. Se o SMTP do Google estiver configurado, o visitante recebe um e-mail automático de confirmação.')
            . '<div class="actions"><button class="primary">Salvar</button><a class="btn" href="../contato/?v=' . SeoRuntime::versao() . '" target="_blank" rel="noopener">Abrir /contato/</a></div>',
            'card pilha',
            'contato'
        );

        $where = $filtro === 'todas' ? '' : 'WHERE status = ?';
        $params = $filtro === 'todas' ? [] : [$filtro];
        $rows = $audit->sql("SELECT * FROM mcf_contatos {$where} ORDER BY id DESC LIMIT 100", $params)->fetchAll();

        $abasFiltro = '<div class="actions">'
            . '<a class="' . ($filtro === 'todas' ? 'primary' : 'btn') . '" href="./?t=contato">Todas (' . Ui::num($total) . ')</a>'
            . '<a class="' . ($filtro === 'nova' ? 'primary' : 'btn') . '" href="./?t=contato&status=nova">Novas (' . Ui::num($novas) . ')</a>'
            . '<a class="' . ($filtro === 'lida' ? 'primary' : 'btn') . '" href="./?t=contato&status=lida">Lidas (' . Ui::num($lidas) . ')</a>'
            . '<a class="' . ($filtro === 'arquivada' ? 'primary' : 'btn') . '" href="./?t=contato&status=arquivada">Arquivadas</a>'
            . '</div>';

        $lista = '';
        if (!$rows) {
            $lista = '<p>Nenhuma mensagem encontrada nesta visualização.</p>';
        } else {
            foreach ($rows as $r) {
                $id = (int) $r['id'];
                $st = (string) $r['status'];
                $fuso = (string) ($r['fuso'] ?? '');
                $local = Hora::doVisitante($r['criado_em'], $fuso);
                $selo = $st === 'nova' ? Ui::selo('Nova', 'aviso') : ($st === 'lida' ? Ui::selo('Lida', 'ok') : Ui::selo('Arquivada', 'neutro'));
                $confSelo = !empty($r['confirmacao_enviada'])
                    ? Ui::selo('Confirmação enviada ao visitante', 'ok')
                    : Ui::selo('Sem e-mail de confirmação', 'neutro');

                $acoes = '<div class="rev-rodape">'
                    . '<a class="btn" href="mailto:' . Ui::e($r['email']) . '?subject=' . rawurlencode('Re: ' . ($r['assunto'] ?: 'Contato Meta Clean Free')) . '">Responder por e-mail</a>';
                if ($st !== 'lida') {
                    $acoes .= Ui::form('contato_status_msg', '<input type="hidden" name="id" value="' . $id . '"><input type="hidden" name="status" value="lida"><button class="btn">Marcar como lida</button>', '', 'contato');
                }
                if ($st !== 'arquivada') {
                    $acoes .= Ui::form('contato_status_msg', '<input type="hidden" name="id" value="' . $id . '"><input type="hidden" name="status" value="arquivada"><button class="btn">Arquivar</button>', '', 'contato');
                }
                $acoes .= Ui::form('contato_apagar_msg', '<input type="hidden" name="id" value="' . $id . '"><button class="btn" data-confirmar="Apagar permanentemente esta mensagem de contato?">Apagar</button>', '', 'contato')
                    . '</div>';

                $lista .= '<article class="rev-item">'
                    . '<div class="rev-topo">'
                    . '<div class="rev-info">'
                    . '<strong>' . Ui::e($r['assunto'] !== '' ? $r['assunto'] : 'Mensagem de contato') . '</strong>'
                    . '<small>De: ' . Ui::e($r['nome'] !== '' ? $r['nome'] : 'Visitante') . ' (' . Ui::e($r['email']) . ')</small>'
                    . '<small>' . Hora::mostrar($r['criado_em']) . ' em Brasília'
                    . ($local !== '' ? ' · ' . $local . ' para quem escreveu (' . Ui::e(Hora::nomeDoFuso($fuso, $r['criado_em'])) . ')' : '') . '</small>'
                    . '</div>'
                    . '<div class="rev-status">' . $selo . $confSelo . '</div>'
                    . '</div>'
                    . '<div class="msg-corpo">' . Ui::e($r['mensagem']) . '</div>'
                    . $acoes
                    . '</article>';
            }
        }

        return $resumo . $cfgForm
            . '<section class="card pilha"><h2>Caixa de entrada</h2>' . $abasFiltro . '<div class="rev-lista">' . $lista . '</div></section>';
    }

    public static function salvarAtivo(Audit $audit, array $post): string
    {
        Ajustes::gravar($audit, ['contato.ativo' => !empty($post['contato_ativo'])]);
        $audit->record('painel', 'config', 'ok', '/admin/');
        return empty($post['contato_ativo']) ? 'Formulário desligado.' : 'Formulário ligado.';
    }

    public static function alterarStatus(Audit $audit, array $post): string
    {
        $id = (int) ($post['id'] ?? 0);
        $status = (string) ($post['status'] ?? '');
        if ($id <= 0 || !in_array($status, ['nova', 'lida', 'arquivada'], true)) {
            throw new DomainException('Mensagem ou status inválido.');
        }
        $audit->sql('UPDATE mcf_contatos SET status = ? WHERE id = ?', [$status, $id]);
        return $status === 'lida' ? 'Mensagem marcada como lida.' : 'Mensagem movida.';
    }

    public static function apagar(Audit $audit, array $post): string
    {
        $id = (int) ($post['id'] ?? 0);
        if ($id <= 0) {
            throw new DomainException('Mensagem inválida.');
        }
        $audit->sql('DELETE FROM mcf_contatos WHERE id = ?', [$id]);
        return 'Mensagem apagada.';
    }
}
