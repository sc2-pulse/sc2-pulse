// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.model.local.inner;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

// Ranks and team counts are null where the history has no rank.
@JsonInclude(JsonInclude.Include.NON_NULL)
public record TypedTeamHistoryHistoryData
(
    @JsonProperty("TIMESTAMP") List<Long> timestamps,
    @JsonProperty("RATING") List<Integer> ratings,
    @JsonProperty("GAMES") List<Integer> games,
    @JsonProperty("GAMES_DELTA") List<Short> gameDeltas,
    @JsonProperty("WINS") List<Integer> wins,
    @JsonProperty("LEAGUE_TYPE") List<Integer> leagueTypes,
    @JsonProperty("TIER_TYPE") List<Integer> tierTypes,
    @JsonProperty("DIVISION_BATTLENET_ID") List<Long> divisionBattlenetIds,
    // null where the history point has no rank
    @JsonProperty("GLOBAL_RANK")
    @ArraySchema(schema = @Schema(nullable = true))
    List<Integer> globalRanks,
    @JsonProperty("REGION_RANK")
    @ArraySchema(schema = @Schema(nullable = true))
    List<Integer> regionRanks,
    @JsonProperty("LEAGUE_RANK")
    @ArraySchema(schema = @Schema(nullable = true))
    List<Integer> leagueRanks,
    @JsonProperty("GLOBAL_TEAM_COUNT")
    @ArraySchema(schema = @Schema(nullable = true))
    List<Integer> globalTeamCounts,
    @JsonProperty("REGION_TEAM_COUNT")
    @ArraySchema(schema = @Schema(nullable = true))
    List<Integer> regionTeamCunts,
    @JsonProperty("LEAGUE_TEAM_COUNT")
    @ArraySchema(schema = @Schema(nullable = true))
    List<Integer> leagueTeamCounts,
    @JsonProperty("SEASON") List<Integer> seasons,
    // bytes are documented as base64 strings by default
    @JsonProperty("SOURCE")
    @ArraySchema(schema = @Schema(type = "integer", format = "int32"))
    List<Byte> sources
)
implements TeamHistoryHistoryData
{

    @SuppressWarnings("unchecked")
    public static TypedTeamHistoryHistoryData from(RawTeamHistoryHistoryData raw)
    {
        return new TypedTeamHistoryHistoryData
        (
            (List<Long>) raw.data().get(TeamHistoryDAO.HistoryColumn.TIMESTAMP),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.RATING),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.GAMES),
            (List<Short>) raw.data().get(TeamHistoryDAO.HistoryColumn.GAMES_DELTA),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.WINS),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.LEAGUE_TYPE),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.TIER_TYPE),
            (List<Long>) raw.data().get(TeamHistoryDAO.HistoryColumn.DIVISION_BATTLENET_ID),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.GLOBAL_RANK),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.REGION_RANK),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.LEAGUE_RANK),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.GLOBAL_TEAM_COUNT),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.REGION_TEAM_COUNT),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.LEAGUE_TEAM_COUNT),
            (List<Integer>) raw.data().get(TeamHistoryDAO.HistoryColumn.SEASON),
            (List<Byte>) raw.data().get(TeamHistoryDAO.HistoryColumn.SOURCE)
        );
    }

}
