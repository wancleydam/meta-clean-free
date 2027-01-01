<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Gerador de links de campanha UTM integrado ao catálogo de páginas/guias do Meta Clean Free. */
final class Utm
{
    public const CANAIS = [
        'instagram' => ['Instagram (bio/story)', 'instagram', 'social'],
        'facebook' => ['Facebook (publicação)', 'facebook', 'social'],
        'whatsapp' => ['WhatsApp', 'whatsapp', 'mensagem'],
        'youtube' => ['YouTube (descrição)', 'youtube', 'video'],
        'linkedin' => ['LinkedIn', 'linkedin', 'social'],
        'tiktok' => ['TikTok', 'tiktok', 'social'],
        'email' => ['Newsletter / E-mail', 'newsletter', 'email'],
        'google' => ['Google Ads', 'google', 'cpc'],
        'meta' => ['Meta Ads', 'facebook', 'cpc'],
        'impresso' => ['Material impresso / QR', 'impresso', 'qrcode'],
    ];

    public static function render(Audit $audit): string
    {
        $site = Ajustes::siteUrl($audit) ?: 'https://seusite.com.br/';
        $optRotas = '';
        foreach (SeoRuntime::catalogo() as $path => $p) {
            if ($path === '/contato/') {
                continue;
            }
            $url = $site . ltrim($path, '/');
            $optRotas .= '<option value="' . Ui::e($url) . '">' . Ui::e($p['title'] . ' (' . $path . ')') . '</option>';
        }
        $optCanais = '<option value="">Escolher canal pronto (opcional)</option>';
        foreach (self::CANAIS as $k => [$rotulo, $orig, $mid]) {
            $optCanais .= '<option value="' . Ui::e($k) . '" data-source="' . Ui::e($orig) . '" data-medium="' . Ui::e($mid) . '">' . Ui::e($rotulo) . '</option>';
        }

        return '<section class="card pilha" data-utm-box>'
            . '<h2>Montar link de campanha</h2>'
            . '<p>Normaliza automaticamente para minúsculas, sem acento e com hífens — exatamente no padrão aceito pelo GA4 e pelo <code>google.js</code> do Meta Clean Free.</p>'
            . '<label class="campo"><span>Página de destino</span><select data-utm-destino>' . $optRotas . '</select></label>'
            . '<label class="campo"><span>Canal pronto</span><select data-utm-canal>' . $optCanais . '</select></label>'
            . '<div class="pair-3">'
            . Ui::campo('Origem (utm_source)', 'utm_source', '', ['max' => 80, 'exemplo' => 'instagram', 'extra' => 'data-utm-field="source"'])
            . Ui::campo('Mídia (utm_medium)', 'utm_medium', '', ['max' => 80, 'exemplo' => 'social', 'extra' => 'data-utm-field="medium"'])
            . Ui::campo('Campanha (utm_campaign)', 'utm_campaign', '', ['max' => 80, 'exemplo' => 'privacidade-fotos', 'extra' => 'data-utm-field="campaign"'])
            . '</div>'
            . '<div class="pair">'
            . Ui::campo('Conteúdo (utm_content, opcional)', 'utm_content', '', ['max' => 80, 'exemplo' => 'carrossel-gps', 'extra' => 'data-utm-field="content"'])
            . Ui::campo('Termo (utm_term, opcional)', 'utm_term', '', ['max' => 80, 'exemplo' => 'remover-exif', 'extra' => 'data-utm-field="term"'])
            . '</div>'
            . '<div class="utm-saida"><strong>URL pronta para divulgação</strong>'
            . '<code data-utm-url>' . Ui::e($site) . '</code>'
            . '<div class="actions"><button type="button" class="primary" data-copiar-utm>Copiar URL</button></div></div>'
            . '</section>'
            . '<section class="card"><h2>Boas práticas de medição</h2><ul class="lista-links">'
            . '<li>Use nomes estáveis em minúsculas (ex.: <code>instagram</code>, nunca <code>Instagram Oficial</code>).</li>'
            . '<li>Nunca use UTM em links internos do próprio site (sobrescreve a origem real no GA4).</li>'
            . '<li>Nunca inclua e-mail, nome ou dados pessoais nos parâmetros.</li>'
            . '</ul></section>';
    }
}
