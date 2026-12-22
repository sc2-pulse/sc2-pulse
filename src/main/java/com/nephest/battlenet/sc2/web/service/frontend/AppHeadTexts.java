// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.databind.JsonNode;
import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.BasePlayerCharacter;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Race;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.web.route.AppView;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

/**
 * Titles and descriptions of the app's views with data (frontend migration
 * plan §11.2): Java copies of the frontend's builders. They read API bodies
 * in their JSON form, like the frontend, so shared cases
 * ({@code src/main/frontend/test/fixtures/head-texts.json}) keep both in
 * sync. Titles are without the site name.
 */
public final class AppHeadTexts
{

    public static final String SITE_NAME = "SC2 Pulse";
    public static final String TITLE_SEPARATOR = " - ";

    private static final Pattern BARCODE = Pattern.compile("^[lI]+$");
    private static final String FAKE_BATTLE_TAG_PREFIX =
        BasePlayerCharacter.DEFAULT_FAKE_NAME + "#";
    /** Frontend {@code RACE} order: terran wins ties. */
    private static final List<Race> RACES =
        List.of(Race.TERRAN, Race.PROTOSS, Race.ZERG, Race.RANDOM);
    /** Frontend {@code TEAM_FORMAT} names. */
    private static final Map<QueueType, String> TEAM_FORMAT_NAMES = Map.of
    (
        QueueType.LOTV_1V1, "1V1",
        QueueType.LOTV_2V2, "2V2",
        QueueType.LOTV_3V3, "3V3",
        QueueType.LOTV_4V4, "4V4",
        QueueType.LOTV_ARCHON, "Archon"
    );
    /** Frontend {@code TEAM_TYPE} secondary names. */
    private static final Map<TeamType, String> TEAM_TYPE_NAMES = Map.of
    (
        TeamType.ARRANGED, "Team",
        TeamType.RANDOM, "Solo"
    );
    private static final int TEAM_HISTORY_TITLE_TEAMS_MAX = 3;
    /** Fixed, so the server and every browser agree (§11.2). */
    private static final DateTimeFormatter SEASON_MONTH =
        DateTimeFormatter.ofPattern("MM/yyyy", Locale.US)
            .withZone(ZoneOffset.UTC);
    /** JS {@code Date.prototype.toISOString}. */
    private static final DateTimeFormatter JS_ISO_INSTANT =
        DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
            .withZone(ZoneOffset.UTC);

    private AppHeadTexts(){}

    /**
     * @return the {@code <title>} text: the title and the site name
     */
    public static String documentTitle(String title)
    {
        return title + TITLE_SEPARATOR + SITE_NAME;
    }

    /* Names */

    private static String text(JsonNode node, String field)
    {
        JsonNode value = node == null ? null : node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    private static boolean has(JsonNode node, String field)
    {
        JsonNode value = node == null ? null : node.get(field);
        return value != null && !value.isNull();
    }

    private static List<JsonNode> list(JsonNode node, String field)
    {
        JsonNode array = node == null ? null : node.get(field);
        if(array == null || !array.isArray()) return List.of();
        return StreamSupport.stream(array.spliterator(), false).toList();
    }

    /** JS {@code substring(0, indexOf("#"))}: empty without a "#". */
    private static String removeDiscriminator(String name)
    {
        int hashIndex = name.indexOf('#');
        return hashIndex < 0 ? "" : name.substring(0, hashIndex);
    }

    static boolean isFakeBattleTag(String battleTag)
    {
        return battleTag != null
            && battleTag.startsWith(FAKE_BATTLE_TAG_PREFIX);
    }

    /** Frontend {@code needToUnmaskName}. */
    static boolean needToUnmaskName
    (
        String name,
        String proNickname,
        String battleTag
    )
    {
        return proNickname != null
            || (battleTag != null
                && BARCODE.matcher(name).matches()
                && !isFakeBattleTag(battleTag));
    }

    /** Frontend {@code UnmaskedName} without the masked team. */
    record UnmaskedName
    (
        String maskedName,
        String unmaskedName,
        String unmaskedTeam
    )
    {}

    /** Frontend {@code unmaskName}. */
    static UnmaskedName unmaskName(JsonNode member)
    {
        String maskedName =
            removeDiscriminator(text(member.get("character"), "name"));
        String maskedTeam =
            has(member, "clan") ? text(member.get("clan"), "tag") : null;
        String proNickname = text(member, "proNickname");
        if(proNickname != null)
        {
            String proTeam = text(member, "proTeam");
            return new UnmaskedName
            (
                maskedName,
                proNickname,
                proTeam != null && !proTeam.isEmpty() ? proTeam : maskedTeam
            );
        }

        String battleTag = text(member.get("account"), "battleTag");
        return new UnmaskedName
        (
            maskedName,
            battleTag != null && needToUnmaskName(maskedName, null, battleTag)
                ? removeDiscriminator(battleTag)
                : maskedName,
            maskedTeam
        );
    }

    /** Frontend {@code convertFakeName}: the character id for fake names. */
    private static String convertFakeName(JsonNode member, String name)
    {
        if(!name.equals(BasePlayerCharacter.DEFAULT_FAKE_NAME)) return name;
        String id = text(member.get("character"), "id");
        return id != null ? id : name;
    }

    private static String tag(String value)
    {
        return value == null ? "" : "[" + value + "]";
    }

    /** Frontend {@code characterTitle(member).name}. */
    static String characterName(JsonNode member)
    {
        String fullName = text(member.get("character"), "name");
        String nameWithoutHash = removeDiscriminator(fullName);
        String proNickname = text(member, "proNickname");
        String battleTag = text(member.get("account"), "battleTag");
        return needToUnmaskName(nameWithoutHash, proNickname, battleTag)
            ? convertFakeName(member, unmaskName(member).unmaskedName())
            : convertFakeName(member, nameWithoutHash);
    }

    /**
     * The in-game name with its discriminator, "Name#123"; empty for fake
     * names, which views don't show.
     */
    static Optional<String> inGameName(JsonNode member)
    {
        String fullName = text(member.get("character"), "name");
        return removeDiscriminator(fullName)
            .equals(BasePlayerCharacter.DEFAULT_FAKE_NAME)
                ? Optional.empty()
                : Optional.of(fullName);
    }

    /** The pro team and the clan tag of the character view's title. */
    static List<String> teamTags(JsonNode member)
    {
        return Stream.of
        (
            Optional.ofNullable(unmaskName(member).unmaskedTeam()),
            Optional.ofNullable(text(member.get("clan"), "tag"))
        )
            .flatMap(Optional::stream)
            .filter(tag->!tag.isEmpty())
            .distinct()
            .toList();
    }

    /**
     * Frontend {@code characterPageTitle(characterTitle(member))}:
     * {@code [CLAN]Name(Name#123)}.
     */
    static String characterPageTitle(JsonNode member)
    {
        String fullName = text(member.get("character"), "name");
        int hashIndex = fullName.indexOf('#');
        String nameWithoutHash = removeDiscriminator(fullName);
        JsonNode clanNode = member.get("clan");
        String clan = has(clanNode, "id")
            && text(clanNode, "tag") != null
            && !text(clanNode, "tag").isEmpty()
                ? text(clanNode, "tag")
                : null;
        String proNickname = text(member, "proNickname");
        String battleTag = text(member.get("account"), "battleTag");
        if(!needToUnmaskName(nameWithoutHash, proNickname, battleTag))
            return tag(clan)
                + convertFakeName(member, nameWithoutHash)
                // JS substring(-1) is the whole string
                + "(" + fullName.substring(Math.max(hashIndex, 0)) + ")";

        UnmaskedName unmasked = unmaskName(member);
        String team = unmasked.unmaskedTeam() != null
            && !unmasked.unmaskedTeam().isEmpty()
                ? unmasked.unmaskedTeam()
                : null;
        return tag(team)
            + convertFakeName(member, unmasked.unmaskedName())
            + "(" + tag(clan) + fullName + ")";
    }

    /**
     * @param member a {@code LadderTeamMember}
     * @param tab the character view's tab
     * @return {@code [CLAN]Name(Name#123) <tab title>}
     */
    public static String characterTitle(JsonNode member, AppView tab)
    {
        return characterPageTitle(member) + " " + tab.getTitle();
    }

    /** Frontend {@code characterDescription}. */
    public static String characterDescription(JsonNode member)
    {
        String battleTag = text(member.get("account"), "battleTag");
        return characterName(member) + "/"
            + (isFakeBattleTag(battleTag) ? "" : battleTag)
            + " career best MMR for all brackets/races, all seasons teams,"
            + " mmr history, profile links. Social media links, match history,"
            + " personal info for pro players";
    }

    /* Group */

    static String clanName(JsonNode clan)
    {
        String name = text(clan, "name");
        return "[" + text(clan, "tag") + "]"
            + (name != null && !name.isEmpty() ? " " + name : "");
    }

    private static String proPlayerName(JsonNode player)
    {
        JsonNode proTeam = player.get("proTeam");
        String nickname = text(player.get("proPlayer"), "nickname");
        return (proTeam != null && !proTeam.isNull()
                ? "[" + Optional.ofNullable(text(proTeam, "shortName"))
                    .orElse("null") + "]"
                : "")
            + (nickname != null ? nickname : "");
    }

    private static String accountName(JsonNode account)
    {
        String battleTag = text(account, "battleTag");
        if(!isFakeBattleTag(battleTag)) return battleTag;
        String id = text(account, "id");
        return id != null ? id : "";
    }

    /** Frontend {@code groupHeaderText}: empty for an empty group. */
    static String groupHeaderText(JsonNode group)
    {
        List<JsonNode> clans = list(group, "clans");
        List<JsonNode> proPlayers = list(group, "proPlayers");
        List<JsonNode> accounts = list(group, "accounts");
        List<JsonNode> characters = list(group, "characters");
        String text = "";
        if(!clans.isEmpty()) text = clanName(clans.get(0));
        else if(!proPlayers.isEmpty()) text = proPlayerName(proPlayers.get(0));
        else if(!accounts.isEmpty()) text = accountName(accounts.get(0));
        else if(!characters.isEmpty()) text =
            unmaskName(characters.get(0).get("members")).unmaskedName();
        int others = clans.size() + proPlayers.size() + accounts.size()
            + characters.size() - 1;
        return others > 0 ? text + "(+" + others + ")" : text;
    }

    /**
     * @param group a {@code Group} with entities
     * @param tab the group view's tab
     * @return {@code <group> - <tab title>}
     */
    public static String groupTitle(JsonNode group, AppView tab)
    {
        return groupHeaderText(group) + TITLE_SEPARATOR + tab.getTitle();
    }

    public static String groupDescription(JsonNode group)
    {
        return "Characters, teams, matches, clan history and links of "
            + groupHeaderText(group) + ".";
    }

    /* Teams */

    private static long number(JsonNode node, String field)
    {
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? 0 : value.asLong();
    }

    /** Frontend {@code favoriteRace}: most games, terran on ties. */
    private static Race favoriteRace(JsonNode member)
    {
        Race result = Race.TERRAN;
        long highestCount = number(member, "terranGamesPlayed");
        for(Race race : RACES)
        {
            long games = number(member, raceName(race) + "GamesPlayed");
            if(games > highestCount)
            {
                result = race;
                highestCount = games;
            }
        }
        return result;
    }

    private static String raceName(Race race)
    {
        return race.name().toLowerCase(Locale.ROOT);
    }

    /** Frontend {@code teamName(team, false)}. */
    static String teamName(JsonNode team)
    {
        List<String> parts = new ArrayList<>();
        QueueType queue = QueueType.from((int) number(team, "queueType"));
        parts.add(TEAM_FORMAT_NAMES.get(queue));
        for(JsonNode member : list(team, "members"))
        {
            UnmaskedName name = unmaskName(member);
            String masked = !name.maskedName().toLowerCase(Locale.ROOT)
                .equals(name.unmaskedName().toLowerCase(Locale.ROOT))
                    ? name.maskedName() + ", "
                    : "";
            parts.add
            (
                name.unmaskedName()
                    + "(" + masked + raceName(favoriteRace(member)).charAt(0)
                    + ")"
            );
        }
        return String.join(", ", parts);
    }

    /**
     * Frontend {@code versusTitle}: the first group's clans and teams, "VS",
     * the second group's, each in the URL's order.
     */
    public static String versusTitle
    (
        List<JsonNode> clans1,
        List<JsonNode> teams1,
        List<JsonNode> clans2,
        List<JsonNode> teams2
    )
    {
        List<String> parts = new ArrayList<>();
        clans1.forEach(clan->parts.add(tag(text(clan, "tag"))));
        teams1.forEach(team->parts.add(teamName(team)));
        parts.add("VS");
        clans2.forEach(clan->parts.add(tag(text(clan, "tag"))));
        teams2.forEach(team->parts.add(teamName(team)));
        return String.join(" ", parts);
    }

    public static String versusDescription(String versusTitle)
    {
        return "Head-to-head matches of " + versusTitle + ".";
    }

    /**
     * Frontend {@code sortTeamsByRating}: rating descending, stable.
     */
    public static List<JsonNode> sortTeamsByRating(Collection<JsonNode> teams)
    {
        return teams.stream()
            .sorted(Comparator.comparingLong((JsonNode t)->number(t, "rating"))
                .reversed())
            .toList();
    }

    /**
     * Frontend {@code teamMmrTitle}: "1V1, Name(n, r) | ... | +2 team MMR
     * history".
     *
     * @param teams teams sorted by {@link #sortTeamsByRating(Collection)}
     */
    public static String teamHistoryTitle(List<JsonNode> teams)
    {
        if(teams.isEmpty()) return "Team MMR history";
        List<String> names = teams.stream()
            .limit(TEAM_HISTORY_TITLE_TEAMS_MAX)
            .map(AppHeadTexts::teamName)
            .toList();
        String rest = names.size() == teams.size()
            ? ""
            : " | +" + (teams.size() - names.size());
        return String.join(" | ", names) + rest + " team MMR history";
    }

    /** Frontend {@code teamMmrDescription}. */
    public static String teamHistoryDescription(int teamCount)
    {
        return teamCount == 0
            ? AppView.TEAM_HISTORY.getDescription()
            : "Complete team MMR history, " + teamCount + " teams.";
    }

    /* Ladder */

    /**
     * Frontend {@code titleSeasonName}: "2025 season 4 (62) (12/2025)", the
     * month of the latest end among the id's regional seasons, today's month
     * if it hasn't ended yet.
     *
     * @param seasons {@code Season} bodies, all regions
     * @return empty if no season has the id
     */
    public static Optional<String> seasonName
    (
        List<JsonNode> seasons,
        int pulseSeasonId,
        Instant now
    )
    {
        return seasons.stream()
            .filter(s->has(s, "pulseSeasonId")
                && s.get("pulseSeasonId").asInt() == pulseSeasonId)
            .max(Comparator.comparing(AppHeadTexts::seasonEnd))
            .map(season->{
                Instant end = seasonEnd(season);
                return season.get("year").asInt() + " season "
                    + season.get("number").asInt()
                    + " (" + pulseSeasonId + ") ("
                    + SEASON_MONTH.format(end.isAfter(now) ? now : end) + ")";
            });
    }

    private static Instant seasonEnd(JsonNode season)
    {
        return OffsetDateTime.parse(text(season, "end")).toInstant();
    }

    /** Frontend {@code getTeamFormatAndTeamTypeString}: "1V1", "2V2 Team". */
    private static String teamFormatAndType(QueueType queue, TeamType teamType)
    {
        return TEAM_FORMAT_NAMES.get(queue)
            + (queue == QueueType.LOTV_1V1
                ? ""
                : " " + TEAM_TYPE_NAMES.get(teamType));
    }

    /**
     * A ladder or stats tab's title: "1V1 MMR Ladder, 2025 season 4 (62)
     * (12/2025)".
     *
     * @param seasonName {@link #seasonName(List, int, Instant)}
     */
    public static String ladderTitle
    (
        AppView tab,
        QueueType queue,
        TeamType teamType,
        Optional<String> seasonName
    )
    {
        return teamFormatAndType(queue, teamType) + " " + tab.getTitle()
            + seasonName.map(name->", " + name).orElse("");
    }

    /**
     * The fixed legacy {@code generateLadderDescription}: "MMR Ladder.
     * Regions: US, EU. Leagues: bronze, gold. Team 1V1, 2025 season 4 (62)
     * (12/2025)."
     *
     * @param regions the selected regions; empty for all
     * @param leagues the selected leagues; empty for all
     */
    public static String ladderDescription
    (
        AppView tab,
        QueueType queue,
        TeamType teamType,
        Collection<Region> regions,
        Collection<BaseLeague.LeagueType> leagues,
        Optional<String> seasonName
    )
    {
        return tab.getTitle()
            + ". Regions: " + Arrays.stream(Region.values())
                .filter(r->regions.isEmpty() || regions.contains(r))
                .map(Enum::name)
                .collect(Collectors.joining(", "))
            + ". Leagues: " + Arrays.stream(BaseLeague.LeagueType.values())
                .filter(l->leagues.isEmpty() || leagues.contains(l))
                .map(l->l.name().toLowerCase(Locale.ROOT))
                .collect(Collectors.joining(", "))
            + ". " + TEAM_TYPE_NAMES.get(teamType) + " "
            + TEAM_FORMAT_NAMES.get(queue)
            + seasonName.map(name->", " + name).orElse("")
            + ".";
    }

    /* Online */

    /** The online stats' periods, a subset of {@code Period}. */
    public enum OnlinePeriod
    {
        DAY, WEEK, MONTH
    }

    /**
     * Legacy {@code generateOnlineTitle} in UTC: "Online
     * 2025-01-01T00:00:00.000Z - 2025-01-02T00:00:00.000Z".
     */
    public static String onlineTitle(long toEpochMillis, OnlinePeriod period)
    {
        OffsetDateTime to = Instant.ofEpochMilli(toEpochMillis)
            .atOffset(ZoneOffset.UTC);
        OffsetDateTime from = switch(period)
        {
            case DAY -> to.minusDays(1);
            case WEEK -> to.minusDays(7);
            case MONTH -> to.minusMonths(1);
        };
        return AppView.ONLINE.getTitle() + " "
            + JS_ISO_INSTANT.format(from) + " - " + JS_ISO_INSTANT.format(to);
    }

}
