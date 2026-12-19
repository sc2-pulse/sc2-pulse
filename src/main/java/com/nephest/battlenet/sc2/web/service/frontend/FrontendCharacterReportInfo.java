// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * The moderators' reports tab's server values.
 *
 * @param requiredVotes votes an evidence needs
 * @param nextUpdate when reports are updated next
 * @param modTags BattleTags of the moderators
 */
public record FrontendCharacterReportInfo
(
    int requiredVotes,
    OffsetDateTime nextUpdate,
    List<String> modTags
)
{}
