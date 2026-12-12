// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;


import com.nephest.battlenet.sc2.config.openapi.TeamLegacyUids;
import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.IdField;
import com.nephest.battlenet.sc2.model.IdProjection;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Race;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.model.local.inner.RawTeamHistoryStaticData;
import com.nephest.battlenet.sc2.model.local.inner.RawTeamHistorySummaryData;
import com.nephest.battlenet.sc2.model.local.inner.TeamHistory;
import com.nephest.battlenet.sc2.model.local.inner.TeamHistoryDAO;
import com.nephest.battlenet.sc2.model.local.inner.TeamHistorySummary;
import com.nephest.battlenet.sc2.model.local.inner.TeamLegacyUid;
import com.nephest.battlenet.sc2.model.local.ladder.LadderTeam;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderSearchDAO;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import com.nephest.battlenet.sc2.model.validation.AllowedField;
import com.nephest.battlenet.sc2.model.validation.CursorNavigableResult;
import com.nephest.battlenet.sc2.model.validation.UInt32EpochSeconds;
import com.nephest.battlenet.sc2.web.controller.group.TeamGroup;
import com.nephest.battlenet.sc2.web.controller.group.TeamGroupArgumentResolver;
import com.nephest.battlenet.sc2.web.service.WebServiceUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.KeysetScrollPosition;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@RestController
@RequestMapping("/api")
public class TeamController
{

    private static final Logger LOG = LoggerFactory.getLogger(TeamController.class);

    public static final int RECENT_TEAMS_LIMIT = 250;
    public static final int TEAMS_LIMIT = 250;
    public static final Duration RECENT_TEAMS_OFFSET = Duration.ofMinutes(60);
    public static final int HISTORY_TEAM_COUNT_MAX = 1200;
    public static final int LAST_TEAM_IN_GROUP_LEGACY_UID_COUNT_MAX = 100;

    @Autowired
    private LadderSearchDAO ladderSearchDAO;

    @Autowired
    private TeamHistoryDAO teamHistoryDAO;

    private static Optional<ResponseEntity<?>> getHistoryParametersError
    (
        OffsetDateTime from,
        OffsetDateTime to
    )
    {
        ResponseEntity<Object> result = null;
        if(from != null && to != null && !from.isBefore(to))
            result = ResponseEntity.of(ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "'from' parameter must be before 'to' parameter"))
                .build();

        return Optional.ofNullable(result);
    }

    @GetMapping(value = "/teams", params = "recent")
    public List<LadderTeam> getTeams
    (
        @Parameter(required = true, description = "Selects this operation")
        @RequestParam(value = "recent", defaultValue = "true") @AssertTrue
        boolean recent,
        @RequestParam("queue") QueueType queueType,
        @RequestParam("league") BaseLeague.LeagueType league,
        @RequestParam(value = "region", required = false) Region region,
        @RequestParam(value = "race", required = false) Race race,
        @RequestParam(value = "winsMin", required = false) @Valid @Min(0) Integer winsMin,
        @RequestParam(value = "winsMax", required = false)  @Valid @Min(0) Integer winsMax,
        @RequestParam(value = "ratingMin", required = false) @Valid @Min(0) Integer ratingMin,
        @RequestParam(value = "ratingMax", required = false) @Valid @Min(0) Integer ratingMax,
        @RequestParam(value = "limit", defaultValue = RECENT_TEAMS_LIMIT + "") @Valid @Min(1) @Max(RECENT_TEAMS_LIMIT) int limit
    )
    {
        return ladderSearchDAO.findRecentlyActiveTeams
        (
            queueType,
            league,
            SC2Pulse.offsetDateTime().minus(RECENT_TEAMS_OFFSET),
            winsMin, winsMax,
            ratingMin, ratingMax,
            race,
            region,
            limit
        );
    }

    @Operation(description = "**" + TEAMS_LIMIT + " complete(non-id) teams max**")
    @GetMapping("/teams") @TeamGroup
    public List<LadderTeam> getTeams
    (
        @TeamGroup Set<Long> teamIds,
        // Valid values are routed to getTeamIds, rejects the rest
        @Parameter(hidden = true)
        @RequestParam(value = "field", required = false)
        @AllowedField(IdField.NAME)
        String field
    )
    {
        if(teamIds.size() > TEAMS_LIMIT) throw new ResponseStatusException
        (
            HttpStatus.BAD_REQUEST,
            TEAMS_LIMIT + " complete teams max"
        );

        return ladderSearchDAO.findTeamsByIds(teamIds);
    }

    @GetMapping(value = "/teams", params = "field=" + IdField.NAME) @TeamGroup
    public List<IdProjection<Long>> getTeamIds
    (
        @TeamGroup Set<Long> teamIds
    )
    {
        return teamIds.stream().map(IdProjection::new).toList();
    }

    @Operation(description = "Returns last team from each `teamLegacyUid` set")
    @GetMapping(value = "/teams", params = "last")
    public List<LadderTeam> getLastTeams
    (
        @Parameter(required = true, description = "Selects this operation")
        @RequestParam(value = "last", defaultValue = "true") @AssertTrue
        boolean last,
        @RequestParam("teamLegacyUid")
        @TeamLegacyUids
        @Valid
        @Size(max = LAST_TEAM_IN_GROUP_LEGACY_UID_COUNT_MAX)
        Set<TeamLegacyUid> legacyUids
    )
    {
        return ladderSearchDAO.findLegacyTeams(legacyUids, false);
    }

    @Operation(summary = "Ladder")
    @GetMapping(value = "/teams", params = {"queue", "season"})
    public CursorNavigableResult<List<LadderTeam>> getLadders
    (
        @RequestParam("queue") QueueType queue,
        @RequestParam("teamType") TeamType teamType,
        @RequestParam("season") @Min(0) int season,
        @RequestParam(value = "region", defaultValue = "") Set<Region> regions,
        @RequestParam(value = "league", defaultValue = "") Set<BaseLeague.LeagueType> leagues,
        @RequestParam(value = "sort", defaultValue = "-rating")
        @AllowedField("rating") Sort sort,
        KeysetScrollPosition cursor
    )
    {
        return CursorNavigableResult.wrap
        (
            ladderSearchDAO.find
            (
                season,
                regions,
                leagues,
                queue,
                teamType,
                sort,
                cursor
            ),
            cursor.isInitial()
        );
    }

    // The body is streamed JSON produced by the DB, document its shape
    @ApiResponse
    (
        responseCode = "200",
        content = @Content
        (
            mediaType = MediaType.APPLICATION_JSON_VALUE,
            array = @ArraySchema
            (
                schema = @Schema(implementation = TeamHistory.class)
            )
        )
    )
    @GetMapping(path = "/team-histories", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<StreamingResponseBody> getHistories
    (
        @RequestParam("teamLegacyUid")
        @TeamLegacyUids
        @Valid
        @Size(min = 1, max = TeamGroupArgumentResolver.LEGACY_UIDS_MAX)
        Set<TeamLegacyUid> teamLegacyUIds,
        @RequestParam("history") Set<TeamHistoryDAO.HistoryColumn> historyColumns,
        @RequestParam(value = "from", required = false) @UInt32EpochSeconds OffsetDateTime from,
        @RequestParam(value = "to", required = false) @UInt32EpochSeconds OffsetDateTime to
    )
    {
        WebServiceUtil.throwException(getHistoryParametersError(from, to).orElse(null));

        StreamingResponseBody srb = os ->
        {
            try
            {
                teamHistoryDAO.findHistoryJson
                (
                    teamLegacyUIds,
                    from, to,
                    historyColumns,
                    is->is.transferTo(os)
                );
            }
            catch (Exception e)
            {
                LOG.error("Exception thrown during response streaming", e);
            }
        };
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_JSON)
            .body(srb);
    }

    @GetMapping("/team-history-summaries")
    public List<TeamHistorySummary<RawTeamHistoryStaticData, RawTeamHistorySummaryData>> getHistorySummaries
    (
        @RequestParam("teamLegacyUid")
        @TeamLegacyUids
        @Valid
        @Size(min = 1, max = TeamGroupArgumentResolver.LEGACY_UIDS_MAX)
        Set<TeamLegacyUid> teamLegacyUIds,
        @RequestParam("summary") Set<TeamHistoryDAO.SummaryColumn> summaryColumns,
        @RequestParam(value = "from", required = false) @UInt32EpochSeconds OffsetDateTime from,
        @RequestParam(value = "to", required = false) @UInt32EpochSeconds OffsetDateTime to
    )
    {
        WebServiceUtil.throwException(getHistoryParametersError(from , to).orElse(null));
        return teamHistoryDAO.findSummary
        (
            teamLegacyUIds,
            from,
            to,
            summaryColumns
        );
    }

}
