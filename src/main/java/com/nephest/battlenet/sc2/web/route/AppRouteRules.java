// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.route;

import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.BaseMatch;
import com.nephest.battlenet.sc2.model.PlayerCharacterNaturalId;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Race;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.model.Version;
import com.nephest.battlenet.sc2.model.blizzard.BlizzardBaseTeam;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.dao.MatchDAO;
import com.nephest.battlenet.sc2.web.controller.ClanController;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * The canonical URL parameters of each {@link AppRoute}: a Java copy of the
 * frontend's URL parameter schemas and URL writers (frontend migration plan,
 * decision log 2026-12-21). Shared test cases keep both in sync
 * ({@code src/main/frontend/test/fixtures/canonical-urls.json}).
 * <p>
 * Every rule throws {@link IllegalArgumentException} for parameters the
 * frontend rejects: missing required ones, invalid or repeated values.
 * </p>
 */
final class AppRouteRules
{

    /** JS {@code Number.MAX_SAFE_INTEGER}: the frontend's integer limit. */
    private static final BigInteger MAX_SAFE_INTEGER =
        BigInteger.valueOf(9007199254740991L);
    private static final Pattern INTEGER = Pattern.compile("^\\d+$");
    private static final Pattern DIGITS = Pattern.compile("^\\d*$");
    /** HTML's valid floating-point number: what number inputs submit. */
    private static final Pattern NUMBER =
        Pattern.compile("^-?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][-+]?\\d+)?$");
    private static final Pattern TEAM_LEGACY_UID =
        Pattern.compile("^(201|202|203|204|206)-(0|1)-(1|2|3|5)-.+$");
    private static final Pattern TOON_HANDLE =
        Pattern.compile(PlayerCharacterNaturalId.TOON_HANDLE_REGEXP);
    /** Zeros an exponent may add to a decimal; more keeps it as given. */
    private static final int DECIMAL_ZEROS_MAX = 100;
    /** The frontend's team history limit. */
    static final int TEAM_LEGACY_UID_COUNT_MAX = 500;
    /** Characters JS {@code String.prototype.trim} removes. */
    private static final String JS_WHITESPACE = "\t\n\u000B\f\r \u00A0\u1680"
        + "\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A"
        + "\u2028\u2029\u202F\u205F\u3000\uFEFF";

    private static final List<String> TEAM_FORMATS =
        Arrays.stream(QueueType.values())
            .filter(queue->queue.getVersion() == Version.LOTV)
            .map(Enum::name)
            .toList();
    private static final List<String> TEAM_TYPES = names(TeamType.values());
    private static final List<String> REGIONS = names(Region.values());
    private static final List<String> LEAGUES =
        names(BaseLeague.LeagueType.values());
    private static final List<String> RACES = names(Race.values());
    private static final List<String> MATCH_TYPES =
        names(BaseMatch.MatchType.values());
    /** The online stats' periods, a subset of {@code Period}. */
    private static final List<String> ONLINE_PERIODS =
        List.of("DAY", "WEEK", "MONTH");

    private static final String DEFAULT_LADDER_SORT = "-rating";
    private static final List<String> LADDER_SORTS =
        List.of("rating", DEFAULT_LADDER_SORT);
    static final List<String> LADDER_FILTER_PARAMETERS =
        List.of("season", "queue", "teamType", "region", "league");

    private static final String DEFAULT_CLAN_SORT =
        "-" + ClanDAO.Cursor.ACTIVE_MEMBERS.getField();
    private static final List<String> CLAN_SORTS =
        Arrays.stream(ClanDAO.Cursor.values())
            .map(ClanDAO.Cursor::getField)
            .flatMap(field->Stream.of(field, "-" + field))
            .toList();
    private static final List<String> CLAN_FILTER_PREFIXES =
        List.of("activeMembers", "avgRating", "gamesPerActiveMemberPerDay");
    private static final Set<String> CLAN_INTEGER_FILTER_PREFIXES =
        Set.of("activeMembers", "avgRating");

    private static final List<String> CURSORS = List.of("before", "after");
    private static final List<String> TEAM_SEARCH_NUMBERS =
        List.of("ratingMin", "ratingMax", "winsMin", "winsMax");
    private static final List<String> VERSUS_GROUPS = List.of("1", "2");
    private static final List<String> GROUP_ID_PARAMETERS =
        List.of("characterId", "clanId", "proPlayerId", "accountId");

    private AppRouteRules(){}

    private static List<String> names(Enum<?>[] values)
    {
        return Arrays.stream(values).map(Enum::name).toList();
    }

    private static IllegalArgumentException invalid(String name)
    {
        return new IllegalArgumentException("Invalid parameter " + name);
    }

    /** The only value; null if missing. A repeated parameter is invalid. */
    private static String single(UrlQuery query, String name)
    {
        List<String> values = query.getAll(name);
        if(values.size() > 1) throw invalid(name);
        return values.isEmpty() ? null : values.get(0);
    }

    private static String required(UrlQuery query, String name)
    {
        String value = single(query, name);
        if(value == null) throw invalid(name);
        return value;
    }

    /** JS {@code String.prototype.trim}. */
    static String jsTrim(String value)
    {
        int start = 0;
        int end = value.length();
        while(start < end && JS_WHITESPACE.indexOf(value.charAt(start)) >= 0)
            start++;
        while(end > start && JS_WHITESPACE.indexOf(value.charAt(end - 1)) >= 0)
            end--;
        return value.substring(start, end);
    }

    /** The frontend's {@code integerParam}: digits, a safe JS integer. */
    private static String integer(String name, String value)
    {
        if(!INTEGER.matcher(value).matches()) throw invalid(name);
        BigInteger number = new BigInteger(value);
        if(number.compareTo(MAX_SAFE_INTEGER) > 0) throw invalid(name);
        return number.toString();
    }

    /** The frontend's {@code int32Param}: an id stored as a Java int. */
    private static String int32(String name, String value)
    {
        String number = integer(name, value);
        if(Long.parseLong(number) > Integer.MAX_VALUE) throw invalid(name);
        return number;
    }

    /** One of the names, exact case. */
    private static String exact(String name, String value, List<String> names)
    {
        if(!names.contains(value)) throw invalid(name);
        return value;
    }

    /** The frontend's {@code fullNameParam}: one of the names, any case. */
    private static String fullName
    (
        String name,
        String value,
        List<String> names
    )
    {
        String lowerCase = value.toLowerCase(Locale.ROOT);
        return names.stream()
            .filter(candidate->candidate.toLowerCase(Locale.ROOT)
                .equals(lowerCase))
            .findAny()
            .orElseThrow(()->invalid(name));
    }

    /** An exact enum name or "" (any). */
    private static String exactOrAny
    (
        String name,
        String value,
        List<String> names
    )
    {
        return value == null || value.isEmpty()
            ? null
            : exact(name, value, names);
    }

    /** A number input's value: JS {@code Number(value)}. */
    private static double number(String name, String value)
    {
        if(!NUMBER.matcher(value).matches()) throw invalid(name);
        return Double.parseDouble(value);
    }

    private static boolean isInteger(double number)
    {
        return !Double.isInfinite(number) && number == Math.rint(number);
    }

    /**
     * The exact decimal of a valid number input, without redundant zeros
     * (frontend {@code normalizeDecimal}).
     */
    private static String decimal(String value)
    {
        BigDecimal number = new BigDecimal(value).stripTrailingZeros();
        if(number.signum() == 0) return "0";
        // a huge exponent would expand to a huge string
        if
        (
            number.scale() < -DECIMAL_ZEROS_MAX
            || number.scale() - number.precision() > DECIMAL_ZEROS_MAX
        )
            return value;
        return number.toPlainString();
    }

    /**
     * Repeated enum values in enum order without duplicates, none if all are
     * selected (none given selects all).
     */
    private static void addSelection
    (
        UrlQuery.Builder builder,
        String name,
        List<String> values,
        List<String> names
    )
    {
        Set<String> selected = new LinkedHashSet<>();
        for(String value : values) selected.add(fullName(name, value, names));
        if(selected.isEmpty() || selected.containsAll(names)) return;
        builder.addAll
        (
            name,
            names.stream().filter(selected::contains).toList()
        );
    }

    /** The cursor's parameter; not both. */
    private static void addCursor
    (
        UrlQuery.Builder builder,
        UrlQuery query,
        boolean nonEmpty
    )
    {
        String before = single(query, "before");
        String after = single(query, "after");
        if(before != null && after != null) throw invalid("before");
        for(String name : CURSORS)
        {
            String token = single(query, name);
            if(token == null) continue;
            if(nonEmpty && token.isEmpty()) throw invalid(name);
            builder.add(name, token);
        }
    }

    private static UrlQuery.Builder ladderFilterBuilder(UrlQuery query)
    {
        UrlQuery.Builder builder = new UrlQuery.Builder()
            .add("season", int32("season", required(query, "season")))
            .add
            (
                "queue",
                fullName("queue", required(query, "queue"), TEAM_FORMATS)
            )
            .add
            (
                "teamType",
                fullName("teamType", required(query, "teamType"), TEAM_TYPES)
            );
        addSelection(builder, "region", query.getAll("region"), REGIONS);
        addSelection(builder, "league", query.getAll("league"), LEAGUES);
        return builder;
    }

    /**
     * Frontend {@code canonicalLadderSearch}: none for the bare route (no
     * ladder parameter, the form only), otherwise
     * {@code ladderUrlParams(parseLadderParams(…))}.
     */
    static UrlQuery ladder(UrlQuery query)
    {
        if(!query.hasAny(AppRoute.LADDER.getParameters()))
            return UrlQuery.EMPTY;
        UrlQuery.Builder builder = ladderFilterBuilder(query);
        addCursor(builder, query, true);
        String sort = single(query, "sort");
        if(sort != null && !exact("sort", sort, LADDER_SORTS)
            .equals(DEFAULT_LADDER_SORT))
            builder.add("sort", sort);
        return builder.build();
    }

    /**
     * Frontend {@code ladderFilterUrlParams(parseLadderFilter(…))}; none
     * without filter parameters (the bare stats tab).
     */
    static UrlQuery ladderFilter(UrlQuery query)
    {
        if(!query.hasAny(LADDER_FILTER_PARAMETERS)) return UrlQuery.EMPTY;
        return ladderFilterBuilder(query).build();
    }

    /**
     * Frontend {@code normalizeSearchName}: trimmed, an unclosed clan tag
     * closed; none without a name (the bare search).
     */
    static UrlQuery players(UrlQuery query)
    {
        String name = single(query, "name");
        if(name == null) return UrlQuery.EMPTY;

        String trimmed = jsTrim(name);
        if(trimmed.isEmpty()) throw invalid("name");
        if(trimmed.startsWith("[") && !trimmed.endsWith("]")) trimmed += "]";
        return new UrlQuery.Builder().add("name", trimmed).build();
    }

    /**
     * Frontend {@code clanSearchUrlParams(parseClanSearchParams(…))}: the
     * filled form fields in form order, the cursor, the sort unless it's the
     * default.
     */
    static UrlQuery clans(UrlQuery query)
    {
        if(!query.hasAny(AppRoute.CLANS.getParameters())) return UrlQuery.EMPTY;

        UrlQuery.Builder builder = new UrlQuery.Builder();
        for(String prefix : CLAN_FILTER_PREFIXES)
        {
            Map<String, Double> range = new HashMap<>();
            for(String suffix : List.of("Min", "Max"))
            {
                String name = prefix + suffix;
                String value = single(query, name);
                if(value == null || value.isEmpty()) continue;

                double number = number(name, value);
                if
                (
                    number < ClanController.MIN_ADDITIONAL_CURSOR_FILTER
                    || number > ClanController.MAX_ADDITIONAL_CURSOR_FILTER
                    || (CLAN_INTEGER_FILTER_PREFIXES.contains(prefix)
                        && !isInteger(number))
                )
                    throw invalid(name);
                range.put(suffix, number);
                builder.add(name, decimal(value));
            }
            if
            (
                range.containsKey("Min")
                && range.containsKey("Max")
                && range.get("Max") < range.get("Min")
            )
                throw invalid(prefix + "Max");
        }
        String region = exactOrAny("region", single(query, "region"), REGIONS);
        if(region != null) builder.add("region", region);
        String tagOrName = single(query, "tagOrName");
        if(tagOrName != null && !jsTrim(tagOrName).isEmpty())
            builder.add("tagOrName", jsTrim(tagOrName));
        addCursor(builder, query, false);
        String sort = single(query, "sort");
        if(sort != null && !exact("sort", sort, CLAN_SORTS)
            .equals(DEFAULT_CLAN_SORT))
            builder.add("sort", sort);
        return builder.build();
    }

    /**
     * Frontend {@code teamSearchUrlParams(parseTeamSearchParams(…))}; none
     * without a queue and league (the bare search).
     */
    static UrlQuery teams(UrlQuery query)
    {
        if(!query.has("queue") && !query.has("league")) return UrlQuery.EMPTY;

        UrlQuery.Builder builder = new UrlQuery.Builder()
            .add
            (
                "queue",
                exact("queue", required(query, "queue"), TEAM_FORMATS)
            )
            .add
            (
                "league",
                exact("league", required(query, "league"), LEAGUES)
            );
        String region = exactOrAny("region", single(query, "region"), REGIONS);
        String race = exactOrAny("race", single(query, "race"), RACES);
        if(region != null) builder.add("region", region);
        if(race != null) builder.add("race", race);
        for(String name : TEAM_SEARCH_NUMBERS)
        {
            String value = single(query, name);
            if(value != null) builder.add(name, integer(name, value));
        }
        return builder.build();
    }

    /** A VOD number input: empty, or an integer from 0 to max. */
    private static Long vodNumber(UrlQuery query, String name, long max)
    {
        String value = single(query, name);
        if(value == null || value.isEmpty()) return null;

        double number = number(name, value);
        if(!isInteger(number) || number < 0 || number > max)
            throw invalid(name);
        return (long) number;
    }

    /**
     * Frontend {@code vodSearchUrlParams(parseVodSearchParams(…))}: the
     * applied filters; none without VOD parameters (the bare search).
     */
    static UrlQuery vods(UrlQuery query)
    {
        if(!query.hasAny(AppRoute.VODS.getParameters())) return UrlQuery.EMPTY;

        UrlQuery.Builder builder = new UrlQuery.Builder();
        for(String name : List.of("race", "raceVersus"))
        {
            String race = exactOrAny(name, single(query, name), RACES);
            if(race != null) builder.add(name, race);
        }
        Map<String, Long> limits = Map.of
        (
            "rating", BlizzardBaseTeam.RATING_MAX,
            "duration", (long) MatchDAO.DURATION_MAX
        );
        for(String prefix : List.of("rating", "duration"))
        {
            Long min = vodNumber(query, prefix + "Min", limits.get(prefix));
            Long max = vodNumber(query, prefix + "Max", limits.get(prefix));
            if(min != null && max != null && max < min)
                throw invalid(prefix + "Max");
            if(min != null) builder.add(prefix + "Min", min.toString());
            if(max != null) builder.add(prefix + "Max", max.toString());
        }
        String mapId = single(query, "mapId");
        if(mapId != null && !mapId.isEmpty())
        {
            if(!DIGITS.matcher(mapId).matches()) throw invalid("mapId");
            // JS numbers above the safe range lose digits: left to the app
            builder.add("mapId", integer("mapId", mapId));
        }
        String includeSubOnly = single(query, "includeSubOnly");
        if(includeSubOnly != null)
            builder.add
            (
                "includeSubOnly",
                exact("includeSubOnly", includeSubOnly, List.of("true"))
            );
        return builder.build();
    }

    /**
     * Frontend {@code onlineSearchParams(parseOnlineParams(…))}; none
     * without online parameters (the bare form).
     */
    static UrlQuery online(UrlQuery query)
    {
        if(!query.has("to") && !query.has("period")) return UrlQuery.EMPTY;

        return new UrlQuery.Builder()
            .add("to", integer("to", required(query, "to")))
            .add
            (
                "period",
                exact("period", required(query, "period"), ONLINE_PERIODS)
            )
            .build();
    }

    private static List<String> all
    (
        UrlQuery query,
        String name,
        Function<String, String> mapper
    )
    {
        return query.getAll(name).stream().map(mapper).toList();
    }

    private static String teamLegacyUid(String name, String value)
    {
        if(!TEAM_LEGACY_UID.matcher(value).matches()) throw invalid(name);
        return value;
    }

    /**
     * Frontend {@code versusSearchParams(parseVersusParams(…))}: both
     * groups need a clan or team.
     */
    static UrlQuery versus(UrlQuery query)
    {
        UrlQuery.Builder builder = new UrlQuery.Builder();
        Map<String, List<String>> groups = new HashMap<>();
        for(String group : VERSUS_GROUPS)
        {
            List<String> clans =
                all(query, "clan" + group, v->int32("clan" + group, v));
            List<String> teams =
                all(query, "team" + group, v->teamLegacyUid("team" + group, v));
            if(clans.isEmpty() && teams.isEmpty())
                throw invalid("clan" + group);
            groups.put("clan" + group, clans);
            groups.put("team" + group, teams);
        }
        for(String group : VERSUS_GROUPS)
        {
            builder.addAll("clan" + group, groups.get("clan" + group));
            builder.addAll("team" + group, groups.get("team" + group));
        }
        builder.addAll
        (
            "matchType",
            all(query, "matchType", v->exact("matchType", v, MATCH_TYPES))
        );
        return builder.build();
    }

    /**
     * Frontend {@code groupSearchParams(parseGroupParams(…))}: at least one
     * id.
     */
    static UrlQuery group(UrlQuery query)
    {
        UrlQuery.Builder builder = new UrlQuery.Builder();
        for(String name : GROUP_ID_PARAMETERS)
            builder.addAll
            (
                name,
                all(query, name, v->name.equals("clanId")
                    ? int32(name, v)
                    : integer(name, v))
            );
        builder.addAll
        (
            "toonHandle",
            all(query, "toonHandle", v->{
                if(!TOON_HANDLE.matcher(v).matches())
                    throw invalid("toonHandle");
                return v;
            })
        );
        if(builder.isEmpty()) throw invalid("characterId");
        return builder.build();
    }

    /**
     * Frontend {@code teamMmrUrlParams(parseTeamMmrParams(…))}: 1 to
     * {@link #TEAM_LEGACY_UID_COUNT_MAX} uids.
     */
    static UrlQuery teamHistory(UrlQuery query)
    {
        List<String> uids = all
        (
            query,
            "teamLegacyUid",
            v->teamLegacyUid("teamLegacyUid", v)
        );
        if(uids.isEmpty() || uids.size() > TEAM_LEGACY_UID_COUNT_MAX)
            throw invalid("teamLegacyUid");
        return new UrlQuery.Builder().addAll("teamLegacyUid", uids).build();
    }

}
