// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.linked;

import com.nephest.battlenet.sc2.discord.Discord;
import com.nephest.battlenet.sc2.model.discord.DiscordUser;
import com.nephest.battlenet.sc2.model.discord.dao.DiscordUserDAO;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Supplies linked Discord accounts. Exists only when Discord integration is
 * enabled.
 */
@Component @Discord
public class LinkedDiscordAccountSupplier
{

    private final DiscordUserDAO discordUserDAO;

    @Autowired
    public LinkedDiscordAccountSupplier(DiscordUserDAO discordUserDAO)
    {
        this.discordUserDAO = discordUserDAO;
    }

    public Optional<DiscordUser> getAccountByPulseAccountId(long pulseAccountId)
    {
        return discordUserDAO.findByAccountId(pulseAccountId, true);
    }

}
