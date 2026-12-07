// Copyright (C) 2020-2024 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.model.local.dao;

import com.nephest.battlenet.sc2.model.BaseMatch;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.local.Match;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.convert.ConversionService;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class MatchDAO
extends StandardDAO
{

    public static final int UPDATED_TTL_DAYS = 30;
    public static final int TTL_DAYS = 90;
    public static final int DURATION_MAX = 5400;
    public static final int DURATION_OFFSET =
        15 //search
        + 5 //ready + countdown
        + 10 //loading
        + 3 //countdown
        + 5 //loading end screen
        + 5 //looking at stats
        ;
    public static final List<BaseMatch.MatchType> DEFAULT_DURATION_MATCH_TYPES = List.of
    (
        BaseMatch.MatchType._1V1
    );

    public static final String STD_SELECT =
        "match.id AS \"match.id\", "
        + "match.date AS \"match.date\", "
        + "match.type AS \"match.type\", "
        + "match.map_id AS \"match.map_id\", "
        + "match.region AS \"match.region\", "
        + "match.updated AS \"match.updated\", "
        + "match.duration AS \"match.duration\", "
        + "match.discriminator AS \"match.discriminator\" ";
    /**
     * Requires the {@code regions} array parameter, an empty array matches all
     * regions.
     */
    public static final String MATCH_REGION_FILTER =
        "AND "
        + "( "
            + "array_length(:regions::smallint[], 1) IS NULL "
            + "OR match.region = ANY(:regions::smallint[]) "
        + ") ";
    private static final String MERGE_QUERY =
        "WITH "
        + "vals AS (VALUES :matchUids), "
        + "updated AS "
        + "("
            + "UPDATE match "
            + "SET updated = NOW(), "
            + "duration = COALESCE(v.duration::smallint, match.duration) "
            + "FROM vals v "
                + "(date, type, map_id, region, discriminator, duration) "
            + "WHERE match.date = v.date "
            + "AND match.type = v.type "
            + "AND match.map_id = v.map_id "
            + "AND match.region = v.region "
            + "AND match.discriminator = v.discriminator "
            + "RETURNING " + STD_SELECT
        + "), "
        + "missing AS "
        + "("
            + "SELECT v.date, v.type, v.map_id, v.region, v.discriminator, "
            + "v.duration::smallint "
            + "FROM vals v "
                + "(date, type, map_id, region, discriminator, duration) "
            + "LEFT JOIN updated ON v.date = updated.\"match.date\"  "
            + "AND v.type = updated.\"match.type\" "
            + "AND v.map_id = updated.\"match.map_id\" "
            + "AND v.region = updated.\"match.region\" "
            + "AND v.discriminator = updated.\"match.discriminator\" "
            + "WHERE updated.\"match.id\" IS NULL "
        + "), "
        + "inserted AS "
        + "("
            + "INSERT INTO match "
            + "(date, type, map_id, region, discriminator, duration) "
            + "SELECT * FROM missing "
            + "ON CONFLICT(date, type, map_id, region, discriminator) "
            + "DO UPDATE "
            + "SET updated = NOW(), "
            + "duration = COALESCE(excluded.duration, match.duration) "
            + "RETURNING " + STD_SELECT
        + ") "
        + "SELECT * FROM updated "
        + "UNION "
        + "SELECT * FROM inserted";
    
    private static final String CREATE_DURATION_DATASET_QUERY =
        "CREATE TEMPORARY TABLE tmp_match_participant_date "
        + "( "
            + "player_character_id BIGINT NOT NULL, "
            + "date TIMESTAMP WITH TIME ZONE NOT NULL "
        + ") ON COMMIT DROP; "
        + "CREATE INDEX ix_tmp_match_participant_date_player_character_id_date ON tmp_match_participant_date(player_character_id, date); "

        + "WITH "
        + "character_filter AS "
        + "("
            + "SELECT DISTINCT(player_character_id) "
            + "FROM match "
            + "INNER JOIN match_participant ON match.id = match_participant.match_id "
            + "WHERE match.date >= :fromHistory "
            + "AND type IN (:types) "
            + MATCH_REGION_FILTER
        + ") "
        + "INSERT INTO tmp_match_participant_date(player_character_id, date) "
        + "SELECT player_character_id, date "
        + "FROM match "
        + "INNER JOIN match_participant ON match.id = match_participant.match_id "
        + "INNER JOIN character_filter USING(player_character_id) "
        + "WHERE match.date >= :fromHistory;";

    private static final String UPDATE_DURATION_QUERY =
        "WITH "
        + "match_duration AS "
        + "( "
            + "SELECT id, EXTRACT(EPOCH FROM (match.date - MAX(prev_match.date))) - " + DURATION_OFFSET + " AS duration "
            + "FROM match "
            + "INNER JOIN match_participant ON match.id = match_participant.match_id "
            + "JOIN LATERAL "
            + "( "
                + "SELECT tmp_match_participant_date.date "
                + "FROM tmp_match_participant_date "
                + "WHERE tmp_match_participant_date.player_character_id = match_participant.player_character_id "
                + "AND tmp_match_participant_date.date >= match.date - INTERVAL '" + DURATION_MAX + " seconds' "
                + "AND tmp_match_participant_date.date < match.date "
                + "ORDER BY tmp_match_participant_date.date DESC "
                + "LIMIT 1 "
            + ") prev_match ON true "
            + "WHERE match.date >= :from "
            + "AND match.type IN(:types) "
            + MATCH_REGION_FILTER
            + "GROUP BY match.id "
        + ") "
        + "UPDATE match "
        + "SET duration = match_duration.duration "
        + "FROM match_duration "
        + "WHERE match.id = match_duration.id "
        + "AND match_duration.duration > 0 "
        + "AND (match.duration IS NULL OR match.duration > match_duration.duration)";

    private static final String REMOVE_EXPIRED_QUERY = "DELETE FROM match WHERE date < :toDate OR updated < :toUpdated";

    private static final String FIND_GROUP_PARTICIPANTS_QUERY =
        "SELECT " + STD_SELECT + ", "
        + "match_participant.player_character_id "
            + "AS \"match_participant.player_character_id\" "
        + "FROM (VALUES :groups) v (date, type, map_id, region) "
        + "INNER JOIN match ON match.date = v.date "
            + "AND match.type = v.type "
            + "AND match.map_id = v.map_id "
            + "AND match.region = v.region "
        + "LEFT JOIN match_participant "
            + "ON match.id = match_participant.match_id";

    private static final String REMOVE_EMPTY_QUERY =
        """
        DELETE FROM match
        WHERE id IN(:ids)
        AND NOT EXISTS
        (
            SELECT 1
            FROM match_participant
            WHERE match_participant.match_id = match.id
        )
        """;

    private static final String RESET_DURATION_QUERY =
        """
        UPDATE match
        SET duration = NULL
        WHERE id IN(:ids)
        """;

    /*
        Matchmaking pairs players with similar ratings, while collided games
        are usually far apart. The pairing is resolved only if it fits a
        normal rating gap and the other pairing doesn't.
     */
    private static final String SPLIT_1V1_QUERY =
        """
        WITH
        collided AS
        (
            SELECT match.id, match.date, match.type, match.map_id, match.region
            FROM match
            INNER JOIN match_participant
                ON match.id = match_participant.match_id
            WHERE match.type = :matchType
            AND match.discriminator = :defaultDiscriminator
            AND match.date >= :from
            %1$s
            GROUP BY match.id
            HAVING COUNT(*) = 4
            AND COUNT(*) FILTER (WHERE match_participant.decision = :win) = 2
            AND COUNT(*) FILTER (WHERE match_participant.decision = :loss) = 2
        ),
        participant AS
        (
            SELECT match_participant.match_id,
            match_participant.player_character_id,
            match_participant.decision,
            team_state.rating,
            ROW_NUMBER() OVER
            (
                PARTITION BY match_participant.match_id,
                    match_participant.decision
                ORDER BY match_participant.player_character_id
            ) AS n
            FROM collided
            INNER JOIN match_participant
                ON collided.id = match_participant.match_id
            LEFT JOIN team_state
                ON match_participant.team_id = team_state.team_id
                AND match_participant.team_state_timestamp
                    = team_state.timestamp
        ),
        pairing AS
        (
            SELECT winner_1.match_id,
            winner_2.player_character_id AS moved_winner_id,
            loser_1.player_character_id AS loser_1_id,
            loser_2.player_character_id AS loser_2_id,
            GREATEST
            (
                ABS(winner_1.rating - loser_1.rating),
                ABS(winner_2.rating - loser_2.rating)
            ) AS straight_gap,
            GREATEST
            (
                ABS(winner_1.rating - loser_2.rating),
                ABS(winner_2.rating - loser_1.rating)
            ) AS crossed_gap
            FROM participant winner_1
            INNER JOIN participant winner_2
                ON winner_1.match_id = winner_2.match_id
                AND winner_2.decision = :win
                AND winner_2.n = 2
            INNER JOIN participant loser_1
                ON winner_1.match_id = loser_1.match_id
                AND loser_1.decision = :loss
                AND loser_1.n = 1
            INNER JOIN participant loser_2
                ON winner_1.match_id = loser_2.match_id
                AND loser_2.decision = :loss
                AND loser_2.n = 2
            WHERE winner_1.decision = :win
            AND winner_1.n = 1
            --GREATEST and LEAST ignore nulls
            AND winner_1.rating IS NOT NULL
            AND winner_2.rating IS NOT NULL
            AND loser_1.rating IS NOT NULL
            AND loser_2.rating IS NOT NULL
        ),
        split AS
        (
            SELECT pairing.match_id,
            pairing.moved_winner_id,
            CASE
                WHEN pairing.straight_gap < pairing.crossed_gap
                    THEN pairing.loser_2_id
                ELSE pairing.loser_1_id
            END AS moved_loser_id,
            collided.date, collided.type, collided.map_id, collided.region,
            (
                SELECT COALESCE(MAX(group_match.discriminator::integer), 0) + 1
                FROM match group_match
                WHERE group_match.date = collided.date
                AND group_match.type = collided.type
                AND group_match.map_id = collided.map_id
                AND group_match.region = collided.region
                AND group_match.discriminator ~ '^[0-9]{1,4}$'
            )::text AS discriminator
            FROM pairing
            INNER JOIN collided ON pairing.match_id = collided.id
            WHERE LEAST(pairing.straight_gap, pairing.crossed_gap)
                <= :maxRatingGap
            AND GREATEST(pairing.straight_gap, pairing.crossed_gap)
                > :maxRatingGap
        ),
        inserted AS
        (
            INSERT INTO match(date, type, map_id, region, discriminator)
            SELECT date, type, map_id, region, discriminator
            FROM split
            RETURNING id, date, type, map_id, region
        ),
        moved AS
        (
            UPDATE match_participant
            SET match_id = inserted.id
            FROM split
            INNER JOIN inserted ON split.date = inserted.date
                AND split.type = inserted.type
                AND split.map_id = inserted.map_id
                AND split.region = inserted.region
            WHERE match_participant.match_id = split.match_id
            AND match_participant.player_character_id
                IN(split.moved_winner_id, split.moved_loser_id)
            RETURNING 1
        ),
        reset AS
        (
            UPDATE match
            SET duration = NULL
            FROM split
            WHERE match.id = split.match_id
            RETURNING 1
        )
        SELECT COUNT(*) FROM split
        """.formatted(MATCH_REGION_FILTER);

    public static final String PRO_MATCH_FILTER_TEMPLATE =
        "WITH pro_filter AS "
        + "( "
            + "SELECT DISTINCT(player_character.id) "
            + "FROM player_character "
            + "INNER JOIN account ON player_character.account_id = account.id "
            + "INNER JOIN pro_player_account ON account.id = pro_player_account.account_id "
            + "INNER JOIN pro_player ON pro_player_account.pro_player_id = pro_player.id "
        + "), "
        + "pro_match_filter AS "
        + "( "
            + "SELECT DISTINCT(match.id) "
            + "FROM pro_filter "
            + "INNER JOIN match_participant ON pro_filter.id = match_participant.player_character_id "
            + "INNER JOIN match ON match_participant.match_id = match.id "
            + "%1$s"
        + ") ";

    private static final String UPDATE_TWITCH_VOD_STATS =
        "WITH pro_match_filter AS "
        + "( "
            + "SELECT DISTINCT(match_id) "
            + "FROM match_participant "
            + "INNER JOIN match ON match_participant.match_id = match.id "
            + "WHERE twitch_video_id IS NOT NULL "
            + "AND match.date > :from "
        + "), "
        + "match_filter AS "
        + "( "
            + "SELECT "
            + "match_participant.match_id AS id, "
            + "MIN(substring(team.legacy_id::text from char_length(team.legacy_id::text))::smallint)::text "
            + "|| "
            + "MAX(substring(team.legacy_id::text from char_length(team.legacy_id::text))::smallint)::text "
            + "AS race, "
            + "MAX(team_state.rating) AS rating_max, "
            + "MIN(team_state.rating) AS rating_min, "
            + "bool_and(twitch_user.sub_only_vod) AS sub_only_vod "
            + "FROM pro_match_filter "
            + "INNER JOIN match_participant USING(match_id) "
            + "INNER JOIN team ON match_participant.team_id = team.id "
            + "INNER JOIN team_state ON match_participant.team_id = team_state.team_id "
            + "AND match_participant.team_state_timestamp = team_state.timestamp "
            + "LEFT JOIN twitch_video ON match_participant.twitch_video_id = twitch_video.id "
            + "LEFT JOIN twitch_user ON twitch_video.twitch_user_id = twitch_user.id "
            + "GROUP BY match_participant.match_id "
            + "HAVING COUNT(*) = 2 "
        + "), "
        + "pov_filter AS " 
        + "( "
            + "SELECT match_participant.match_id AS id, "
            + "string_agg(substring(team.legacy_id::text from char_length(team.legacy_id::text)), '') AS race_vod "
            + "FROM match_filter "
            + "INNER JOIN match_participant ON match_filter.id = match_participant.match_id "
            + "INNER JOIN team ON match_participant.team_id = team.id "
            + "WHERE match_participant.twitch_video_id IS NOT NULL "
            + "GROUP BY match_participant.match_id " 
        + ") "
        + "UPDATE match "
        + "SET vod = true, "
        + "race_vod = pov_filter.race_vod, "
        + "race = match_filter.race, "
        + "rating_max = match_filter.rating_max, "
        + "rating_min = match_filter.rating_min, "
        + "sub_only_vod = match_filter.sub_only_vod "
        + "FROM match_filter "
        + "INNER JOIN pov_filter USING(id) "
        + "WHERE match.id = match_filter.id";

    /**
     * The max rating gap of a normal 1v1 match, p99 of the live data.
     */
    public static final int SPLIT_MAX_RATING_GAP = 630;

    /**
     * @param match match of a group, see {@link #findGroupParticipants(Set)}
     * @param playerCharacterId participant, null if the match has none
     */
    public record GroupParticipant(Match match, Long playerCharacterId)
    {}

    private static RowMapper<Match> STD_ROW_MAPPER;
    private final ConversionService conversionService;

    @Autowired
    public MatchDAO
    (
        @Qualifier("sc2StatsNamedTemplate") NamedParameterJdbcTemplate template,
        @Qualifier("sc2StatsConversionService") ConversionService conversionService
    )
    {
        super(template, "match", "30 DAYS");
        this.conversionService = conversionService;
        initMappers(conversionService);
    }

    @Override
    public int removeExpired()
    {
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("toDate", SC2Pulse.offsetDateTime().minusDays(TTL_DAYS))
            .addValue("toUpdated", SC2Pulse.offsetDateTime().minusDays(UPDATED_TTL_DAYS));
        return getTemplate().update(REMOVE_EXPIRED_QUERY, params);
    }

    private static void initMappers(ConversionService conversionService)
    {
        if(STD_ROW_MAPPER == null) STD_ROW_MAPPER = (rs, i)->
        {
            Match match = new Match
            (
                rs.getLong("match.id"),
                rs.getObject("match.date", OffsetDateTime.class),
                conversionService.convert(rs.getInt("match.type"), BaseMatch.MatchType.class),
                rs.getInt("match.map_id"),
                conversionService.convert(rs.getInt("match.region"), Region.class),
                DAOUtils.getInteger(rs, "match.duration"),
                rs.getString("match.discriminator")
            );
            match.setUpdated(rs.getObject("match.updated", OffsetDateTime.class));
            return match;
        };
    }

    public static RowMapper<Match> getStdRowMapper()
    {
        return STD_ROW_MAPPER;
    }

    private MapSqlParameterSource createParameterSource(Match match)
    {
        return new MapSqlParameterSource()
            .addValue("date", match.getDate())
            .addValue("type", conversionService.convert(match.getType(), Integer.class))
            .addValue("mapId", match.getMapId())
            .addValue("region", conversionService.convert(match.getRegion(), Integer.class))
            .addValue("updated", match.getUpdated());
    }

    /**
     * Null durations don't overwrite existing durations.
     *
     * @param matches matches to merge
     * @return matches with ids
     */
    public Set<Match> merge(Set<Match> matches)
    {
        if(matches.isEmpty()) return matches;

        List<Object[]> matchUids = matches.stream()
            .map(match->new Object[]{
                match.getDate(),
                conversionService.convert(match.getType(), Integer.class),
                match.getMapId(),
                conversionService.convert(match.getRegion(), Integer.class),
                match.getDiscriminator(),
                match.getDuration()
            })
            .collect(Collectors.toList());
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("matchUids", matchUids);

        List<Match> mergedMatches = getTemplate().query(MERGE_QUERY, params, getStdRowMapper());

        return DAOUtils.updateOriginals(matches, mergedMatches, (o, m)->o.setId(m.getId()));
    }

    /**
     * A group is all matches that share the date, type, map, and region.
     * Discriminators of the groups are ignored.
     *
     * @param groups matches that identify the groups
     * @return all matches of the groups with their participants, one entry per
     * participant
     */
    public List<GroupParticipant> findGroupParticipants(Set<Match> groups)
    {
        if(groups.isEmpty()) return List.of();

        //lists have value equality, the same instant must have the same offset
        List<Object[]> groupData = groups.stream()
            .map(match->List.<Object>of(
                match.getDate().withOffsetSameInstant(ZoneOffset.UTC),
                conversionService.convert(match.getType(), Integer.class),
                match.getMapId(),
                conversionService.convert(match.getRegion(), Integer.class)
            ))
            .distinct()
            .map(List::toArray)
            .collect(Collectors.toList());
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("groups", groupData);
        return getTemplate().query
        (
            FIND_GROUP_PARTICIPANTS_QUERY,
            params,
            (rs, i)->new GroupParticipant
            (
                getStdRowMapper().mapRow(rs, i),
                DAOUtils.getLong(rs, "match_participant.player_character_id")
            )
        );
    }

    /**
     * @param ids match ids
     * @return number of removed matches, only matches without participants
     * are removed
     */
    public int removeEmpty(Set<Long> ids)
    {
        if(ids.isEmpty()) return 0;

        return getTemplate().update
        (
            REMOVE_EMPTY_QUERY,
            new MapSqlParameterSource("ids", ids)
        );
    }

    /**
     * @param ids match ids
     * @return number of matches whose duration was reset
     */
    public int resetDuration(Set<Long> ids)
    {
        if(ids.isEmpty()) return 0;

        return getTemplate().update
        (
            RESET_DURATION_QUERY,
            new MapSqlParameterSource("ids", ids)
        );
    }

    /**
     * Splits collided 1v1 matches with the default discriminator. Only
     * collisions of 2 winners and 2 losers with identified participants are
     * split, see {@link #SPLIT_MAX_RATING_GAP}. Durations of split matches are
     * reset.
     *
     * @param from min match date
     * @param regions match regions, all regions if it's empty
     * @return number of split matches
     */
    public int split1v1Collisions(OffsetDateTime from, Set<Region> regions)
    {
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("from", from)
            .addValue("regions", DAOUtils.toIds(regions, conversionService))
            .addValue("matchType", conversionService
                .convert(BaseMatch.MatchType._1V1, Integer.class))
            .addValue("defaultDiscriminator", Match.DEFAULT_DISCRIMINATOR)
            .addValue("win", conversionService
                .convert(BaseMatch.Decision.WIN, Integer.class))
            .addValue("loss", conversionService
                .convert(BaseMatch.Decision.LOSS, Integer.class))
            .addValue("maxRatingGap", SPLIT_MAX_RATING_GAP);
        return getTemplate()
            .query(SPLIT_1V1_QUERY, params, DAOUtils.INT_EXTRACTOR);
    }

    @Transactional
    public int updateDuration
    (
        OffsetDateTime from,
        List<BaseMatch.MatchType> types,
        Set<Region> regions
    )
    {
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("from", from)
            .addValue("regions", DAOUtils.toIds(regions, conversionService))
            .addValue("fromHistory", from.minusSeconds(DURATION_MAX))
            .addValue("types", types.stream()
                .map(t->conversionService.convert(t, Integer.class))
                .collect(Collectors.toList()));

        getTemplate().update(CREATE_DURATION_DATASET_QUERY, params);
        return getTemplate().update(UPDATE_DURATION_QUERY, params);
    }

    @Transactional
    public int updateDuration(OffsetDateTime from)
    {
        return updateDuration(from, Set.of());
    }

    /**
     * @param from min match date
     * @param regions match regions, all regions if it's empty
     * @return number of updated matches
     */
    @Transactional
    public int updateDuration(OffsetDateTime from, Set<Region> regions)
    {
        return updateDuration(from, DEFAULT_DURATION_MATCH_TYPES, regions);
    }

    public int updateTwitchVodStats(OffsetDateTime from)
    {
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("from", from);
        return getTemplate().update(UPDATE_TWITCH_VOD_STATS, params);
    }

}
