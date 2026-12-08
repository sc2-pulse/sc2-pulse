// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.linked;

import com.nephest.battlenet.sc2.model.discord.DiscordUser;
import java.util.Optional;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class LinkedAccountService
{

    private final ObjectProvider<LinkedDiscordAccountSupplier> discordSupplier;

    @Autowired
    public LinkedAccountService
    (
        ObjectProvider<LinkedDiscordAccountSupplier> discordSupplier
    )
    {
        this.discordSupplier = discordSupplier;
    }

    /**
     * @param pulseAccountId pulse account id
     * @return linked external accounts, or empty if there are none
     */
    public Optional<LinkedExternalAccounts> getAccounts(long pulseAccountId)
    {
        DiscordUser discord = Optional
            .ofNullable(discordSupplier.getIfAvailable())
            .flatMap
            (
                supplier->supplier.getAccountByPulseAccountId(pulseAccountId)
            )
            .orElse(null);
        return discord == null
            ? Optional.empty()
            : Optional.of(new LinkedExternalAccounts(discord));
    }

}
