// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.linked;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.nephest.battlenet.sc2.model.discord.DiscordUser;

/**
 * External accounts linked to a pulse account, keyed by
 * {@link com.nephest.battlenet.sc2.model.SocialMedia} name. Absent accounts
 * are omitted.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record LinkedExternalAccounts
(
    @JsonProperty("DISCORD") DiscordUser discord
)
{
}
