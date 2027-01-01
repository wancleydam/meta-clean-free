<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Saúde do servidor, com o que fazer em cada caso. */
final class Diagnostico
{
    public static function render(Audit $audit): string
    {
        $linhas = '';
        $rotulos = ['ok' => 'Certo', 'aviso' => 'Atenção', 'erro' => 'Erro', 'neutro' => 'Opcional'];
        $item = static function (string $nome, string $valor, string $estado, string $dica = '') use (&$linhas, $rotulos): void {
            $linhas .= '<tr><td><strong>' . Ui::e($nome) . '</strong>' . ($dica !== '' && $estado !== 'ok' ? '<small>' . Ui::e($dica) . '</small>' : '') . '</td><td>'
                . Ui::e($valor) . '</td><td>' . Ui::selo($rotulos[$estado], $estado) . '</td></tr>';
        };
        $item('PHP', PHP_VERSION, PHP_VERSION_ID >= 80200 ? 'ok' : 'aviso', 'Funciona no 8.1, mas essa versão não recebe mais correções de segurança. Peça o 8.3 ou mais novo na hospedagem.');
        $item('Banco de dados', (string) $audit->sql('SELECT VERSION()')->fetchColumn(), 'ok');
        $antes = microtime(true);
        $banco = Hora::em((string) $audit->sql('SELECT UTC_TIMESTAMP(6)')->fetchColumn());
        $diferenca = abs((float) $banco->format('U.u') - ($antes + microtime(true)) / 2);
        $item('Relógio do PHP e do banco', $diferenca < 1 ? 'Iguais, com ' . Ui::num(round(1000 * $diferenca)) . ' ms de diferença' : Ui::num(round($diferenca)) . ' s de diferença', $diferenca < 1 ? 'ok' : 'erro', 'Peça à hospedagem para acertar o relógio dos servidores.');
        $linhas .= '<tr data-precisao><td><strong>Relógio do servidor e do seu aparelho</strong><small>A hora de Brasília fica no alto do menu, em todas as telas.</small></td><td>Comparando…</td><td>' . Ui::selo('Opcional', 'neutro') . '</td></tr>';
        $item('Regras de fuso horário', 'Versão ' . timezone_version_get(), 'ok');
        $site = Ajustes::texto('site.url', $audit);
        $item('Endereço oficial', $site ?: 'Não definido', $site !== '' ? 'ok' : 'aviso', 'Preencha em Configurações.');
        foreach (['openssl' => 'E-mail e backups', 'sodium' => 'Cifra dos backups', 'zlib' => 'Compactação dos backups'] as $ext => $uso) {
            $tem = extension_loaded($ext);
            $item($uso, ($tem ? 'Extensão ' : 'Falta a extensão ') . $ext, $tem ? 'ok' : ($ext === 'openssl' ? 'erro' : 'neutro'), 'Ative no painel PHP da hospedagem.');
        }
        $grava = is_writable(MCF_PRIVATE_DIR);
        $item('Pasta arquivos_seguros', $grava ? 'Com permissão de escrita' : 'Sem permissão de escrita', $grava ? 'ok' : 'erro', 'Dê permissão 0700 ao dono da pasta.');
        $livre = @disk_free_space(MCF_PRIVATE_DIR);
        if ($livre !== false) {
            $item('Espaço em disco', Ui::bytes((int) $livre) . ' livres', $livre > 524288000 ? 'ok' : 'aviso', 'Menos de 500 MB livres.');
        }
        $instalador = is_file(MCF_PUBLIC_DIR . '/install.php');
        $item('Instalador', $instalador ? 'install.php ainda está no site' : 'Removido', $instalador ? 'aviso' : 'ok', 'Apague install.php da pasta pública.');
        $fixas = count(Setup::paginasAntigas());
        $item('Páginas do site', $fixas ? Ui::plural($fixas, 'página fixa antiga', 'páginas fixas antigas') : 'Entregues pelo painel', $fixas ? 'erro' : 'ok', 'Apague os arquivos index.html das pastas das páginas. Com eles, o site pode abrir sem formulário, privacidade e dados para buscadores.');
        $antigos = array_filter(['sitemap.xml', 'robots.txt', 'ads.txt'], static fn(string $f): bool => is_file(MCF_PUBLIC_DIR . '/' . $f));
        $item('Arquivos para buscadores', $antigos ? 'Cópias antigas: ' . implode(', ', $antigos) : 'Gerados pelo painel', $antigos ? 'aviso' : 'ok', 'Apague essas cópias da pasta pública. Elas podem esconder a versão atual.');
        $email = ContactMailer::available($audit);
        $item('E-mail de confirmação', $email ? 'Configurado' : 'Não configurado', $email ? 'ok' : 'neutro', 'As mensagens chegam ao painel mesmo sem e-mail.');
        $proxy = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''));
        $semAviso = $proxy !== '' && !Ajustes::sim('sistema.ip_cdn', $audit);
        $item('Seu endereço, visto pelo servidor', Audit::ip(), $semAviso ? 'aviso' : 'ok', 'Há um proxy na frente do site. Se ele for seu, como a Cloudflare, informe em Configurações.');
        $rotina = Rotina::ultima();
        $item('Rotina diária', $rotina ? date('d/m/Y H:i', $rotina) : 'Nunca executada', $rotina && time() - $rotina < 93600 ? 'ok' : 'aviso', 'Agende o comando abaixo. Sem ele, registros vencidos demoram a ser apagados e não há backup diário.');

        $comando = 'php ' . MCF_PRIVATE_DIR . '/rotina.php';
        $horaUtc = (new DateTimeImmutable('today 03:00'))->setTimezone(new DateTimeZone('UTC'))->format('G');
        return '<section class="card"><div class="scroll"><table><thead><tr><th>Item</th><th>Situação</th><th></th></tr></thead><tbody>' . $linhas . '</tbody></table></div></section>'
            . '<section class="card pilha"><h2>Rotina diária</h2><p>No agendador (cron) da hospedagem, execute este comando uma vez por dia. Ele apaga registros com mais de '
            . Audit::DAYS . ' dias e cria o backup.</p><p>O agendador da Hostinger e de muitas hospedagens usa UTC, não a hora de Brasília. Para rodar às 3h daqui, programe <strong>' . $horaUtc . 'h</strong>, ou <code>0 ' . $horaUtc . ' * * *</code>.</p><pre>' . Ui::e($comando) . '</pre><div class="actions">'
            . '<button type="button" class="btn" data-copiar-texto="' . Ui::e($comando) . '">Copiar comando</button>'
            . Ui::form('executar_rotina', '<button class="btn">Executar agora</button>', '', 'diagnostico') . '</div></section>';
    }
}
