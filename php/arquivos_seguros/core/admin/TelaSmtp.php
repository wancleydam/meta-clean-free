<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Tela dedicada para configuração e teste do SMTP do Google (Gmail). */
final class TelaSmtp
{
    public static function render(Audit $audit): string
    {
        $gEmail = Ajustes::texto('smtp.google_email', $audit);
        $gSenhaTem = Ajustes::segredo('smtp.google_senha', $audit) !== '';
        $porta = Ajustes::texto('smtp.google_porta', $audit) ?: 'auto';
        $smtpPronto = ContactMailer::available($audit);

        $resumo = '<div class="stats">'
            . '<div class="card stat"><span>Envio pelo Gmail</span><b>' . ($smtpPronto ? 'Configurado' : 'Pendente') . '</b><small>Servidor smtp.gmail.com</small></div>'
            . '<div class="card stat"><span>Porta</span><b>' . ($porta === 'auto' ? 'Automática' : ($porta === '465' ? '465 (SSL)' : '587 (STARTTLS)')) . '</b><small>Conexão sempre cifrada</small></div>'
            . '<div class="card stat"><span>Finalidade</span><b>Confirmação</b><small>Avisa o visitante que a mensagem chegou</small></div>'
            . '</div>';

        $opcoesPorta = [
            'auto' => 'Automática (tenta a 465 e, se falhar, a 587)',
            '465'  => '465, SSL direto (a mais aceita em hospedagem compartilhada)',
            '587'  => '587, STARTTLS',
        ];

        $form = Ui::form(
            'salvar_smtp',
            '<h2>Conta do Gmail</h2>'
            . '<p>Use uma <strong>Senha de app de 16 dígitos</strong> (Conta Google → Segurança → Verificação em duas etapas → Senhas de app). O servidor <code>smtp.gmail.com</code> é configurado automaticamente para enviar a confirmação de recebimento ao visitante.</p>'
            . '<div class="pair">'
            . Ui::campo('E-mail do Google', 'smtp_google_email', $gEmail, ['tipo' => 'email', 'max' => 190, 'exemplo' => 'seuemail@gmail.com', 'dica' => 'Conta Gmail ou Google Workspace remetente.'])
            . '<label class="campo"><span>Senha de app (16 dígitos)</span><input type="password" name="smtp_google_senha" maxlength="19" autocomplete="new-password" placeholder="' . ($gSenhaTem ? 'Salva (16 dígitos). Deixe vazio para manter' : 'xxxx xxxx xxxx xxxx') . '"><small>Espaços são removidos automaticamente.</small></label>'
            . '</div>'
            . Ui::escolha('Porta e criptografia', 'smtp_google_porta', $porta, $opcoesPorta)
            . ($gSenhaTem ? Ui::chave('Remover senha SMTP salva', 'smtp_limpar_senha', false) : '')
            . Ui::salvar('Salvar SMTP do Google'),
            'card pilha',
            'smtp'
        );

        $teste = Ui::form(
            'testar_smtp',
            '<h2>Testar o envio</h2>'
            . '<p>Envia um e-mail de verdade para <code>' . Ui::e($gEmail !== '' ? $gEmail : 'seu e-mail configurado') . '</code>. Se falhar, a tela mostra o motivo.</p>'
            . '<div class="actions"><button class="btn"' . ($smtpPronto ? '' : ' disabled') . '>Enviar e-mail de teste agora</button></div>',
            'card pilha',
            'smtp'
        );

        return $resumo . $form . $teste;
    }

    public static function testar(Audit $audit): string
    {
        $r = ContactMailer::testarSmtp($audit);
        if (!$r['sent']) {
            throw new DomainException('O teste falhou. ' . $r['error']);
        }
        return 'E-mail de teste enviado. Confira a caixa de entrada.';
    }

    public static function salvar(Audit $audit, array $post): string
    {
        $smtpEmail = trim((string) ($post['smtp_google_email'] ?? ''));
        $porta = (string) ($post['smtp_google_porta'] ?? 'auto');
        if (!in_array($porta, ['auto', '465', '587'], true)) {
            $porta = 'auto';
        }
        $smtpSenhaRaw = (string) ($post['smtp_google_senha'] ?? '');
        $smtpSenhaLimpa = preg_replace('/\s+/', '', $smtpSenhaRaw) ?? '';
        $smtpSenhaAtual = Ajustes::segredo('smtp.google_senha', $audit);

        if (!empty($post['smtp_limpar_senha'])) {
            $smtpSenhaFinal = '';
        } elseif ($smtpSenhaLimpa !== '') {
            if (!preg_match('/^[a-zA-Z0-9]{16}$/', $smtpSenhaLimpa)) {
                throw new DomainException('A senha de app do Google deve ter exatamente 16 dígitos (letras ou números, sem espaços).');
            }
            $smtpSenhaFinal = $smtpSenhaLimpa;
        } else {
            $smtpSenhaFinal = $smtpSenhaAtual;
        }

        Ajustes::gravar($audit, [
            'smtp.google_email' => $smtpEmail,
            'smtp.google_senha' => $smtpSenhaFinal,
            'smtp.google_porta' => $porta,
        ]);
        $audit->record('painel', 'config', 'ok', '/admin/');
        return 'E-mail salvo.';
    }
}
