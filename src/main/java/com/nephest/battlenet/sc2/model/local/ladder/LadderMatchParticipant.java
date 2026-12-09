// Copyright (C) 2020-2024 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.model.local.ladder;

import com.nephest.battlenet.sc2.model.local.MatchParticipant;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

public class LadderMatchParticipant
{

    @NotNull
    private final MatchParticipant participant;

    // Null when the participant's team is unknown.
    @NotNull
    @Schema(requiredMode = Schema.RequiredMode.NOT_REQUIRED)
    private final LadderTeam team;

    @NotNull
    @Schema(requiredMode = Schema.RequiredMode.NOT_REQUIRED)
    private final LadderTeamState teamState;

    private final String twitchVodUrl;
    private final Boolean subOnlyTwitchVod;

    public LadderMatchParticipant
    (
        MatchParticipant participant,
        LadderTeam team,
        LadderTeamState teamState,
        String twitchVodUrl,
        Boolean subOnlyTwitchVod
    )
    {
        this.participant = participant;
        this.team = team;
        this.teamState = teamState;
        this.twitchVodUrl = twitchVodUrl;
        this.subOnlyTwitchVod = subOnlyTwitchVod;
    }

    public MatchParticipant getParticipant()
    {
        return participant;
    }

    public LadderTeam getTeam()
    {
        return team;
    }

    public LadderTeamState getTeamState()
    {
        return teamState;
    }

    public String getTwitchVodUrl()
    {
        return twitchVodUrl;
    }

    public Boolean getSubOnlyTwitchVod()
    {
        return subOnlyTwitchVod;
    }

}
