<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/**
 * Datas e horas. O banco grava tudo em UTC, pelo relógio dele, e as telas mostram a hora de Brasília.
 * A conversão usa a base mundial de fusos, e não um "menos três" fixo: se o horário de verão voltar,
 * basta o PHP da hospedagem estar atualizado, e as horas antigas continuam certas.
 */
final class Hora
{
    public const BRASILIA = 'America/Sao_Paulo';
    /** Agrupa por hora cheia, em UTC. É a forma mais barata para o banco. Use com porDia(). */
    public const POR_HORA = 'TO_SECONDS(momento) DIV 3600';

    /** A base mundial traz os nomes em inglês e sem acento. Os demais aparecem como estão lá. */
    private const NOMES = [
        'America/Sao_Paulo' => 'Brasília', 'America/Araguaina' => 'Araguaína', 'America/Belem' => 'Belém',
        'America/Cuiaba' => 'Cuiabá', 'America/Eirunepe' => 'Eirunepé', 'America/Maceio' => 'Maceió',
        'America/Noronha' => 'Fernando de Noronha', 'America/Santarem' => 'Santarém', 'America/Asuncion' => 'Assunção',
        'America/Montevideo' => 'Montevidéu', 'America/New_York' => 'Nova York', 'Atlantic/Azores' => 'Açores',
        'Europe/Lisbon' => 'Lisboa', 'Europe/London' => 'Londres', 'Europe/Madrid' => 'Madri', 'Europe/Rome' => 'Roma',
        'Europe/Berlin' => 'Berlim', 'Asia/Tokyo' => 'Tóquio',
    ];

    /** Um momento gravado no banco, no fuso pedido. */
    public static function em(string $utc, string $fuso = self::BRASILIA): DateTimeImmutable
    {
        return (new DateTimeImmutable($utc, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone($fuso));
    }

    /** O mesmo momento, escrito na hora de Brasília. */
    public static function mostrar(string $utc, string $formato = 'd/m/Y H:i:s'): string
    {
        return self::em($utc)->format($formato);
    }

    /** O caminho inverso: um momento qualquer, como o banco grava. */
    public static function utc(DateTimeImmutable $momento): string
    {
        return $momento->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }

    /** Dia sem hora, como o dos guias, no formato com fuso que os buscadores recomendam. */
    public static function iso(string $dia): string
    {
        return (new DateTimeImmutable($dia, new DateTimeZone(self::BRASILIA)))->format(DATE_ATOM);
    }

    /**
     * Soma por dia de Brasília o que o banco agrupou com POR_HORA. Juntar horas em dias aqui, e não no
     * banco, mantém o resultado certo mesmo nos dias em que o horário de verão começa ou termina.
     * Devolve ['AAAA-MM-DD' => total], do dia mais novo para o mais antigo.
     */
    public static function porDia(array $horas): array
    {
        $fuso = new DateTimeZone(self::BRASILIA);
        $dias = [];
        foreach ($horas as $hora => $total) {
            // O banco conta desde o ano zero; o PHP, desde 1970.
            $dia = (new DateTimeImmutable('@' . ($hora * 3600 - 62167219200)))->setTimezone($fuso)->format('Y-m-d');
            $dias[$dia] = ($dias[$dia] ?? 0) + (int) $total;
        }
        krsort($dias);
        return $dias;
    }

    /** Aceita só nomes da base mundial, como America/Manaus. Qualquer outra coisa vira texto vazio. */
    public static function fusoValido(mixed $fuso): string
    {
        return is_string($fuso) && in_array($fuso, DateTimeZone::listIdentifiers(DateTimeZone::ALL_WITH_BC), true) ? $fuso : '';
    }

    /** ['America/Manaus' => 3] vira ['Manaus, UTC−4' => 3]. */
    public static function nomear(array $fusos): array
    {
        $nomes = [];
        foreach ($fusos as $fuso => $total) {
            $nome = self::nomeDoFuso((string) $fuso);
            $nomes[$nome] = ($nomes[$nome] ?? 0) + (int) $total;
        }
        return $nomes;
    }

    /** Nome legível com a diferença para UTC naquele momento: "Manaus, UTC−4". */
    public static function nomeDoFuso(string $fuso, string $utc = 'now'): string
    {
        if ($fuso === '') {
            return 'Fuso não informado';
        }
        $minutos = intdiv(self::em($utc, $fuso)->getOffset(), 60);
        $nome = self::NOMES[$fuso] ?? str_replace('_', ' ', substr((string) strrchr('/' . $fuso, '/'), 1));
        $resto = abs($minutos) % 60;
        return $nome . ($nome === 'UTC' ? '' : ', UTC' . ($minutos ? ($minutos < 0 ? '−' : '+') . intdiv(abs($minutos), 60) . ($resto ? sprintf(':%02d', $resto) : '') : ''));
    }

    /** Hora no relógio de quem acessou, só quando ela é diferente da de Brasília naquele momento. */
    public static function doVisitante(string $utc, string $fuso): string
    {
        if ($fuso === '') {
            return '';
        }
        $la = self::em($utc, $fuso);
        $aqui = self::em($utc);
        if ($la->getOffset() === $aqui->getOffset()) {
            return '';
        }
        return $la->format($la->format('Ymd') === $aqui->format('Ymd') ? 'H:i:s' : 'd/m/Y H:i:s');
    }
}
