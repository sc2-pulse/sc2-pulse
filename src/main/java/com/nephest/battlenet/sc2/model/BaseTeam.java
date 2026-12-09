// Copyright (C) 2020-2025 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.model;

import com.nephest.battlenet.sc2.model.validation.Games;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import java.io.Serializable;

@Games(max = Short.MAX_VALUE)
public class BaseTeam
implements Serializable
{

    private static final long serialVersionUID = 2L;

    public static final int MAX_RATING = 10000;

    @NotNull
    private Long rating;

    @NotNull
    private Integer wins;

    @NotNull
    private Integer losses;

    @NotNull
    private Integer ties;

    // Constrained for writes, but absent in responses of partial teams.
    @NotNull
    @Schema(requiredMode = Schema.RequiredMode.NOT_REQUIRED)
    private Integer points;

    public BaseTeam(){}

    public BaseTeam(Long rating, Integer wins, Integer losses, Integer ties, Integer points)
    {
        setRating(rating);
        this.wins = wins;
        this.losses = losses;
        this.ties = ties;
        this.points = points;
    }

    public void setRating(Long rating)
    {
        this.rating = rating;
    }

    public Long getRating()
    {
        return rating;
    }

    public void setWins(Integer wins)
    {
        this.wins = wins;
    }

    public Integer getWins()
    {
        return wins;
    }

    public void setLosses(Integer losses)
    {
        this.losses = losses;
    }

    public Integer getLosses()
    {
        return losses;
    }

    public void setTies(Integer ties)
    {
        this.ties = ties;
    }

    public Integer getTies()
    {
        return ties;
    }

    public void setPoints(Integer points)
    {
        this.points = points;
    }

    public Integer getPoints()
    {
        return points;
    }

}
