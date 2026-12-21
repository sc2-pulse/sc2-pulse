// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.PlayerCharacterNaturalId;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.dao.SeasonDAO;
import com.nephest.battlenet.sc2.model.local.inner.Group;
import com.nephest.battlenet.sc2.model.local.inner.TeamLegacyUid;
import com.nephest.battlenet.sc2.model.local.ladder.LadderDistinctCharacter;
import com.nephest.battlenet.sc2.model.local.ladder.LadderTeam;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderCharacterDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderSearchDAO;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import com.nephest.battlenet.sc2.web.controller.TeamController;
import com.nephest.battlenet.sc2.web.controller.VersusController;
import com.nephest.battlenet.sc2.web.controller.group.CharacterGroupArgumentResolver;
import com.nephest.battlenet.sc2.web.route.AppRoute;
import com.nephest.battlenet.sc2.web.route.AppRouteUrls;
import com.nephest.battlenet.sc2.web.route.AppView;
import com.nephest.battlenet.sc2.web.route.UrlQuery;
import com.nephest.battlenet.sc2.web.service.GroupEntityService;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Builds the {@link AppPage} of each app view (frontend migration plan
 * §11.4): the head tags, the status, and the route data, i.e. the API bodies
 * the head tags were built from, when the view's first load requests them
 * anyway (character, group entities, team history's last teams).
 */
@Service
public class AppPageService
{

    /** {@code AppPage.routeDataJson} keys; the frontend seeds by them. */
    public static final String ROUTE_DATA_LOADED_AT = "loadedAt";
    public static final String ROUTE_DATA_CHARACTER = "character";
    public static final String ROUTE_DATA_GROUP_ENTITIES = "groupEntities";
    public static final String ROUTE_DATA_LAST_TEAMS = "lastTeams";

    private static final List<String> CURSORS = List.of("before", "after");

    private final LadderCharacterDAO ladderCharacterDAO;
    private final GroupEntityService groupEntityService;
    private final LadderSearchDAO ladderSearchDAO;
    private final ClanDAO clanDAO;
    private final SeasonDAO seasonDAO;
    private final AppRouteUrls appRouteUrls;
    private final ObjectMapper objectMapper;

    public AppPageService
    (
        LadderCharacterDAO ladderCharacterDAO,
        GroupEntityService groupEntityService,
        LadderSearchDAO ladderSearchDAO,
        ClanDAO clanDAO,
        SeasonDAO seasonDAO,
        AppRouteUrls appRouteUrls,
        ObjectMapper objectMapper
    )
    {
        this.ladderCharacterDAO = ladderCharacterDAO;
        this.groupEntityService = groupEntityService;
        this.ladderSearchDAO = ladderSearchDAO;
        this.clanDAO = clanDAO;
        this.seasonDAO = seasonDAO;
        this.appRouteUrls = appRouteUrls;
        this.objectMapper = objectMapper;
    }

    /* Common */

    private static AppPage page
    (
        HttpStatus status,
        String title,
        String description,
        String ogType,
        String canonicalUrl,
        boolean noindex,
        String routeDataJson
    )
    {
        return new AppPage
        (
            status, title, description, ogType, canonicalUrl, noindex,
            routeDataJson
        );
    }

    /**
     * The page of a valid URL: its view's texts unless given.
     *
     * @param canonical the canonical query; cursor pages get {@code noindex}
     * and no canonical URL (O9)
     */
    private AppPage valid
    (
        String title,
        String description,
        String ogType,
        String canonicalPath,
        UrlQuery canonical,
        String routeDataJson
    )
    {
        boolean cursor = canonical.hasAny(CURSORS);
        return page
        (
            HttpStatus.OK,
            title,
            description,
            ogType,
            cursor
                ? null
                : appRouteUrls.absolute(canonical.withPath(canonicalPath)),
            cursor,
            routeDataJson
        );
    }

    private AppPage valid
    (
        AppView view,
        String canonicalPath,
        UrlQuery canonical
    )
    {
        return valid
        (
            view.getTitle(),
            view.getDescription(),
            AppPage.OG_TYPE_WEBSITE,
            canonicalPath,
            canonical,
            null
        );
    }

    /** Invalid parameters (D2): the app shows its error dialog. */
    public static AppPage invalid(AppView view)
    {
        return page
        (
            HttpStatus.BAD_REQUEST,
            view.getTitle(),
            view.getDescription(),
            AppPage.OG_TYPE_WEBSITE,
            null,
            false,
            null
        );
    }

    /**
     * Unknown paths and missing entities: the app shows its not-found view.
     */
    public AppPage notFound()
    {
        return page
        (
            HttpStatus.NOT_FOUND,
            AppView.NOT_FOUND.getTitle(),
            AppView.NOT_FOUND.getDescription(),
            AppPage.OG_TYPE_WEBSITE,
            null,
            false,
            null
        );
    }

    private String routeDataJson(Function<ObjectNode, ObjectNode> entries)
    {
        ObjectNode data = objectMapper.createObjectNode();
        data.put(ROUTE_DATA_LOADED_AT, SC2Pulse.instant().toEpochMilli());
        try
        {
            return FrontendJson
                .toEmbeddableJson(objectMapper, entries.apply(data));
        }
        catch(JsonProcessingException e)
        {
            throw new IllegalStateException(e);
        }
    }

    private ObjectNode routeDataEntry(String search, JsonNode body)
    {
        ObjectNode entry = objectMapper.createObjectNode();
        entry.put("search", search);
        entry.set("body", body);
        return entry;
    }

    /* Views */

    /**
     * Views without URL parameters: home, personal, settings, streams.
     */
    public AppPage view(AppView view, String canonicalPath)
    {
        return valid(view, canonicalPath, UrlQuery.EMPTY);
    }

    /**
     * Views with URL parameters and static texts: the search tools.
     */
    public AppPage view
    (
        AppView view,
        AppRoute route,
        String canonicalPath,
        UrlQuery query
    )
    {
        return route.canonical(query)
            .map(canonical->valid(view, canonicalPath, canonical))
            .orElseGet(()->invalid(view));
    }

    /**
     * The ladder and the stats tabs ({@link AppRoute#LADDER},
     * {@link AppRoute#LADDER_FILTER}).
     */
    public AppPage ladder
    (
        AppView tab,
        AppRoute route,
        String canonicalPath,
        UrlQuery query
    )
    {
        Optional<UrlQuery> canonical = route.canonical(query);
        if(canonical.isEmpty()) return invalid(tab);
        // the bare stats tabs (no filter) show the form
        if(canonical.get().isEmpty())
            return valid(tab, canonicalPath, canonical.get());

        UrlQuery params = canonical.get();
        int season = Integer.parseInt(params.getAll("season").get(0));
        QueueType queue = QueueType.valueOf(params.getAll("queue").get(0));
        TeamType teamType = TeamType.valueOf(params.getAll("teamType").get(0));
        List<Region> regions = params.getAll("region").stream()
            .map(Region::valueOf)
            .toList();
        List<BaseLeague.LeagueType> leagues = params.getAll("league").stream()
            .map(BaseLeague.LeagueType::valueOf)
            .toList();
        Optional<String> seasonName = AppHeadTexts.seasonName
        (
            toList(seasonDAO.findListByPulseSeasonId(season)),
            season,
            SC2Pulse.instant()
        );
        return valid
        (
            AppHeadTexts.ladderTitle(tab, queue, teamType, seasonName),
            AppHeadTexts.ladderDescription
            (
                tab, queue, teamType, regions, leagues, seasonName
            ),
            AppPage.OG_TYPE_WEBSITE,
            canonicalPath,
            params,
            null
        );
    }

    public AppPage online(String canonicalPath, UrlQuery query)
    {
        Optional<UrlQuery> canonical = AppRoute.ONLINE.canonical(query);
        if(canonical.isEmpty()) return invalid(AppView.ONLINE);
        if(canonical.get().isEmpty())
            return valid(AppView.ONLINE, canonicalPath, canonical.get());

        UrlQuery params = canonical.get();
        return valid
        (
            AppHeadTexts.onlineTitle
            (
                Long.parseLong(params.getAll("to").get(0)),
                AppHeadTexts.OnlinePeriod
                    .valueOf(params.getAll("period").get(0))
            ),
            AppView.ONLINE.getDescription(),
            AppPage.OG_TYPE_WEBSITE,
            canonicalPath,
            params,
            null
        );
    }

    /**
     * @param characterId the path's id (digits)
     * @param tabSegment the tab's path segment, "/teams"; "" for the default
     * tab, the canonical URL of its alias
     */
    public AppPage character
    (
        String characterId,
        AppView tab,
        String tabSegment
    )
    {
        long id;
        try
        {
            id = Long.parseLong(characterId);
        }
        catch(NumberFormatException e)
        {
            return notFound();
        }
        List<LadderDistinctCharacter> characters =
            ladderCharacterDAO.findDistinctCharactersByCharacterIds(Set.of(id));
        if(characters.isEmpty()) return notFound();

        JsonNode body = objectMapper.valueToTree(characters);
        JsonNode member = body.get(0).get("members");
        return valid
        (
            AppHeadTexts.characterTitle(member, tab),
            AppHeadTexts.characterDescription(member),
            AppPage.OG_TYPE_PROFILE,
            AppRouteUrls.CHARACTER_PATH + id + tabSegment,
            UrlQuery.EMPTY,
            routeDataJson(data->data.set
            (
                ROUTE_DATA_CHARACTER,
                routeDataEntry
                (
                    new UrlQuery.Builder()
                        .add("characterId", String.valueOf(id))
                        .build()
                        .encode(),
                    body
                )
            ))
        );
    }

    public AppPage group(AppView tab, String canonicalPath, UrlQuery query)
    {
        Optional<UrlQuery> canonical = AppRoute.GROUP.canonical(query);
        if(canonical.isEmpty()) return invalid(tab);

        UrlQuery params = canonical.get();
        Set<Long> characterIds = longs(params.getAll("characterId"));
        Set<Integer> clanIds = params.getAll("clanId").stream()
            .map(Integer::valueOf)
            .collect(Collectors.toCollection(LinkedHashSet::new));
        Set<Long> proPlayerIds = longs(params.getAll("proPlayerId"));
        Set<Long> accountIds = longs(params.getAll("accountId"));
        Set<PlayerCharacterNaturalId> toonHandles;
        try
        {
            toonHandles = params.getAll("toonHandle").stream()
                .map(PlayerCharacterNaturalId::ofToonHandle)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        }
        catch(IllegalArgumentException e)
        {
            return invalid(tab);
        }
        if(CharacterGroupArgumentResolver.checkIds
        (
            characterIds, clanIds, proPlayerIds, accountIds, toonHandles
        ).isPresent())
            return invalid(tab);

        Group group = groupEntityService.find
        (
            characterIds, clanIds, proPlayerIds, accountIds, toonHandles
        );
        if(isEmpty(group)) return notFound();

        JsonNode body = objectMapper.valueToTree(group);
        return valid
        (
            AppHeadTexts.groupTitle(body, tab),
            AppHeadTexts.groupDescription(body),
            AppPage.OG_TYPE_WEBSITE,
            canonicalPath,
            params,
            routeDataJson(data->data.set
            (
                ROUTE_DATA_GROUP_ENTITIES,
                routeDataEntry(params.encode(), body)
            ))
        );
    }

    public AppPage versus(UrlQuery query)
    {
        Optional<UrlQuery> canonical = AppRoute.VERSUS.canonical(query);
        if(canonical.isEmpty()) return invalid(AppView.VERSUS);

        UrlQuery params = canonical.get();
        List<Integer> clans1 = integers(params.getAll("clan1"));
        List<Integer> clans2 = integers(params.getAll("clan2"));
        List<TeamLegacyUid> teams1;
        List<TeamLegacyUid> teams2;
        try
        {
            teams1 = legacyUids(params.getAll("team1"));
            teams2 = legacyUids(params.getAll("team2"));
        }
        catch(IllegalArgumentException e)
        {
            return invalid(AppView.VERSUS);
        }
        if
        (
            clans1.size() > VersusController.MAX_CLANS_GROUP1
                || teams1.size() > VersusController.MAX_TEAMS_GROUP1
                || clans2.size() > VersusController.MAX_CLANS_GROUP2
                || teams2.size() > VersusController.MAX_TEAMS_GROUP2
        )
            return invalid(AppView.VERSUS);

        List<JsonNode> foundClans1 = clans(clans1);
        List<JsonNode> foundTeams1 = teams(teams1);
        List<JsonNode> foundClans2 = clans(clans2);
        List<JsonNode> foundTeams2 = teams(teams2);
        if
        (
            (foundClans1.isEmpty() && foundTeams1.isEmpty())
                || (foundClans2.isEmpty() && foundTeams2.isEmpty())
        )
            return notFound();

        String title = AppHeadTexts.versusTitle
        (
            foundClans1, foundTeams1, foundClans2, foundTeams2
        );
        return valid
        (
            title,
            AppHeadTexts.versusDescription(title),
            AppPage.OG_TYPE_WEBSITE,
            "/versus",
            params,
            null
        );
    }

    public AppPage teamHistory
    (
        AppView tab,
        String canonicalPath,
        UrlQuery query
    )
    {
        Optional<UrlQuery> canonical = AppRoute.TEAM_HISTORY.canonical(query);
        if(canonical.isEmpty()) return invalid(tab);

        UrlQuery params = canonical.get();
        List<TeamLegacyUid> uids;
        try
        {
            uids = legacyUids(params.getAll("teamLegacyUid"));
        }
        catch(IllegalArgumentException e)
        {
            return invalid(tab);
        }
        List<LadderTeam> teams =
            ladderSearchDAO.findLegacyTeams(new LinkedHashSet<>(uids), false);
        if(teams.isEmpty()) return notFound();

        JsonNode body = objectMapper.valueToTree(teams);
        List<JsonNode> sorted = AppHeadTexts.sortTeamsByRating(toList(body));
        // The frontend requests batches of more teams: other bodies.
        String routeDataJson = uids.size()
            <= TeamController.LAST_TEAM_IN_GROUP_LEGACY_UID_COUNT_MAX
                ? routeDataJson(data->data.set
                (
                    ROUTE_DATA_LAST_TEAMS,
                    routeDataEntry(params.encode(), body)
                ))
                : null;
        return valid
        (
            AppHeadTexts.teamHistoryTitle(sorted),
            AppHeadTexts.teamHistoryDescription(sorted.size()),
            AppPage.OG_TYPE_WEBSITE,
            canonicalPath,
            params,
            routeDataJson
        );
    }

    /* Lookups */

    private List<JsonNode> toList(Object value)
    {
        JsonNode node = value instanceof JsonNode json
            ? json
            : objectMapper.valueToTree(value);
        List<JsonNode> list = new ArrayList<>();
        node.forEach(list::add);
        return list;
    }

    private static Set<Long> longs(List<String> values)
    {
        return values.stream()
            .map(Long::valueOf)
            .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private static List<Integer> integers(List<String> values)
    {
        return values.stream().map(Integer::valueOf).toList();
    }

    private static List<TeamLegacyUid> legacyUids(List<String> values)
    {
        return values.stream().map(TeamLegacyUid::parse).toList();
    }

    private static boolean isEmpty(Group group)
    {
        return group.getCharacters().isEmpty()
            && group.getClans().isEmpty()
            && group.getProPlayers().isEmpty()
            && group.getAccounts().isEmpty();
    }

    /** Clans in the URL's order. */
    private List<JsonNode> clans(List<Integer> ids)
    {
        if(ids.isEmpty()) return List.of();
        return clanDAO.findByIds(new LinkedHashSet<>(ids)).stream()
            .sorted(Comparator.comparingInt(clan->ids.indexOf(clan.getId())))
            .map(clan->(JsonNode) objectMapper.valueToTree(clan))
            .toList();
    }

    /** Teams in the URL's order; teams of race wildcards last. */
    private List<JsonNode> teams(List<TeamLegacyUid> uids)
    {
        if(uids.isEmpty()) return List.of();
        return ladderSearchDAO.findLegacyTeams(new LinkedHashSet<>(uids), false)
            .stream()
            .sorted(Comparator.comparingInt(team->{
                int index = uids.indexOf(TeamLegacyUid.of(team));
                return index < 0 ? Integer.MAX_VALUE : index;
            }))
            .map(team->(JsonNode) objectMapper.valueToTree(team))
            .toList();
    }

}
