// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.model.util;

import com.nephest.battlenet.sc2.config.security.SC2PulseAuthority;
import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.BaseLeagueTier;
import com.nephest.battlenet.sc2.model.BaseMatch;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.SocialMedia;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.model.local.AccountFollowing;
import com.nephest.battlenet.sc2.model.local.Clan;
import com.nephest.battlenet.sc2.model.local.ClanMember;
import com.nephest.battlenet.sc2.model.local.ClanMemberEvent;
import com.nephest.battlenet.sc2.model.local.Evidence;
import com.nephest.battlenet.sc2.model.local.EvidenceVote;
import com.nephest.battlenet.sc2.model.local.Match;
import com.nephest.battlenet.sc2.model.local.MatchParticipant;
import com.nephest.battlenet.sc2.model.local.PlayerCharacter;
import com.nephest.battlenet.sc2.model.local.PlayerCharacterReport;
import com.nephest.battlenet.sc2.model.local.ProPlayer;
import com.nephest.battlenet.sc2.model.local.ProPlayerAccount;
import com.nephest.battlenet.sc2.model.local.SC2Map;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.model.local.SocialMediaLink;
import com.nephest.battlenet.sc2.model.local.Team;
import com.nephest.battlenet.sc2.model.local.TeamState;
import com.nephest.battlenet.sc2.model.local.dao.AccountFollowingDAO;
import com.nephest.battlenet.sc2.model.local.dao.AccountRoleDAO;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.dao.ClanMemberDAO;
import com.nephest.battlenet.sc2.model.local.dao.ClanMemberEventDAO;
import com.nephest.battlenet.sc2.model.local.dao.EvidenceDAO;
import com.nephest.battlenet.sc2.model.local.dao.EvidenceVoteDAO;
import com.nephest.battlenet.sc2.model.local.dao.LeagueStatsDAO;
import com.nephest.battlenet.sc2.model.local.dao.MapStatsDAO;
import com.nephest.battlenet.sc2.model.local.dao.MatchDAO;
import com.nephest.battlenet.sc2.model.local.dao.MatchParticipantDAO;
import com.nephest.battlenet.sc2.model.local.dao.PlayerCharacterDAO;
import com.nephest.battlenet.sc2.model.local.dao.PlayerCharacterReportDAO;
import com.nephest.battlenet.sc2.model.local.dao.PopulationStateDAO;
import com.nephest.battlenet.sc2.model.local.dao.ProPlayerAccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.ProPlayerDAO;
import com.nephest.battlenet.sc2.model.local.dao.QueueStatsDAO;
import com.nephest.battlenet.sc2.model.local.dao.SC2MapDAO;
import com.nephest.battlenet.sc2.model.local.dao.SeasonDAO;
import com.nephest.battlenet.sc2.model.local.dao.SeasonStateDAO;
import com.nephest.battlenet.sc2.model.local.dao.SocialMediaLinkDAO;
import com.nephest.battlenet.sc2.model.local.dao.TeamDAO;
import com.nephest.battlenet.sc2.model.local.dao.TeamStateDAO;
import com.nephest.battlenet.sc2.model.local.inner.TeamHistoryDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderMatchDAO;
import com.nephest.battlenet.sc2.web.service.StatsService;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.LongStream;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Sets up a small but realistic looking dataset: the local dev run, Selenium
 * tests, and screenshot fixtures (ScreenshotFixturesIT) use it. Everything
 * except the creation timestamps is deterministic.
 */
@Component
public class TestDbInitializer
{

    /**
     * A pro player who streams.
     *
     * @param accountId account of the ladder characters, null for a player
     * without ladder teams
     * @param serviceUserId the stream service user id that identifies the
     * player's streams
     */
    public record Streamer
    (
        String nickname,
        String name,
        String country,
        Long accountId,
        SocialMedia service,
        String serviceUserId
    )
    {}

    public static final long RANDOM_SEED = 1;
    // 1v1 teams, their ids match the ids of their only characters/accounts.
    public static final long FIRST_TEAM_ID = 1;
    public static final long TOP_TEAM_ID = 280;
    public static final int TEAMS_PER_LEAGUE = 10;
    public static final Duration TEAM_HISTORY_DURATION = Duration.ofDays(60);
    /*
        The signed-in user of the screenshot fixtures: the first character's
        account, it follows the streamers with ladder teams.
     */
    public static final long SIGNED_IN_ACCOUNT_ID = FIRST_TEAM_ID;
    /*
        The staff user of the screenshot fixtures, a MODERATOR and REVEALER:
        the second character's account. It voted on the first character's
        reports, which only staff can see (none is confirmed).
     */
    public static final long STAFF_ACCOUNT_ID = 2;
    // another moderator, a reporter and voter of the first character's reports
    public static final long MODERATOR_ACCOUNT_ID = 3;
    /*
        A character with a report the staff user hasn't reviewed (the reports
        tab alert counts it), not linked to the other reported characters.
     */
    public static final long UNREVIEWED_REPORT_CHARACTER_ID = 4;
    /*
        The account the staff user revealed and unlinked again, its entries
        in the revealer log name it.
     */
    public static final long REVEAL_LOG_ACCOUNT_ID = 5;
    // the pro player the staff user created and edited, linked to no account
    public static final long REVEAL_LOG_ALIGULAC_ID = 2000;
    public static final List<Streamer> STREAMERS = List.of
    (
        // the first character: a pro coaching on a bronze account
        new Streamer
        (
            "Kestrel", "Mira Kestrel", "US", FIRST_TEAM_ID,
            SocialMedia.TWITCH, "twitch-kestrel"
        ),
        new Streamer
        (
            "NovaStrike", "Jonas Lind", "SE", 250L,
            SocialMedia.TWITCH, "twitch-novastrike"
        ),
        new Streamer
        (
            "Ruinwalker", "Felix Brandt", "DE", 260L,
            SocialMedia.TWITCH, "twitch-ruinwalker"
        ),
        new Streamer
        (
            "Haneul", "Kim Ha-neul", "KR", 270L,
            SocialMedia.TWITCH, "twitch-haneul"
        ),
        new Streamer
        (
            "Laobing", "王磊", "CN", TOP_TEAM_ID,
            SocialMedia.BILIBILI, "bilibili-laobing"
        ),
        new Streamer
        (
            "Marrow", "Lena Marrow", "CA", 210L,
            SocialMedia.TWITCH, "twitch-marrow"
        ),
        // identified stream without a ladder team
        new Streamer
        (
            "Driftwood", "Tom Hale", "GB", null,
            SocialMedia.TWITCH, "twitch-driftwood"
        )
    );
    public static final List<String> MAP_NAMES = List.of
    (
        "Amber Basin LE",
        "Crystal Reach LE",
        "Dust Harbor LE",
        "Echo Station LE",
        "Frozen Ridge LE",
        "Gilded Hollow LE",
        "Hollow Lantern LE"
    );
    // Character names with non-ASCII and long names, by character id.
    private static final Map<Long, String> CHARACTER_NAMES = Map.of
    (
        277L, "Stormbringer#2760",
        278L, "한국어이름#2770",
        279L, "Überläufer#2780"
    );
    private static final int NULL_DURATION_MATCH_INDEX = 3;

    private final SeasonGenerator seasonGenerator;
    private final SeasonDAO seasonDAO;
    private final TeamDAO teamDAO;
    private final TeamStateDAO teamStateDAO;
    private final PlayerCharacterDAO playerCharacterDAO;
    private final ClanDAO clanDAO;
    private final ClanMemberDAO clanMemberDAO;
    private final ClanMemberEventDAO clanMemberEventDAO;
    private final LeagueStatsDAO leagueStatsDAO;
    private final QueueStatsDAO queueStatsDAO;
    private final SeasonStateDAO seasonStateDAO;
    private final LadderMatchDAO ladderMatchDAO;
    private final MatchDAO matchDAO;
    private final MatchParticipantDAO matchParticipantDAO;
    private final SC2MapDAO mapDAO;
    private final MapStatsDAO mapStatsDAO;
    private final PopulationStateDAO populationStateDAO;
    private final TeamHistoryDAO teamHistoryDAO;
    private final ProPlayerDAO proPlayerDAO;
    private final ProPlayerAccountDAO proPlayerAccountDAO;
    private final SocialMediaLinkDAO socialMediaLinkDAO;
    private final AccountFollowingDAO accountFollowingDAO;
    private final AccountRoleDAO accountRoleDAO;
    private final PlayerCharacterReportDAO playerCharacterReportDAO;
    private final EvidenceDAO evidenceDAO;
    private final EvidenceVoteDAO evidenceVoteDAO;
    private final PostgreSQLUtils postgreSQLUtils;
    private final TransactionTemplate transactionTemplate;
    private final JdbcTemplate template;

    @Autowired
    public TestDbInitializer
    (
        SeasonGenerator seasonGenerator,
        SeasonDAO seasonDAO,
        TeamDAO teamDAO,
        TeamStateDAO teamStateDAO,
        PlayerCharacterDAO playerCharacterDAO,
        ClanDAO clanDAO,
        ClanMemberDAO clanMemberDAO,
        ClanMemberEventDAO clanMemberEventDAO,
        LeagueStatsDAO leagueStatsDAO,
        QueueStatsDAO queueStatsDAO,
        SeasonStateDAO seasonStateDAO,
        LadderMatchDAO ladderMatchDAO,
        MatchDAO matchDAO,
        MatchParticipantDAO matchParticipantDAO,
        SC2MapDAO mapDAO,
        MapStatsDAO mapStatsDAO,
        PopulationStateDAO populationStateDAO,
        TeamHistoryDAO teamHistoryDAO,
        ProPlayerDAO proPlayerDAO,
        ProPlayerAccountDAO proPlayerAccountDAO,
        SocialMediaLinkDAO socialMediaLinkDAO,
        AccountFollowingDAO accountFollowingDAO,
        AccountRoleDAO accountRoleDAO,
        PlayerCharacterReportDAO playerCharacterReportDAO,
        EvidenceDAO evidenceDAO,
        EvidenceVoteDAO evidenceVoteDAO,
        PostgreSQLUtils postgreSQLUtils,
        PlatformTransactionManager transactionManager,
        JdbcTemplate template
    )
    {
        this.seasonGenerator = seasonGenerator;
        this.seasonDAO = seasonDAO;
        this.teamDAO = teamDAO;
        this.teamStateDAO = teamStateDAO;
        this.playerCharacterDAO = playerCharacterDAO;
        this.clanDAO = clanDAO;
        this.clanMemberDAO = clanMemberDAO;
        this.clanMemberEventDAO = clanMemberEventDAO;
        this.leagueStatsDAO = leagueStatsDAO;
        this.queueStatsDAO = queueStatsDAO;
        this.seasonStateDAO = seasonStateDAO;
        this.ladderMatchDAO = ladderMatchDAO;
        this.matchDAO = matchDAO;
        this.matchParticipantDAO = matchParticipantDAO;
        this.mapDAO = mapDAO;
        this.mapStatsDAO = mapStatsDAO;
        this.populationStateDAO = populationStateDAO;
        this.teamHistoryDAO = teamHistoryDAO;
        this.proPlayerDAO = proPlayerDAO;
        this.proPlayerAccountDAO = proPlayerAccountDAO;
        this.socialMediaLinkDAO = socialMediaLinkDAO;
        this.accountFollowingDAO = accountFollowingDAO;
        this.accountRoleDAO = accountRoleDAO;
        this.playerCharacterReportDAO = playerCharacterReportDAO;
        this.evidenceDAO = evidenceDAO;
        this.evidenceVoteDAO = evidenceVoteDAO;
        this.postgreSQLUtils = postgreSQLUtils;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.template = template;
    }

    public void setupData()
    {
        seasonGenerator.generateDefaultSeason
        (
            List.of(Region.values()),
            List.of(BaseLeague.LeagueType.values()),
            List.copyOf(QueueType.getTypes(StatsService.VERSION)),
            TeamType.ARRANGED,
            BaseLeagueTier.LeagueTierType.FIRST,
            TEAMS_PER_LEAGUE,
            TestDbInitializer::rating
        );
        template.update("UPDATE team SET last_played = NOW()");
        Clan clan1 = clanDAO
            .merge(Set.of(new Clan(null, "AURA", Region.EU, "Aurora Gaming")))
            .iterator().next();
        setupClanData
        (
            template
                .queryForList("SELECT id FROM player_character WHERE id <= 140", Long.class),
            clan1
        );
        Clan clan2 = clanDAO
            .merge(Set.of(new Clan
            (
                null, "NRTH", Region.EU, "Northern Lights Esports Collective"
            )))
            .iterator().next();
        setupClanData
        (
            template.queryForList
            (
                "SELECT id FROM player_character WHERE id BETWEEN 141 AND 280",
                Long.class
            ),
            clan2
        );
        OffsetDateTime startDateTime = SC2Pulse.offsetDateTime();
        Random random = new Random(RANDOM_SEED);
        List<SC2Map> maps = createMaps();
        int matchCount =
            (int) Math.round(ladderMatchDAO.getResultsPerPage() * 2.5);
        // US 1v1 bronze and silver teams of the first clan
        List<Long> firstTeamOpponents = LongStream.concat
        (
            LongStream.rangeClosed(2, 10),
            LongStream.rangeClosed(41, 50)
        ).boxed().toList();
        // other CN 1v1 grandmaster teams
        List<Long> topTeamOpponents =
            LongStream.rangeClosed(271, 279).boxed().toList();
        // US 1v1 platinum teams of the first clan vs diamond of the second
        List<Long> clanTeams1 =
            LongStream.rangeClosed(121, 130).boxed().toList();
        List<Long> clanTeams2 =
            LongStream.rangeClosed(161, 170).boxed().toList();
        GeneratedData data = new GeneratedData(teamDAO.findByIds(Stream.of
        (
            List.of(FIRST_TEAM_ID, TOP_TEAM_ID),
            firstTeamOpponents,
            topTeamOpponents,
            clanTeams1,
            clanTeams2
        )
            .flatMap(List::stream)
            .collect(Collectors.toSet())));
        generateTeamHistory
        (
            random,
            maps,
            data,
            FIRST_TEAM_ID,
            startDateTime,
            matchCount,
            firstTeamOpponents
        );
        generateTeamHistory
        (
            random,
            maps,
            data,
            TOP_TEAM_ID,
            startDateTime,
            10,
            topTeamOpponents
        );
        generateMatches
        (
            random,
            maps,
            data,
            clanTeams1,
            clanTeams2,
            startDateTime.minusDays(8),
            // the versus view loads more than 2 pages
            30
        );
        save(data);
        createStreamers();
        List<PlayerCharacter> renamedCharacters =
            playerCharacterDAO.find(CHARACTER_NAMES.keySet());
        renamedCharacters.forEach(character->character
            .setName(CHARACTER_NAMES.get(character.getId())));
        playerCharacterDAO.updateCharacters(Set.copyOf(renamedCharacters));
        matchParticipantDAO.identify(SeasonGenerator.DEFAULT_SEASON_ID, startDateTime.minusYears(1));
        matchParticipantDAO.calculateRatingDifference(startDateTime.minusYears(1));
        createVods(startDateTime.minusYears(1));
        clanDAO.updateStats(List.of(clan1.getId(), clan2.getId()));
        leagueStatsDAO.calculateForSeason(SeasonGenerator.DEFAULT_SEASON_ID);
        populationStateDAO.takeSnapshot(List.of(SeasonGenerator.DEFAULT_SEASON_ID));
        teamDAO.updateRanks(SeasonGenerator.DEFAULT_SEASON_ID);
        // team counts don't change during the generated history
        teamStateDAO.linkToCurrentPopulationState(data.states);
        queueStatsDAO.calculateForSeason(SeasonGenerator.DEFAULT_SEASON_ID);
        seasonStateDAO.merge(SeasonGenerator.DEFAULT_SEASON_START.plusMinutes(1),
            SeasonGenerator.DEFAULT_SEASON_ID);
        teamHistoryDAO.trySync();
        // the VOD search map list: maps with current 1v1 stats
        mapStatsDAO.add
        (
            startDateTime.minusYears(1),
            startDateTime.plusDays(1)
        );
        createFollowings();
        createReports(startDateTime);
        createRevealLog();
    }

    /*
        Revealer log entries of the staff user (the log hides the system's
        entries by default): it created a pro player, added a link, edited the
        player, revealed an account as the player and unlinked it again. The
        player is linked to no account, nothing but the reveal view shows it.
     */
    private void createRevealLog()
    {
        ProPlayer player = new ProPlayer
        (
            null,
            REVEAL_LOG_ALIGULAC_ID,
            "Quill",
            "Ada Quill",
            "GB",
            LocalDate.of(2001, 2, 3),
            1_000,
            SC2Pulse.offsetDateTime(),
            1
        );
        asStaff(()->proPlayerDAO.merge(player));
        asStaff(()->socialMediaLinkDAO.merge(Set.of(new SocialMediaLink
        (
            player.getId(),
            SocialMedia.TWITCH,
            SocialMedia.TWITCH.getBaseUserUrl() + "/quill"
        ))));
        player.setName("Ada Quillon");
        player.setEarnings(5_000);
        player.setUpdated(SC2Pulse.offsetDateTime());
        asStaff(()->proPlayerDAO.merge(player));
        asStaff(()->proPlayerAccountDAO.merge(Set.of(new ProPlayerAccount
        (
            player.getId(),
            REVEAL_LOG_ACCOUNT_ID,
            STAFF_ACCOUNT_ID,
            SC2Pulse.offsetDateTime(),
            false
        ))));
        asStaff(()->proPlayerAccountDAO.unlink
        (
            player.getId(),
            REVEAL_LOG_ACCOUNT_ID
        ));
    }

    // The audit log names the transaction's user as the author.
    private void asStaff(Runnable change)
    {
        transactionTemplate.executeWithoutResult(status->
        {
            postgreSQLUtils.setTransactionUserId(String.valueOf(STAFF_ACCOUNT_ID));
            change.run();
        });
    }

    private void createFollowings()
    {
        STREAMERS.stream()
            .map(Streamer::accountId)
            .filter(Objects::nonNull)
            .filter(id->id != SIGNED_IN_ACCOUNT_ID)
            .forEach(id->accountFollowingDAO.create
            (
                new AccountFollowing(SIGNED_IN_ACCOUNT_ID, id)
            ));
    }

    /*
        Reports of the first character in every status: an undecided cheater
        report with an undecided evidence (a vote each way) and a denied one,
        and a denied alt account report. Statuses are set directly, the
        report service doesn't recalculate them.
     */
    private void createReports(OffsetDateTime now)
    {
        accountRoleDAO.addRoles
        (
            STAFF_ACCOUNT_ID,
            EnumSet.of(SC2PulseAuthority.MODERATOR, SC2PulseAuthority.REVEALER)
        );
        accountRoleDAO.addRoles
        (
            MODERATOR_ACCOUNT_ID,
            EnumSet.of(SC2PulseAuthority.MODERATOR)
        );
        byte[] reporterIp = new byte[]{127, 0, 0, 1};

        PlayerCharacterReport cheater = playerCharacterReportDAO.merge
        (
            new PlayerCharacterReport
            (
                FIRST_TEAM_ID,
                null,
                PlayerCharacterReport.PlayerCharacterReportType.CHEATER,
                null,
                false,
                now.minusDays(3)
            )
        );
        Evidence undecided = evidenceDAO.create(new Evidence
        (
            cheater.getId(),
            MODERATOR_ACCOUNT_ID,
            reporterIp,
            "Suspiciously perfect macro in every replay of the last week.",
            null,
            now.minusDays(2),
            now.minusDays(2)
        ));
        vote(undecided, STAFF_ACCOUNT_ID, true, now.minusDays(1));
        vote(undecided, MODERATOR_ACCOUNT_ID, false, now.minusHours(12));
        Evidence denied = evidenceDAO.create(new Evidence
        (
            cheater.getId(),
            null,
            reporterIp,
            "Map hack, he always knows where my army is.",
            false,
            now.minusDays(3),
            now.minusDays(4)
        ));
        vote(denied, STAFF_ACCOUNT_ID, false, now.minusDays(3));
        vote(denied, MODERATOR_ACCOUNT_ID, false, now.minusDays(3));

        PlayerCharacterReport link = playerCharacterReportDAO.merge
        (
            new PlayerCharacterReport
            (
                FIRST_TEAM_ID,
                // the second character
                FIRST_TEAM_ID + 1,
                PlayerCharacterReport.PlayerCharacterReportType.LINK,
                false,
                false,
                now.minusDays(5)
            )
        );
        Evidence linkEvidence = evidenceDAO.create(new Evidence
        (
            link.getId(),
            MODERATOR_ACCOUNT_ID,
            reporterIp,
            "Both accounts trade wins with each other.",
            false,
            now.minusDays(5),
            now.minusDays(6)
        ));
        vote(linkEvidence, STAFF_ACCOUNT_ID, false, now.minusDays(5));

        // the staff user hasn't reviewed it: the reports tab alert counts it
        PlayerCharacterReport griefer = playerCharacterReportDAO.merge
        (
            new PlayerCharacterReport
            (
                UNREVIEWED_REPORT_CHARACTER_ID,
                null,
                PlayerCharacterReport.PlayerCharacterReportType.GRIEFER,
                null,
                false,
                now.minusDays(1)
            )
        );
        Evidence unreviewed = evidenceDAO.create(new Evidence
        (
            griefer.getId(),
            null,
            reporterIp,
            "Sniped my stream and joined my games three times today.",
            null,
            now.minusDays(1),
            now.minusDays(1)
        ));
        vote(unreviewed, MODERATOR_ACCOUNT_ID, true, now.minusHours(6));
    }

    private void vote
    (
        Evidence evidence,
        long voterAccountId,
        boolean vote,
        OffsetDateTime updated
    )
    {
        evidenceVoteDAO.merge(new EvidenceVote
        (
            evidence.getId(),
            evidence.getCreated(),
            voterAccountId,
            vote,
            updated
        ));
    }

    /*
        Typical league MMR ranges. Teams of a league are spread by their
        index, regions are offset to avoid equal ratings.
     */
    private static long rating
    (
        Region region,
        BaseLeague.LeagueType league,
        int leagueTeamIndex
    )
    {
        int[] baseAndStep = switch(league)
        {
            case BRONZE -> new int[]{1200, 35};
            case SILVER -> new int[]{1750, 45};
            case GOLD -> new int[]{2300, 40};
            case PLATINUM -> new int[]{2800, 40};
            case DIAMOND -> new int[]{3300, 70};
            case MASTER -> new int[]{4200, 60};
            case GRANDMASTER -> new int[]{4950, 60};
        };
        return baseAndStep[0]
            + (long) leagueTeamIndex * baseAndStep[1]
            + region.getId() * 5L;
    }

    private List<SC2Map> createMaps()
    {
        return mapDAO.merge
        (
            MAP_NAMES.stream()
                .map(name->new SC2Map(null, name))
                .collect(Collectors.toSet())
        )
            .stream()
            .sorted(Comparator.comparing(SC2Map::getName))
            .toList();
    }

    private record TeamStatePoint
    (
        OffsetDateTime timestamp,
        int games,
        int wins,
        int rating
    )
    {}

    private record ScheduledMatch
    (
        OffsetDateTime date,
        long opponentTeamId,
        boolean win
    )
    {}

    // Current ratings of generated 1v1 teams.
    private record Ladder(List<Long> ratings)
    {

        /**
         * @param rating historical rating of a team
         * @param currentRating current rating of the same team, it doesn't
         * compete with its historical rating
         * @return rank of the rating against other teams' current ratings
         */
        public int rank(int rating, long currentRating)
        {
            long higherRatings = ratings.stream()
                .filter(r->r > rating)
                .count();
            if(currentRating > rating) higherRatings--;
            return (int) higherRatings + 1;
        }

    }

    /*
        Generated team states and matches of loaded teams. Generation only
        builds data, save() persists it in batches.
     */
    private static final class GeneratedData
    {

        private final Map<Long, Team> teams;
        // teams whose states are replaced by generated history
        private final Set<Long> historyTeamIds = new HashSet<>();
        private final Set<TeamState> states = new HashSet<>();
        private final List<GeneratedMatch> matches = new ArrayList<>();

        private GeneratedData(List<Team> teams)
        {
            this.teams = teams.stream()
                .collect(Collectors.toMap(Team::getId, Function.identity()));
        }

        private Team team(long id)
        {
            Team team = teams.get(id);
            if(team == null)
                throw new IllegalArgumentException("Team not loaded: " + id);
            return team;
        }

    }

    // Team ids of generated 1v1 teams are also the ids of their characters.
    private record GeneratedMatch
    (
        Match match,
        long teamId1,
        long teamId2,
        boolean team1Won
    )
    {}

    /**
     * Replaces the season start state of a 1v1 team with two months of daily
     * history that ends with the team's current rating. The last
     * {@code matchCount} states are matches against random opponents.
     */
    private static void generateTeamHistory
    (
        Random random,
        List<SC2Map> maps,
        GeneratedData data,
        long teamId,
        OffsetDateTime end,
        int matchCount,
        List<Long> opponentTeamIds
    )
    {
        List<ScheduledMatch> matches = scheduleMatches
        (
            random, end, matchCount, opponentTeamIds
        );
        OffsetDateTime historyEnd = matches.isEmpty()
            ? end
            : matches.get(0).date().minusHours(2);
        List<OffsetDateTime> historyTimestamps = scheduleHistory
        (
            random, end.minus(TEAM_HISTORY_DURATION), historyEnd
        );

        List<TeamStatePoint> states = new ArrayList<>();
        int games = 2 + random.nextInt(5);
        int wins = games / 2;
        int rating = 0;
        for(OffsetDateTime timestamp : historyTimestamps)
        {
            int sessionGames = 1 + random.nextInt(6);
            int delta = (int) Math.round(random.nextGaussian() * 45);
            games += sessionGames;
            wins += sessionGames / 2 + (delta > 0 ? sessionGames % 2 : 0);
            rating += delta;
            states.add(new TeamStatePoint(timestamp, games, wins, rating));
        }
        for(ScheduledMatch match : matches)
        {
            int delta = 12 + random.nextInt(13);
            games++;
            if(match.win()) wins++;
            rating += match.win() ? delta : -delta;
            states.add(new TeamStatePoint(match.date(), games, wins, rating));
        }

        Team team = data.team(teamId);
        int offset = team.getRating().intValue() - rating;
        addStates
        (
            data,
            teamId,
            states.stream()
                .map(state->new TeamStatePoint
                (
                    state.timestamp(),
                    state.games(),
                    state.wins(),
                    state.rating() + offset
                ))
                .toList()
        );
        team.setWins(wins);
        team.setLosses(games - wins);
        team.setTies(0);
        data.historyTeamIds.add(teamId);

        Map<Long, TeamProgress> opponents = new HashMap<>();
        for(int i = 0; i < matches.size(); i++)
        {
            ScheduledMatch match = matches.get(i);
            addMatchState
            (
                random, data, opponents, match.opponentTeamId(), match.date(),
                !match.win()
            );
            addMatch
            (
                data,
                maps.get(random.nextInt(maps.size())),
                match.date(),
                i == NULL_DURATION_MATCH_INDEX ? null : randomDuration(random),
                teamId,
                match.opponentTeamId(),
                match.win()
            );
        }
    }

    /*
        Play sessions of several matches every day or two, newest first,
        returned in chronological order.
     */
    private static List<ScheduledMatch> scheduleMatches
    (
        Random random,
        OffsetDateTime end,
        int count,
        List<Long> opponentTeamIds
    )
    {
        List<ScheduledMatch> matches = new ArrayList<>();
        OffsetDateTime date = end.minusMinutes(10);
        int sessionMatches = 0;
        for(int i = 0; i < count; i++)
        {
            matches.add(new ScheduledMatch
            (
                date,
                opponentTeamIds.get(random.nextInt(opponentTeamIds.size())),
                random.nextDouble() < 0.55
            ));
            sessionMatches++;
            if(sessionMatches >= 4 + random.nextInt(6))
            {
                date = date.minusHours(10 + random.nextInt(30));
                sessionMatches = 0;
            }
            else
            {
                date = date.minusMinutes(25 + random.nextInt(15));
            }
        }
        Collections.reverse(matches);
        return matches;
    }

    // 1-2 ladder snapshots on most days.
    private static List<OffsetDateTime> scheduleHistory
    (
        Random random,
        OffsetDateTime start,
        OffsetDateTime end
    )
    {
        List<OffsetDateTime> timestamps = new ArrayList<>();
        for
        (
            OffsetDateTime day = start;
            day.isBefore(end);
            day = day.plusDays(1)
        )
        {
            if(random.nextDouble() < 0.25) continue;

            int snapshots = 1 + random.nextInt(2);
            for(int i = 0; i < snapshots; i++)
            {
                OffsetDateTime timestamp = day
                    .plusHours(i * 12L + random.nextInt(10))
                    .plusMinutes(random.nextInt(60));
                if(timestamp.isBefore(end)) timestamps.add(timestamp);
            }
        }
        return timestamps;
    }

    private static Integer randomDuration(Random random)
    {
        return 420 + random.nextInt(960);
    }

    // Ladder progress of a team that plays generated matches.
    private static final class TeamProgress
    {

        private int games;
        private int wins;
        private int rating;

        private TeamProgress(int games, int rating)
        {
            this.games = games;
            this.wins = games / 2;
            this.rating = rating;
        }

    }

    /*
        Adds the team state after a match. Teams start with their current
        rating and a few dozen games played.
     */
    private static void addMatchState
    (
        Random random,
        GeneratedData data,
        Map<Long, TeamProgress> teams,
        long teamId,
        OffsetDateTime timestamp,
        boolean win
    )
    {
        TeamProgress team = teams.computeIfAbsent
        (
            teamId,
            id->new TeamProgress
            (
                30 + random.nextInt(60),
                data.team(id).getRating().intValue()
            )
        );
        int delta = 12 + random.nextInt(13);
        team.games++;
        if(win) team.wins++;
        team.rating += win ? delta : -delta;
        addStates
        (
            data,
            teamId,
            List.of(new TeamStatePoint
            (
                timestamp, team.games, team.wins, team.rating
            ))
        );
    }

    private static void addStates
    (
        GeneratedData data,
        long teamId,
        List<TeamStatePoint> points
    )
    {
        Team team = data.team(teamId);
        Ladder globalLadder = ladder(Set.of(Region.values()));
        Ladder regionLadder = ladder(Set.of(team.getRegion()));
        for(TeamStatePoint point : points)
        {
            TeamState state = new TeamState
            (
                teamId,
                point.timestamp(),
                team.getDivisionId(),
                point.games(),
                point.rating()
            );
            state.setWins(point.wins());
            state.setGlobalRank
            (
                globalLadder.rank(point.rating(), team.getRating())
            );
            state.setRegionRank
            (
                regionLadder.rank(point.rating(), team.getRating())
            );
            data.states.add(state);
        }
    }

    // 1v1 ladder of regions, as generated by the rating function.
    private static Ladder ladder(Set<Region> regions)
    {
        return new Ladder(regions.stream()
            .flatMap(region->Arrays.stream(BaseLeague.LeagueType.values())
                .flatMap(league->IntStream.range(0, TEAMS_PER_LEAGUE)
                    .mapToObj(ix->rating(region, league, ix))))
            .toList());
    }

    // 1v1 matches between random pairs, every 3-5 hours from the start.
    private static void generateMatches
    (
        Random random,
        List<SC2Map> maps,
        GeneratedData data,
        List<Long> teamIds1,
        List<Long> teamIds2,
        OffsetDateTime start,
        int count
    )
    {
        OffsetDateTime date = start;
        Map<Long, TeamProgress> teams = new HashMap<>();
        for(int i = 0; i < count; i++)
        {
            long teamId1 = teamIds1.get(random.nextInt(teamIds1.size()));
            long teamId2 = teamIds2.get(random.nextInt(teamIds2.size()));
            boolean team1Won = random.nextBoolean();
            addMatchState(random, data, teams, teamId1, date, team1Won);
            addMatchState(random, data, teams, teamId2, date, !team1Won);
            addMatch
            (
                data,
                maps.get(random.nextInt(maps.size())),
                date,
                randomDuration(random),
                teamId1,
                teamId2,
                team1Won
            );
            date = date.plusHours(3 + random.nextInt(3))
                .plusMinutes(random.nextInt(60));
        }
    }

    // Matches are played in the region of the first team.
    private static void addMatch
    (
        GeneratedData data,
        SC2Map map,
        OffsetDateTime date,
        Integer duration,
        long teamId1,
        long teamId2,
        boolean team1Won
    )
    {
        data.matches.add(new GeneratedMatch
        (
            new Match
            (
                null,
                date,
                BaseMatch.MatchType._1V1,
                map.getId(),
                data.team(teamId1).getRegion(),
                duration
            ),
            teamId1,
            teamId2,
            team1Won
        ));
    }

    private void save(GeneratedData data)
    {
        // TeamStateDAO only removes expired states of all teams
        template.batchUpdate
        (
            "DELETE FROM team_state WHERE team_id = ?",
            data.historyTeamIds.stream()
                .map(id->new Object[]{id})
                .toList()
        );
        teamStateDAO.saveState(data.states);

        Set<Team> historyTeams = data.historyTeamIds.stream()
            .map(data::team)
            .collect(Collectors.toSet());
        // merge only accepts newer ladder data
        historyTeams.forEach(team->team
            .setPrimaryDataUpdated(SC2Pulse.offsetDateTime()));
        if(teamDAO.merge(historyTeams).size() != historyTeams.size())
            throw new IllegalStateException("History teams not updated");

        // ids follow the generation order
        matchDAO.merge(data.matches.stream()
            .map(GeneratedMatch::match)
            .collect(Collectors.toCollection(LinkedHashSet::new)));
        matchParticipantDAO.merge(data.matches.stream()
            .flatMap(match->Stream.of
            (
                new MatchParticipant
                (
                    match.match().getId(),
                    match.teamId1(),
                    decision(match.team1Won())
                ),
                new MatchParticipant
                (
                    match.match().getId(),
                    match.teamId2(),
                    decision(!match.team1Won())
                )
            ))
            .collect(Collectors.toSet()));
    }

    private static BaseMatch.Decision decision(boolean win)
    {
        return win ? BaseMatch.Decision.WIN : BaseMatch.Decision.LOSS;
    }

    /*
        Twitch VODs of the first character's matches with a known duration
        (more than 2 VOD search pages) and sub-only VODs of its most frequent
        opponent's matches against it, so both points of view occur. One
        video per match, linked like MatchParticipantDAO.linkTwitchVideo,
        which can't be used: the streamers' service user ids aren't
        numeric.
     */
    private void createVods(OffsetDateTime from)
    {
        template.update
        (
            "INSERT INTO twitch_user(id, login, sub_only_vod) "
            + "VALUES (1, 'kestrel', false), (2, 'opponent', true)"
        );
        long opponentId = template.queryForObject
        (
            """
            SELECT opponent.player_character_id
            FROM match_participant
            INNER JOIN match ON match_participant.match_id = match.id
            INNER JOIN match_participant opponent
                ON match.id = opponent.match_id
                AND opponent.player_character_id
                    <> match_participant.player_character_id
            WHERE match_participant.player_character_id = ?
            AND match.duration IS NOT NULL
            GROUP BY opponent.player_character_id
            ORDER BY COUNT(*) DESC, opponent.player_character_id
            LIMIT 1
            """,
            Long.class,
            FIRST_TEAM_ID
        );
        linkVideos(1, FIRST_TEAM_ID, 1_000_000);
        linkVideos(2, opponentId, 2_000_000);
        matchDAO.updateTwitchVodStats(from);
    }

    private void linkVideos
    (
        long twitchUserId,
        long characterId,
        long videoIdOffset
    )
    {
        template.update
        (
            """
            INSERT INTO twitch_video(id, twitch_user_id, url, begin, "end")
            SELECT ? + match.id, ?,
                'https://www.twitch.tv/videos/' || (? + match.id),
                match.date
                    - make_interval(secs => match.duration::double precision)
                    - INTERVAL '5 minutes',
                match.date + INTERVAL '5 minutes'
            FROM match_participant
            INNER JOIN match ON match_participant.match_id = match.id
            INNER JOIN match_participant first_participant
                ON match.id = first_participant.match_id
                AND first_participant.player_character_id = ?
            WHERE match_participant.player_character_id = ?
            AND match.duration IS NOT NULL
            """,
            videoIdOffset, twitchUserId, videoIdOffset,
            FIRST_TEAM_ID, characterId
        );
        template.update
        (
            """
            UPDATE match_participant
            SET twitch_video_id = twitch_video.id,
            twitch_video_offset = EXTRACT(EPOCH FROM (
                match.date
                - make_interval(secs => match.duration::double precision - ?)
                - twitch_video.begin))
            FROM match, twitch_video
            WHERE match_participant.match_id = match.id
            AND twitch_video.id = ? + match.id
            AND match_participant.player_character_id = ?
            """,
            MatchParticipantDAO.TWITCH_VOD_OFFSET,
            videoIdOffset,
            characterId
        );
    }

    private void createStreamers()
    {
        Set<SocialMediaLink> links = new HashSet<>();
        Set<ProPlayerAccount> accounts = new HashSet<>();
        for(int i = 0; i < STREAMERS.size(); i++)
        {
            Streamer streamer = STREAMERS.get(i);
            ProPlayer proPlayer = proPlayerDAO.merge(new ProPlayer
            (
                null,
                1000L + i,
                streamer.nickname(),
                streamer.name(),
                streamer.country(),
                LocalDate.of(1995 + i, 1 + i, 10 + i),
                25_000 * (STREAMERS.size() - i),
                SC2Pulse.offsetDateTime(),
                1
            ));
            links.add(new SocialMediaLink
            (
                proPlayer.getId(),
                streamer.service(),
                streamer.service().getBaseUserUrl() + "/"
                    + streamer.nickname().toLowerCase(),
                SC2Pulse.offsetDateTime(),
                streamer.serviceUserId(),
                false
            ));
            links.add(new SocialMediaLink
            (
                proPlayer.getId(),
                SocialMedia.LIQUIPEDIA,
                SocialMedia.LIQUIPEDIA.getBaseUserUrl() + "/"
                    + streamer.nickname()
            ));
            if(streamer.accountId() != null) accounts.add
            (
                new ProPlayerAccount(proPlayer.getId(), streamer.accountId())
            );
        }
        socialMediaLinkDAO.merge(links);
        proPlayerAccountDAO.merge(accounts);
    }

    private void setupClanData(List<Long> charIds, Clan clan)
    {
        Set<ClanMember> cm = charIds
            .stream()
            .map(id->new ClanMember(id, clan.getId()))
            .collect(Collectors.toSet());
        clanMemberDAO.merge(cm);
        Set<ClanMemberEvent> cme = charIds.stream()
            .map(id->new ClanMemberEvent(
                id, clan.getId(), ClanMemberEvent.EventType.JOIN, SC2Pulse.offsetDateTime()))
            .collect(Collectors.toSet());
        clanMemberEventDAO.merge(cme);
    }

    public boolean isTopEntityInitialized()
    {
        return seasonDAO.find(Region.EU, SeasonGenerator.DEFAULT_SEASON_ID)
            .isPresent();
    }

}
