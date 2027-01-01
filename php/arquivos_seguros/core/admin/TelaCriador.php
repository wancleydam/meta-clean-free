<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Crédito do desenvolvedor no topo e no rodapé. */
final class TelaCriador
{
    public static function render(Audit $audit): string
    {
        $ativo = Ajustes::sim('criador.ativo', $audit);
        $topoAtivo = Ajustes::sim('criador.topo_ativo', $audit);
        $animacao = Ajustes::sim('criador.animacao', $audit);
        $frase = Ajustes::texto('criador.frase', $audit) ?: 'Desenvolvido por';
        $nome = Ajustes::texto('criador.nome', $audit) ?: 'Wancley Dambrovski';
        $url = Ajustes::texto('criador.url', $audit) ?: 'https://github.com/wancleydam';

        $previa = '<section class="card pilha"><h2>Como aparece</h2><div class="previa"><a class="credit" href="' . Ui::e($url) . '" target="_blank" rel="noopener">'
            . Ui::e($frase) . ' <strong>' . Ui::e($nome) . '</strong><span class="sign' . ($animacao ? ' live' : '') . '" aria-hidden="true"></span></a></div></section>';

        $form = Ui::form(
            'salvar_criador',
            '<h2>Texto e exibição</h2>'
            . '<div class="pair">'
            . Ui::campo('Frase do rodapé', 'criador_frase', $frase, ['max' => 60, 'obrigatorio' => true, 'exemplo' => 'Desenvolvido por'])
            . Ui::campo('Nome do desenvolvedor', 'criador_nome', $nome, ['max' => 100, 'obrigatorio' => true, 'exemplo' => 'Wancley Dambrovski'])
            . '</div>'
            . Ui::campo('Link do desenvolvedor (HTTPS)', 'criador_url', $url, ['tipo' => 'url', 'max' => 255, 'obrigatorio' => true, 'exemplo' => 'https://github.com/wancleydam', 'dica' => 'Precisa começar com https://.'])
            . Ui::chave('Mostrar o crédito no rodapé', 'criador_ativo', $ativo)
            . Ui::chave('Mostrar a marca ao lado do nome do site, no topo', 'criador_topo_ativo', $topoAtivo)
            . Ui::chave('Animar o brilho da marca', 'criador_animacao', $animacao, 'Desligada sozinha para quem pediu menos movimento no aparelho.')
            . Ui::salvar(),
            'card pilha',
            'criador'
        );

        return $previa . $form;
    }

    public static function salvar(Audit $audit, array $post): string
    {
        $frase = trim((string) ($post['criador_frase'] ?? 'Desenvolvido por'));
        if ($frase === '') {
            $frase = 'Desenvolvido por';
        }
        $nome = trim((string) ($post['criador_nome'] ?? 'Wancley Dambrovski'));
        if ($nome === '') {
            $nome = 'Wancley Dambrovski';
        }
        $url = trim((string) ($post['criador_url'] ?? 'https://github.com/wancleydam'));

        Ajustes::gravar($audit, [
            'criador.frase'      => $frase,
            'criador.nome'       => $nome,
            'criador.url'        => $url !== '' ? $url : 'https://github.com/wancleydam',
            'criador.ativo'      => !empty($post['criador_ativo']),
            'criador.topo_ativo' => !empty($post['criador_topo_ativo']),
            'criador.animacao'   => !empty($post['criador_animacao']),
        ]);
        $audit->record('painel', 'config', 'ok', '/admin/');
        return 'Assinatura salva.';
    }
}
