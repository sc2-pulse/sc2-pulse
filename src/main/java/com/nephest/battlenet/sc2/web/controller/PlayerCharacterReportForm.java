// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import com.nephest.battlenet.sc2.model.local.Evidence;
import com.nephest.battlenet.sc2.model.local.PlayerCharacterReport;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.lang.Nullable;

/**
 * The report form: a new report of a character or new evidence of an existing
 * report.
 *
 * @param playerCharacterId the reported character
 * @param additionalPlayerCharacterId the other character of a two-character
 * report, e.g. LINK
 * @param type report type
 * @param evidence the reporter's evidence
 */
public record PlayerCharacterReportForm
(
    @NotNull Long playerCharacterId,
    @Nullable Long additionalPlayerCharacterId,
    @NotNull PlayerCharacterReport.PlayerCharacterReportType type,
    @NotBlank @Size(max = Evidence.MAX_LENGTH) String evidence
)
{}
