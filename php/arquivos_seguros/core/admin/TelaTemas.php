<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Cores, fonte, botões e calendário de datas comemorativas. */
final class TelaTemas
{
    public static function salvar(Audit $audit, array $post): string
    {
        $base = (string) ($post['tema_base'] ?? 'padrao');
        if (!isset(Temas::BASE[$base])) $base = 'padrao';
        $forma = (string) ($post['tema_forma'] ?? 'suave');
        if (!isset(Temas::FORMAS[$forma])) $forma = 'suave';
        $estilo = (string) ($post['tema_estilo'] ?? 'cheio');
        if (!isset(Temas::ESTILOS[$estilo])) $estilo = 'cheio';
        $fonte = (string) ($post['tema_fonte'] ?? 'inter');
        if (!isset(Temas::FONTES[$fonte])) $fonte = 'inter';
        $forcar = (string) ($post['tema_sazonal_forcar'] ?? '');
        if ($forcar !== '' && !isset(Temas::SAZONAIS[$forcar])) $forcar = '';

        $corFundo = trim((string) ($post['tema_cor_fundo'] ?? ''));
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $corFundo)) $corFundo = '';
        $corDestaque = trim((string) ($post['tema_cor_destaque'] ?? ''));
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $corDestaque)) $corDestaque = '';

        $cal = [];
        $ano = (int) date('Y');
        foreach (Temas::SAZONAIS as $slug => $def) {
            $iniDef = $def['inicio'] === 'auto' ? Temas::janelaMovel($slug, $ano)[0] : $def['inicio'];
            $fimDef = $def['fim'] === 'auto' ? Temas::janelaMovel($slug, $ano)[1] : $def['fim'];
            $inicio = trim((string) ($post['saz_inicio_' . $slug] ?? $iniDef));
            $fim = trim((string) ($post['saz_fim_' . $slug] ?? $fimDef));
            if (!preg_match('/^\d{2}-\d{2}$/', $inicio)) $inicio = $iniDef;
            if (!preg_match('/^\d{2}-\d{2}$/', $fim)) $fim = $fimDef;
            $banner = mb_substr(trim((string) ($post['saz_banner_' . $slug] ?? $def['banner'])), 0, 140);
            $cal[$slug] = [
                'ativo'  => !empty($post['saz_ativo_' . $slug]),
                'banner' => $banner !== '' ? $banner : $def['banner'],
            ];
            // Só guarda a data que você mudou. As outras seguem o calendário de cada ano.
            if ([$inicio, $fim] !== [$iniDef, $fimDef]) {
                $cal[$slug] += ['inicio' => $inicio, 'fim' => $fim];
            }
        }

        Ajustes::gravar($audit, [
            'tema.base'           => $base,
            'tema.cor_fundo'      => $corFundo,
            'tema.cor_destaque'   => $corDestaque,
            'tema.forma'          => $forma,
            'tema.estilo'         => $estilo,
            'tema.fonte'          => $fonte,
            'tema.animacoes'      => !empty($post['tema_animacoes']),
            'tema.banner'         => !empty($post['tema_banner']),
            'tema.sazonal_auto'   => !empty($post['tema_sazonal_auto']),
            'tema.sazonal_forcar' => $forcar,
            'tema.calendario'     => json_encode($cal, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
        ]);
        $audit->record('painel', 'config', 'ok', '/admin/');
        return 'Aparência salva.';
    }

    public static function render(Audit $audit): string
    {
        $ativo = Temas::ativo($audit);
        $cal = Temas::calendario($audit);

        $optsBase = [];
        foreach (Temas::BASE as $k => $v) $optsBase[$k] = $v[0];
        $optsForcar = ['' => 'Não, seguir o calendário'];
        foreach (Temas::SAZONAIS as $k => $v) $optsForcar[$k] = $v['nome'];

        $linhas = '';
        foreach ($cal as $slug => $item) {
            $chk = $item['ativo'] ? ' checked' : '';
            $thumb = '../temas/' . Ui::e($slug) . '/' . Ui::e(Temas::figura($slug));
            $linhas .= '<tr>'
                . '<td><label class="check"><input type="checkbox" name="saz_ativo_' . Ui::e($slug) . '" value="1"' . $chk . '>'
                . '<img src="' . $thumb . '" alt="" width="32" height="32" class="tema-thumb">'
                . '<span>' . Ui::e($item['nome']) . '</span></label></td>'
                . '<td><input type="text" name="saz_inicio_' . Ui::e($slug) . '" value="' . Ui::e($item['inicio']) . '" pattern="\d{2}-\d{2}" maxlength="5"></td>'
                . '<td><input type="text" name="saz_fim_' . Ui::e($slug) . '" value="' . Ui::e($item['fim']) . '" pattern="\d{2}-\d{2}" maxlength="5"></td>'
                . '<td><input type="text" name="saz_banner_' . Ui::e($slug) . '" value="' . Ui::e($item['banner']) . '" maxlength="140"></td>'
                . '</tr>';
        }

        $estado = $ativo['sazonal'] !== null
            ? 'Tema sazonal ativo agora: <strong>' . Ui::e($ativo['sazonal']['nome']) . '</strong>'
            : 'Tema base ativo agora: <strong>' . Ui::e(Temas::BASE[$ativo['base']][0] ?? 'Meta Clean Free') . '</strong>';

        $conteudo = '<p>' . $estado . '.</p>'
            . '<h2>Cores e texto</h2>'
            . '<div class="pair">'
            . Ui::escolha('Tema visual base', 'tema_base', Ajustes::texto('tema.base', $audit), $optsBase)
            . Ui::escolha('Fonte principal', 'tema_fonte', Ajustes::texto('tema.fonte', $audit), Temas::FONTES)
            . '</div>'
            . '<div class="pair">'
            . Ui::campo('Cor de fundo personalizada (opcional, #RRGGBB)', 'tema_cor_fundo', Ajustes::texto('tema.cor_fundo', $audit), ['max' => 7, 'exemplo' => '#f6f8fc'])
            . Ui::campo('Cor de destaque personalizada (opcional, #RRGGBB)', 'tema_cor_destaque', Ajustes::texto('tema.cor_destaque', $audit), ['max' => 7, 'exemplo' => '#0a3ef0'])
            . '</div>'
            . '<div class="pair">'
            . Ui::escolha('Formato dos botões', 'tema_forma', Ajustes::texto('tema.forma', $audit), Temas::FORMAS)
            . Ui::escolha('Estilo dos botões', 'tema_estilo', Ajustes::texto('tema.estilo', $audit), Temas::ESTILOS)
            . '</div>'
            . '<h2>Datas comemorativas</h2><p>A faixa aparece em todo o site, menos nas páginas legais. O cenário fica só no início, e as animações, só nas páginas da ferramenta.</p>'
            . Ui::chave('Trocar o enfeite sozinho em cada data', 'tema_sazonal_auto', Ajustes::sim('tema.sazonal_auto', $audit))
            . Ui::chave('Mostrar a faixa e o cenário', 'tema_banner', Ajustes::sim('tema.banner', $audit))
            . Ui::chave('Mostrar animações', 'tema_animacoes', Ajustes::sim('tema.animacoes', $audit), 'O visitante pode pausar, e quem pediu menos movimento no aparelho não vê.')
            . Ui::escolha('Ver um enfeite fora da data', 'tema_sazonal_forcar', Ajustes::texto('tema.sazonal_forcar', $audit), $optsForcar)
            . '<div class="scroll"><table><thead><tr><th>Data</th><th>Início (mês-dia)</th><th>Fim (mês-dia)</th><th>Frase da faixa</th></tr></thead><tbody>'
            . $linhas
            . '</tbody></table></div>'
            . Ui::salvar('Salvar aparência');

        return Ui::form('salvar_temas', $conteudo, 'card pilha temas-painel', 'temas');
    }
}
