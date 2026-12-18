// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import jakarta.validation.constraints.NotBlank;

/**
 * The pro player import form.
 *
 * @param url the player's Aligulac profile URL
 */
public record ProPlayerImportForm(@NotBlank String url)
{}
