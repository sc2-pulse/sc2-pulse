// Copyright (C) 2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service;

import com.nephest.battlenet.sc2.model.BaseMatch;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.local.Match;
import com.nephest.battlenet.sc2.model.local.MatchParticipant;
import com.nephest.battlenet.sc2.model.local.dao.MatchDAO;
import com.nephest.battlenet.sc2.model.local.dao.MatchParticipantDAO;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Saves matches of all match sources. Different games can end at the same
 * second on the same map, these matches form a group. A player can't be in
 * two games of the same group, so the match of a participant is resolved by
 * the following rules:
 * <ol>
 *     <li>A match with the same source game id is reused.</li>
 *     <li>A match that already has any of the participants is reused.</li>
 *     <li>A new match is created with the source game id, or with
 *     {@link Match#DEFAULT_DISCRIMINATOR} if there is none. Matches without
 *     source game ids share the default match, collisions are split later,
 *     see {@link MatchDAO#split1v1Collisions}.</li>
 * </ol>
 * Participants that were saved to other matches of the same group are moved
 * to the resolved match. Matches without participants are removed after that,
 * other matches that lost participants get their duration reset unless they
 * are resolved matches too.
 */
@Service
public class MatchMergeService
{

    /**
     * @param match match, its discriminator is ignored
     * @param sourceId game id of the match source, null if there is none.
     * It must not be numeric to not collide with the default and split
     * discriminators, use a source prefix.
     * @param decisionsByCharacterId known participants of the match
     */
    public record Entry
    (
        Match match,
        @Nullable String sourceId,
        Map<Long, BaseMatch.Decision> decisionsByCharacterId
    )
    {}

    private record GroupKey
    (
        Instant date,
        BaseMatch.MatchType type,
        Integer mapId,
        Region region
    )
    {

        public static GroupKey of(Match match)
        {
            return new GroupKey
            (
                match.getDate().toInstant(),
                match.getType(),
                match.getMapId(),
                match.getRegion()
            );
        }

    }

    private record Target(GroupKey groupKey, String discriminator)
    {}

    private record PendingMove
    (
        Long fromMatchId,
        Long playerCharacterId,
        Target target
    )
    {}

    private final MatchDAO matchDAO;
    private final MatchParticipantDAO matchParticipantDAO;

    @Autowired
    public MatchMergeService
    (
        MatchDAO matchDAO,
        MatchParticipantDAO matchParticipantDAO
    )
    {
        this.matchDAO = matchDAO;
        this.matchParticipantDAO = matchParticipantDAO;
    }

    /**
     * Natural id order of matches and participants prevents deadlocks. The
     * last entry wins if there are several decisions of the same participant.
     *
     * @param entries matches to save
     * @return saved matches with ids
     */
    @Transactional
    public Set<Match> merge(Collection<Entry> entries)
    {
        if(entries.isEmpty()) return Set.of();

        Map<GroupKey, Map<Long, Match>> matchesByCharacterIdByGroup =
            findMatchesByCharacterId(entries);
        Map<Target, Match> matchesByTarget = new HashMap<>();
        Map<Target, Map<Long, BaseMatch.Decision>> decisionsByTarget =
            new HashMap<>();
        Set<PendingMove> pendingMoves = new HashSet<>();
        for(Entry entry : entries)
        {
            GroupKey groupKey = GroupKey.of(entry.match());
            Map<Long, Match> matchesByCharacterId = matchesByCharacterIdByGroup
                .getOrDefault(groupKey, Map.of());
            String discriminator =
                resolveDiscriminator(entry, matchesByCharacterId);
            Target target = new Target(groupKey, discriminator);
            for(Long characterId : entry.decisionsByCharacterId().keySet())
            {
                Match existingMatch = matchesByCharacterId.get(characterId);
                if
                (
                    existingMatch != null
                        && !existingMatch.getDiscriminator()
                            .equals(discriminator)
                )
                    pendingMoves.add(new PendingMove(
                        existingMatch.getId(), characterId, target));
            }

            Match match = matchesByTarget.computeIfAbsent
            (
                target,
                t->copy(entry.match(), discriminator)
            );
            if(entry.match().getDuration() != null)
                match.setDuration(entry.match().getDuration());
            decisionsByTarget.computeIfAbsent(target, t->new HashMap<>())
                .putAll(entry.decisionsByCharacterId());
        }

        matchDAO.merge(matchesByTarget.values().stream()
            .sorted(Match.NATURAL_ID_COMPARATOR)
            .collect(Collectors.toCollection(LinkedHashSet::new)));
        //move existing rows to keep identification, rating changes, etc.
        matchParticipantDAO.move(pendingMoves.stream()
            .map(move->new MatchParticipantDAO.Move
            (
                move.fromMatchId(),
                move.playerCharacterId(),
                matchesByTarget.get(move.target()).getId()
            ))
            .sorted(Comparator.comparing(MatchParticipantDAO.Move::fromMatchId)
                .thenComparing(MatchParticipantDAO.Move::playerCharacterId))
            .collect(Collectors.toCollection(LinkedHashSet::new)));
        matchParticipantDAO.merge(decisionsByTarget.entrySet().stream()
            .flatMap(entry->entry.getValue().entrySet().stream()
                .map(decision->new MatchParticipant
                (
                    matchesByTarget.get(entry.getKey()).getId(),
                    decision.getKey(),
                    decision.getValue()
                )))
            .sorted(Comparator.comparing(MatchParticipant::getMatchId)
                .thenComparing(MatchParticipant::getPlayerCharacterId))
            .collect(Collectors.toCollection(LinkedHashSet::new)));
        Set<Long> fromMatchIds = pendingMoves.stream()
            .map(PendingMove::fromMatchId)
            .sorted()
            .collect(Collectors.toCollection(LinkedHashSet::new));
        Set<Long> targetMatchIds = matchesByTarget.values().stream()
            .map(Match::getId)
            .collect(Collectors.toSet());
        //the duration can be calculated from the moved participants
        matchDAO.resetDuration(fromMatchIds.stream()
            .filter(id->!targetMatchIds.contains(id))
            .collect(Collectors.toCollection(LinkedHashSet::new)));
        matchDAO.removeEmpty(fromMatchIds);
        return Set.copyOf(matchesByTarget.values());
    }

    private Map<GroupKey, Map<Long, Match>> findMatchesByCharacterId
    (
        Collection<Entry> entries
    )
    {
        Map<GroupKey, Map<Long, Match>> matchesByCharacterIdByGroup =
            new HashMap<>();
        matchDAO.findGroupParticipants(entries.stream()
            .map(Entry::match)
            .collect(Collectors.toSet()))
            .stream()
            .filter(participant->participant.playerCharacterId() != null)
            .forEach(participant->matchesByCharacterIdByGroup
                .computeIfAbsent
                (
                    GroupKey.of(participant.match()),
                    groupKey->new HashMap<>()
                )
                .put(participant.playerCharacterId(), participant.match()));
        return matchesByCharacterIdByGroup;
    }

    private static String resolveDiscriminator
    (
        Entry entry,
        Map<Long, Match> matchesByCharacterId
    )
    {
        if(entry.sourceId() != null) return entry.sourceId();

        return entry.decisionsByCharacterId().keySet().stream()
            .map(matchesByCharacterId::get)
            .filter(Objects::nonNull)
            .map(Match::getDiscriminator)
            .sorted()
            .findFirst()
            .orElse(Match.DEFAULT_DISCRIMINATOR);
    }

    private static Match copy(Match match, String discriminator)
    {
        return new Match
        (
            null,
            match.getDate(),
            match.getType(),
            match.getMapId(),
            match.getRegion(),
            match.getDuration(),
            discriminator
        );
    }

}
