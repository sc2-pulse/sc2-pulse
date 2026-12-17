// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service;

import com.nephest.battlenet.sc2.config.security.AccountUser;
import com.nephest.battlenet.sc2.config.security.SC2PulseAuthority;
import com.nephest.battlenet.sc2.model.discord.DiscordUser;
import com.nephest.battlenet.sc2.model.discord.dao.DiscordUserDAO;
import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.AccountDiscordUserDAO;
import com.nephest.battlenet.sc2.model.local.ladder.LadderDiscordUser;
import com.nephest.battlenet.sc2.model.local.ladder.common.CommonPersonalData;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderCharacterDAO;
import com.nephest.battlenet.sc2.service.AccountFollowingService;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * The signed-in account's data: {@code /api/my/common} and the page shell's
 * account block.
 */
@Service
public class CommonPersonalDataService
{

    private final AccountDAO accountDAO;
    private final LadderCharacterDAO ladderCharacterDAO;
    private final DiscordUserDAO discordUserDAO;
    private final AccountDiscordUserDAO accountDiscordUserDAO;
    private final AccountFollowingService accountFollowingService;

    @Autowired
    public CommonPersonalDataService
    (
        AccountDAO accountDAO,
        LadderCharacterDAO ladderCharacterDAO,
        DiscordUserDAO discordUserDAO,
        AccountDiscordUserDAO accountDiscordUserDAO,
        AccountFollowingService accountFollowingService
    )
    {
        this.accountDAO = accountDAO;
        this.ladderCharacterDAO = ladderCharacterDAO;
        this.discordUserDAO = discordUserDAO;
        this.accountDiscordUserDAO = accountDiscordUserDAO;
        this.accountFollowingService = accountFollowingService;
    }

    public CommonPersonalData getCommonPersonalData(AccountUser user)
    {
        long accountId = user.getAccount().getId();
        DiscordUser discordUser = discordUserDAO
            .findByAccountId(accountId, false)
            .orElse(null);
        return new CommonPersonalData
        (
            getAccount(user),
            user.getAuthorities().stream()
                .map(a->(SC2PulseAuthority) a)
                .collect(Collectors.toList()),
            ladderCharacterDAO
                .findLinkedDistinctCharactersByAccountId(accountId),
            accountFollowingService.getAccountFollowingList(accountId),
            ladderCharacterDAO.findDistinctCharactersByFollowing(accountId),
            discordUser == null
                ? null
                : new LadderDiscordUser
                (
                    discordUser,
                    accountDiscordUserDAO.findMeta(discordUser.getId())
                        .orElse(null)
                )
        );
    }

    public Account getAccount(AccountUser user)
    {
        /*
            Spring security nullifies battletags, fetching account by id until
            I figure out how to fix the issue
         */
        return accountDAO.findByIds(Set.of(user.getAccount().getId())).get(0);
    }

}
