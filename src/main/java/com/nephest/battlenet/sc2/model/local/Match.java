// Copyright (C) 2020-2024 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.model.local;

import com.nephest.battlenet.sc2.model.BaseMatch;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.blizzard.BlizzardMatch;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.Objects;

/**
 * Different games can end at the same second on the same map. The
 * {@code discriminator} separates them. It is a game id if the match source
 * provides one, {@link #DEFAULT_DISCRIMINATOR} or a split index otherwise.
 */
public class Match
extends BaseMatch
implements java.io.Serializable
{

    private static final long serialVersionUID = 4L;

    public static final String DEFAULT_DISCRIMINATOR = "0";

    public static final Comparator<Match> NATURAL_ID_COMPARATOR =
        Comparator.comparing(Match::getDate)
            .thenComparing(Match::getType)
            .thenComparing(Match::getMapId)
            .thenComparing(Match::getRegion)
            .thenComparing(Match::getDiscriminator);

    private Long id;

    @NotNull
    private Integer mapId;

    @NotNull
    private Region region;

    @NotNull
    private OffsetDateTime updated = SC2Pulse.offsetDateTime();

    private Integer duration;

    @NotNull
    private String discriminator = DEFAULT_DISCRIMINATOR;

    public Match(){}

    public Match(Long id, @NotNull OffsetDateTime date, @NotNull MatchType type, @NotNull Integer mapId, @NotNull Region region)
    {
        super(date, type);
        this.id = id;
        this.mapId = mapId;
        this.region = region;
    }

    public Match
    (
        Long id,
        @NotNull OffsetDateTime date,
        @NotNull MatchType type,
        @NotNull Integer mapId,
        @NotNull Region region,
        Integer duration
    )
    {
        super(date, type);
        this.id = id;
        this.mapId = mapId;
        this.region = region;
        this.duration = duration;
    }

    public Match
    (
        Long id,
        @NotNull OffsetDateTime date,
        @NotNull MatchType type,
        @NotNull Integer mapId,
        @NotNull Region region,
        Integer duration,
        @NotNull String discriminator
    )
    {
        this(id, date, type, mapId, region, duration);
        this.discriminator = discriminator;
    }

    public static Match of(BlizzardMatch match, Integer mapId, Region region)
    {
        return new Match(null, match.getDate(), match.getType(), mapId, region);
    }

    @Override
    public boolean equals(Object o)
    {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        Match otherMatch = (Match) o;
        return getDate().isEqual(otherMatch.getDate())
            && getType() == otherMatch.getType()
            && getMapId().equals(otherMatch.getMapId())
            && getRegion() == otherMatch.getRegion()
            && getDiscriminator().equals(otherMatch.getDiscriminator());
    }

    @Override
    public int hashCode()
    {
        return Objects.hash
        (
            getDate().toEpochSecond(),
            getType(),
            getMapId(),
            getRegion(),
            getDiscriminator()
        );
    }

    @Override
    public String toString()
    {
        return String.format
        (
            "%s[%s %s %s %s %s]",
            Match.class.getSimpleName(),
            getDate(),
            getType(),
            getMapId(),
            getRegion(),
            getDiscriminator()
        );
    }

    public Long getId()
    {
        return id;
    }

    public void setId(Long id)
    {
        this.id = id;
    }

    public Integer getMapId()
    {
        return mapId;
    }

    public void setMapId(Integer mapId)
    {
        this.mapId = mapId;
    }

    public Region getRegion()
    {
        return region;
    }

    public void setRegion(Region region)
    {
        this.region = region;
    }

    public OffsetDateTime getUpdated()
    {
        return updated;
    }

    public void setUpdated(OffsetDateTime updated)
    {
        this.updated = updated;
    }

    public Integer getDuration()
    {
        return duration;
    }

    public void setDuration(Integer duration)
    {
        this.duration = duration;
    }

    public String getDiscriminator()
    {
        return discriminator;
    }

    public void setDiscriminator(String discriminator)
    {
        this.discriminator = discriminator;
    }

}
