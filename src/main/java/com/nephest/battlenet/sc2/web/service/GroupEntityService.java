// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service;

import com.nephest.battlenet.sc2.model.PlayerCharacterNaturalId;
import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.Clan;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.dao.PlayerCharacterDAO;
import com.nephest.battlenet.sc2.model.local.inner.Group;
import com.nephest.battlenet.sc2.model.local.ladder.LadderDistinctCharacter;
import com.nephest.battlenet.sc2.model.local.ladder.LadderProPlayer;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderCharacterDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderProPlayerDAO;
import com.nephest.battlenet.sc2.web.controller.MiscController;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;

/**
 * The entities of a group ({@code /api/entities}, the group view's title).
 */
@Service
public class GroupEntityService
{

    private final PlayerCharacterDAO playerCharacterDAO;
    private final AccountDAO accountDAO;
    private final ClanDAO clanDAO;
    private final LadderProPlayerDAO ladderProPlayerDAO;
    private final LadderCharacterDAO ladderCharacterDAO;

    public GroupEntityService
    (
        PlayerCharacterDAO playerCharacterDAO,
        AccountDAO accountDAO,
        ClanDAO clanDAO,
        LadderProPlayerDAO ladderProPlayerDAO,
        LadderCharacterDAO ladderCharacterDAO
    )
    {
        this.playerCharacterDAO = playerCharacterDAO;
        this.accountDAO = accountDAO;
        this.clanDAO = clanDAO;
        this.ladderProPlayerDAO = ladderProPlayerDAO;
        this.ladderCharacterDAO = ladderCharacterDAO;
    }

    /**
     * Ids must be valid group ids
     * ({@code CharacterGroupArgumentResolver.checkIds}).
     */
    public Group find
    (
        Set<Long> characterIds,
        Set<Integer> clanIds,
        Set<Long> proPlayerIds,
        Set<Long> accountIds,
        Set<PlayerCharacterNaturalId> toonHandles
    )
    {
        List<LadderDistinctCharacter> characters = ladderCharacterDAO
            .findDistinctCharactersByCharacterIds
            (
                Stream.of
                (
                    characterIds,
                    playerCharacterDAO.findIdsByNaturalIds(toonHandles)
                )
                    .flatMap(Collection::stream)
                    .collect(Collectors.toSet())
            );
        List<Clan> clans = clanDAO.findByIds(clanIds);
        if(!clans.isEmpty()) clans.sort(MiscController.CLAN_COMPARATOR);
        List<LadderProPlayer> proPlayers = ladderProPlayerDAO
            .findByIds(proPlayerIds);
        List<Account> accounts = accountDAO.findByIds(accountIds);
        if(!accounts.isEmpty()) accounts.sort(Account.NATURAL_ID_COMPARATOR);
        return new Group(characters, clans, proPlayers, accounts);
    }

}
