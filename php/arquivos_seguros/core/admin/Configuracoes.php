<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Telas "Configurações" e "Minha conta". */
final class Configuracoes
{
    public static function render(Audit $audit): string
    {
        $v = static fn(string $chave): string => Ajustes::texto($chave, $audit);
        return Ui::form(
            'salvar_config',
            '<h2>Identidade</h2>'
            . Ui::campo('Nome do site', 'site_nome', $v('site.nome'), ['max' => 60, 'obrigatorio' => true])
            . Ui::campo('Endereço oficial (HTTPS)', 'site_url', $v('site.url'), ['max' => 255, 'exemplo' => 'https://seusite.com.br/', 'dica' => 'Usado em endereços canônicos, sitemap.xml e links de campanha.'])
            . '<h2>Quem responde pelo site</h2><p>Aparece em Sobre, Contato, Privacidade e LGPD. A lei pede que o responsável seja identificado.</p>'
            . '<div class="pair">' . Ui::campo('Nome ou empresa', 'site_responsavel', $v('site.responsavel'), ['max' => 120])
            . Ui::campo('E-mail público', 'site_email', $v('site.email'), ['tipo' => 'email', 'max' => 190]) . '</div>'
            . Ui::campo('Outro canal de contato (opcional)', 'site_contato_url', $v('site.contato_url'), ['max' => 255, 'exemplo' => 'https://...'])
            . '<h2>Servidor</h2>'
            . Ui::chave('O site está atrás da Cloudflare ou de outro proxy', 'sistema_ip_cdn', Ajustes::sim('sistema.ip_cdn', $audit), 'Lê o endereço do visitante informado pelo proxy. Ligue só se for verdade: sem proxy, qualquer pessoa poderia falsificar o endereço.')
            . Ui::chave('Criar um backup por dia', 'copia_diaria', Ajustes::sim('copia.diaria', $audit), 'Depende da rotina agendada, explicada em Diagnóstico.')
            . Ui::campo('Quantos backups diários manter', 'copia_manter', (string) Ajustes::inteiro('copia.manter', $audit), ['tipo' => 'number', 'extra' => 'min="2" max="90"'])
            . Ui::salvar(),
            'card pilha',
            'config'
        );
    }

    public static function salvar(Audit $audit, array $post): string
    {
        Ajustes::gravar($audit, [
            'site.nome' => $post['site_nome'] ?? '',
            'site.url' => $post['site_url'] ?? '',
            'site.responsavel' => $post['site_responsavel'] ?? '',
            'site.email' => $post['site_email'] ?? '',
            'site.contato_url' => $post['site_contato_url'] ?? '',
            'sistema.ip_cdn' => !empty($post['sistema_ip_cdn']),
            'copia.diaria' => !empty($post['copia_diaria']),
            'copia.manter' => $post['copia_manter'] ?? '14',
        ]);
        $audit->record('painel', 'config', 'ok', '/admin/');
        return 'Configurações salvas.';
    }

    public static function conta(string $email): string
    {
        $atual = Ui::campo('Senha atual', 'atual', '', ['tipo' => 'password', 'max' => Setup::SENHA_MAX, 'obrigatorio' => true, 'extra' => 'autocomplete="current-password"']);
        return Ui::form('conta', '<h2>Trocar e-mail ou senha</h2>' . $atual . Tela::credenciais($email) . Ui::salvar('Salvar e sair'), 'card pilha', 'conta')
            . Ui::form('revogar', '<h2>Encerrar todas as sessões</h2><p>Use se você entrou em um computador que não é seu. A sessão também termina após 30 minutos parada ou 8 horas de uso.</p>'
                . $atual . '<div class="actions"><button class="btn">Encerrar sessões</button></div>', 'card pilha', 'conta')
            . Ui::form('limpar', '<h2>Registros de uso</h2><p>São guardados por ' . Audit::DAYS . ' dias. A rotina diária apaga os vencidos; este botão adianta uma parte.</p>'
                . '<div class="actions"><button class="btn">Remover vencidos agora</button></div>', 'card pilha', 'conta');
    }
}
