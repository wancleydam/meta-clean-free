<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Componentes visuais padronizados do painel do superusuário (alinhado ao NewLinky). */
final class Ui
{
    public static function e(mixed $text): string
    {
        return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    public static function num(mixed $value): string
    {
        return number_format((float) $value, 0, ',', '.');
    }

    public static function plural(int $n, string $um, string $varios): string
    {
        return self::num($n) . ' ' . ($n === 1 ? $um : $varios);
    }

    public static function bytes(int $b): string
    {
        if ($b < 1024) return $b . ' B';
        if ($b < 1048576) return number_format($b / 1024, 1, ',', '.') . ' KB';
        if ($b < 1073741824) return number_format($b / 1048576, 1, ',', '.') . ' MB';
        return number_format($b / 1073741824, 2, ',', '.') . ' GB';
    }

    /** Gráfico de barras dos últimos 14 dias: ['AAAA-MM-DD' => total], do mais novo para o mais antigo. */
    public static function barras(array $dias): string
    {
        $dias = array_reverse(array_slice($dias, 0, 14, true), true);
        $maior = max(1, ...array_values($dias));
        $html = '';
        foreach ($dias as $dia => $total) {
            $altura = (int) ceil(74 * $total / $maior);
            $data = new DateTimeImmutable($dia);
            $html .= '<div><b>' . self::num($total) . '</b><svg width="26" height="78" role="img" aria-label="' . $data->format('d/m/Y') . '"><rect x="0" y="' . (76 - $altura)
                . '" width="26" height="' . $altura . '" rx="4"/></svg><small>' . $data->format('d/m') . '</small></div>';
        }
        return '<div class="bars">' . $html . '</div>';
    }

    /** Cartão com nomes e totais: ['nome' => 12]. */
    public static function ranking(string $titulo, array $itens, string $vazio): string
    {
        $html = '';
        foreach ($itens as $nome => $total) {
            $html .= '<div class="rank"><span>' . self::e($nome) . '</span><b>' . self::num($total) . '</b></div>';
        }
        return '<section class="card"><h2>' . self::e($titulo) . '</h2>' . ($html ?: '<p>' . self::e($vazio) . '</p>') . '</section>';
    }

    public static function csrf(): string
    {
        return '<input type="hidden" name="csrf" value="' . self::e($_SESSION['csrf'] ?? '') . '">';
    }

    public static function form(string $acao, string $corpo, string $classe = 'card pilha', string $tela = ''): string
    {
        $url = './' . ($tela !== '' ? '?t=' . urlencode($tela) : '');
        return '<form method="post" action="' . self::e($url) . '"' . ($classe !== '' ? ' class="' . self::e($classe) . '"' : '') . '>'
            . self::csrf() . '<input type="hidden" name="acao_painel" value="' . self::e($acao) . '">' . $corpo . '</form>';
    }

    public static function selo(string $texto, string $tipo = 'neutro'): string
    {
        return '<span class="selo ' . self::e($tipo) . '">' . self::e($texto) . '</span>';
    }

    public static function campo(string $rotulo, string $nome, string $valor, array $o = []): string
    {
        $tipo = $o['tipo'] ?? 'text';
        $max = isset($o['max']) ? ' maxlength="' . (int) $o['max'] . '"' : '';
        $ph = isset($o['exemplo']) ? ' placeholder="' . self::e($o['exemplo']) . '"' : '';
        $req = !empty($o['obrigatorio']) ? ' required' : '';
        $extra = isset($o['extra']) ? ' ' . $o['extra'] : '';
        $dica = isset($o['dica']) && $o['dica'] !== '' ? '<small>' . self::e($o['dica']) . '</small>' : '';
        return '<label class="campo"><span>' . self::e($rotulo) . '</span>'
            . '<input type="' . self::e($tipo) . '" name="' . self::e($nome) . '" value="' . self::e($valor) . '"' . $max . $ph . $req . $extra . '>'
            . $dica . '</label>';
    }

    public static function area(string $rotulo, string $nome, string $valor, array $o = []): string
    {
        $linhas = (int) ($o['linhas'] ?? 3);
        $max = isset($o['max']) ? ' maxlength="' . (int) $o['max'] . '"' : '';
        $ph = isset($o['exemplo']) ? ' placeholder="' . self::e($o['exemplo']) . '"' : '';
        $extra = isset($o['extra']) ? ' ' . $o['extra'] : '';
        $dica = isset($o['dica']) && $o['dica'] !== '' ? '<small>' . self::e($o['dica']) . '</small>' : '';
        return '<label class="campo"><span>' . self::e($rotulo) . '</span>'
            . '<textarea name="' . self::e($nome) . '" rows="' . $linhas . '"' . $max . $ph . $extra . '>' . self::e($valor) . '</textarea>'
            . $dica . '</label>';
    }

    public static function chave(string $rotulo, string $nome, bool $marcado, string $dica = ''): string
    {
        return '<label class="check-card"><input type="checkbox" name="' . self::e($nome) . '" value="1"' . ($marcado ? ' checked' : '') . '>'
            . '<span><strong>' . self::e($rotulo) . '</strong>' . ($dica !== '' ? '<small>' . self::e($dica) . '</small>' : '') . '</span></label>';
    }

    /** @param array<string,string> $opcoes */
    public static function escolha(string $rotulo, string $nome, string $valor, array $opcoes, array $o = []): string
    {
        $req = !empty($o['obrigatorio']) ? ' required' : '';
        $extra = isset($o['extra']) ? ' ' . $o['extra'] : '';
        $dica = isset($o['dica']) && $o['dica'] !== '' ? '<small>' . self::e($o['dica']) . '</small>' : '';
        $h = '<label class="campo"><span>' . self::e($rotulo) . '</span>'
            . '<select name="' . self::e($nome) . '"' . $req . $extra . '>';
        foreach ($opcoes as $val => $texto) {
            $valStr = (string) $val;
            $h .= '<option value="' . self::e($valStr) . '"' . ($valStr === $valor ? ' selected' : '') . '>'
                . self::e((string) $texto) . '</option>';
        }
        return $h . '</select>' . $dica . '</label>';
    }

    /** @param array<string,array{0:string,1:string}> $opcoes */
    public static function escolhas(string $titulo, string $nome, array $opcoes, string $atual): string
    {
        $h = '<fieldset class="escolhas"><legend>' . self::e($titulo) . '</legend>';
        foreach ($opcoes as $val => [$rotulo, $desc]) {
            $h .= '<label class="escolha"><input type="radio" name="' . self::e($nome) . '" value="' . self::e($val) . '"' . ($val === $atual ? ' checked' : '') . '>'
                . '<span><strong>' . self::e($rotulo) . '</strong><small>' . self::e($desc) . '</small></span></label>';
        }
        return $h . '</fieldset>';
    }

    public static function salvar(string $texto = 'Salvar alterações'): string
    {
        return '<div class="acoes-fim"><button class="primary">' . self::e($texto) . '</button></div>';
    }

    public static function icone(string $nome): string
    {
        $paths = [
            'inicio' => '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/>',
            'relatorio' => '<path d="M4 19h16M7 16V9m5 7V5m5 11v-4"/>',
            'busca' => '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
            'google' => '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 12h-9"/>',
            'adsense' => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9h2.5a2 2 0 0 1 0 4H7m7-4 3 6m-2.5-2h2"/>',
            'utm' => '<path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07"/>',
            'carta' => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        'paleta' => '<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4.5A4.5 4.5 0 0 0 12 3z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/>',
            'livro' => '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 7h8M8 11h8"/>',
            'engrenagem' => '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
            'copia' => '<path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
            'pulso' => '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
            'conta' => '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
            'sair' => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
            'externo' => '<path d="M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
            'certo' => '<path d="m5 13 4 4L19 7"/>',
            'fechar' => '<path d="M18 6 6 18M6 6l12 12"/>',
            'info' => '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4h.01"/>',
            'codigo' => '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
            'menu' => '<path d="M4 7h16M4 12h16M4 17h16"/>',
        ];
        $d = $paths[$nome] ?? $paths['info'];
        return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
    }
}
