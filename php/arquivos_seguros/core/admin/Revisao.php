<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Aprovação dos guias, ligada ao texto exato por SHA-256. */
final class Revisao
{
    public static function pendentes(Audit $audit): int
    {
        $revisoes = Ajustes::revisoes($audit);
        $count = 0;
        foreach (SeoRuntime::catalogo() as $p) {
            if (($p['type'] ?? '') !== 'artigo') {
                continue;
            }
            $rev = $revisoes[$p['slug']] ?? null;
            if (!$rev || ($rev['digest'] ?? '') !== ($p['digest'] ?? '')) {
                $count++;
            }
        }
        return $count;
    }

    /** Separa nota editorial e caso real armazenados em mcf_revisoes.nota. */
    private static function separarNota(string $bruta): array
    {
        if (str_contains($bruta, ' | Caso real: ')) {
            [$n, $c] = explode(' | Caso real: ', $bruta, 2);
            return [trim($n), trim($c)];
        }
        if (str_starts_with($bruta, 'Caso real: ')) {
            return ['', trim(substr($bruta, 11))];
        }
        return [trim($bruta), ''];
    }

    public static function render(Audit $audit): string
    {
        $catalogo = SeoRuntime::catalogo();
        $revisoes = Ajustes::revisoes($audit);
        $guias = array_values(array_filter($catalogo, static fn(array $p): bool => ($p['type'] ?? '') === 'artigo'));

        $aprovados = 0;
        $cards = '';
        foreach ($guias as $g) {
            $rev = $revisoes[$g['slug']] ?? null;
            $valido = $rev !== null && ($rev['digest'] ?? '') === ($g['digest'] ?? '');
            $alterado = $rev !== null && !$valido;
            if ($valido) {
                $aprovados++;
            }
            $selo = $valido
                ? Ui::selo('Aprovado', 'ok')
                : ($alterado ? Ui::selo('Texto alterado', 'aviso') : Ui::selo('Pendente', 'neutro'));
            [$notaEdit, $casoReal] = self::separarNota((string) ($rev['nota'] ?? ''));
            $quando = $valido && !empty($rev['revisado_em'])
                ? '<span class="rev-data">Revisado em ' . Hora::mostrar($rev['revisado_em'], 'd/m/Y') . '</span>'
                : '';

            $form = Ui::form(
                'revisar_guia',
                '<input type="hidden" name="slug" value="' . Ui::e($g['slug']) . '">'
                . '<div class="rev-campos">'
                . '<label class="campo"><span>Nota editorial</span>'
                . '<input type="text" name="nota" maxlength="120" value="' . Ui::e($notaEdit) . '" placeholder="Ex.: Revisão técnica, clareza e links conferidos"></label>'
                . '<label class="campo"><span>Caso real testado</span>'
                . '<input type="text" name="caso_real" maxlength="100" value="' . Ui::e($casoReal) . '" placeholder="Ex.: Testado com JPG de celular e PDF corporativo"></label>'
                . '</div>'
                . '<div class="rev-rodape">'
                . '<a class="btn" href="..' . Ui::e($g['path']) . '" target="_blank" rel="noopener">Abrir guia</a>'
                . '<button class="' . ($valido ? 'btn' : 'primary') . '">' . ($valido ? 'Atualizar revisão' : 'Aprovar guia') . '</button>'
                . '</div>',
                'rev-form',
                'revisao'
            );

            $cards .= '<article class="rev-item">'
                . '<div class="rev-topo">'
                . '<div class="rev-info">'
                . '<a class="link" href="..' . Ui::e($g['path']) . '" target="_blank" rel="noopener"><strong>' . Ui::e($g['title']) . '</strong></a>'
                . '<small>' . Ui::e($g['category']) . ' · ' . Ui::num($g['words']) . ' palavras · Atualizado em ' . Ui::e($g['updated']) . '</small>'
                . '</div>'
                . '<div class="rev-status">' . $selo . $quando . '</div>'
                . '</div>'
                . $form
                . '</article>';
        }

        $lote = Ui::form(
            'revisar_todos',
            '<p>Leia cada guia antes de aprovar. Se o texto mudar em uma atualização, a aprovação cai e o guia volta para esta lista.</p>'
            . '<div class="actions"><button class="btn" data-confirmar="Marcar todos os ' . count($guias) . ' guias como revisados na versão atual?">Aprovar todos os guias pendentes</button></div>',
            'card pilha',
            'revisao'
        );

        return '<div class="stats">'
            . '<div class="card stat"><span>Guias publicados</span><b>' . Ui::num(count($guias)) . '</b><small>Catálogo editorial</small></div>'
            . '<div class="card stat"><span>Aprovados (versão atual)</span><b>' . Ui::num($aprovados) . '</b><small>Elegíveis para AdSense</small></div>'
            . '<div class="card stat"><span>Pendentes</span><b>' . Ui::num(count($guias) - $aprovados) . '</b><small>Aguardando conferência</small></div>'
            . '</div>'
            . $lote
            . '<section class="card pilha"><h2>Lista de guias para revisão</h2><div class="rev-lista">' . $cards . '</div></section>';
    }

    public static function aprovarUm(Audit $audit, array $post): string
    {
        $slug = trim((string) ($post['slug'] ?? ''));
        $path = '/guias/' . $slug . '/';
        $catalogo = SeoRuntime::catalogo();
        if (!isset($catalogo[$path]) || ($catalogo[$path]['type'] ?? '') !== 'artigo') {
            throw new DomainException('Guia desconhecido.');
        }
        $limpar = static fn(string $s, int $max): string => mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f]+/', ' ', $s)), 0, $max);
        $notaEdit = $limpar((string) ($post['nota'] ?? ''), 120);
        $casoReal = $limpar((string) ($post['caso_real'] ?? ''), 100);
        $notaFinal = $notaEdit;
        if ($casoReal !== '') {
            $notaFinal = $notaEdit !== '' ? ($notaEdit . ' | Caso real: ' . $casoReal) : ('Caso real: ' . $casoReal);
        }
        $notaFinal = mb_substr($notaFinal, 0, 240);
        $digest = (string) $catalogo[$path]['digest'];
        $audit->sql(
            'INSERT INTO mcf_revisoes (slug, digest, nota, revisado_em) VALUES (?, ?, ?, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE digest = VALUES(digest), nota = VALUES(nota), revisado_em = VALUES(revisado_em)',
            [$slug, $digest, $notaFinal]
        );
        Ajustes::invalidar('revisoes');
        $audit->record('painel', 'revisao', 'ok', '/admin/');
        $audit->history('revisao.aprovada', $slug, $notaFinal !== '' ? $notaFinal : 'Guia aprovado');
        return 'Guia aprovado: ' . $catalogo[$path]['title'] . '.';
    }

    public static function aprovarTodos(Audit $audit): string
    {
        $n = 0;
        $audit->db->beginTransaction();
        try {
            foreach (SeoRuntime::catalogo() as $p) {
                if (($p['type'] ?? '') !== 'artigo') {
                    continue;
                }
                $audit->sql(
                    'INSERT INTO mcf_revisoes (slug, digest, nota, revisado_em) VALUES (?, ?, ?, UTC_TIMESTAMP())
                     ON DUPLICATE KEY UPDATE digest = VALUES(digest), revisado_em = VALUES(revisado_em)',
                    [$p['slug'], $p['digest'], '']
                );
                $n++;
            }
            $audit->db->commit();
        } catch (Throwable $e) {
            if ($audit->db->inTransaction()) {
                $audit->db->rollBack();
            }
            throw $e;
        }
        Ajustes::invalidar('revisoes');
        $audit->record('painel', 'revisao', 'ok', '/admin/');
        $audit->history('revisao.lote', 'guias', $n . ' guias aprovados');
        return $n . ' guias aprovados na versão atual.';
    }
}
