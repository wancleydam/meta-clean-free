<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Tarefa diária: apaga registros vencidos e cria o backup. Usada pelo agendador e pelo painel. */
final class Rotina
{
    private const MARCA = MCF_PRIVATE_DIR . '/mcf-rotina-ultima.txt';

    /** Devolve um resumo do que foi feito. */
    public static function executar(Audit $audit): string
    {
        $removidos = $audit->purge(PHP_INT_MAX);
        $resumo = 'Registros vencidos removidos: ' . $removidos . '.';
        if (Ajustes::sim('copia.diaria', $audit)) {
            $hoje = date('Y-m-d');
            $feita = array_filter(Copia::lista(), static fn(array $c): bool => $c['tipo'] === 'diaria' && Hora::mostrar($c['quando'], 'Y-m-d') === $hoje);
            $resumo .= $feita ? ' O backup de hoje já existe.' : ' Backup criado: ' . Copia::criar($audit, 'diaria') . '.';
        }
        Setup::gravar(self::MARCA, (string) time());
        $audit->record('painel', 'rotina', 'ok', '/admin/');
        return $resumo;
    }

    /** Momento da última execução, ou null. */
    public static function ultima(): ?int
    {
        $texto = @file_get_contents(self::MARCA);
        return $texto === false ? null : (int) $texto;
    }
}
