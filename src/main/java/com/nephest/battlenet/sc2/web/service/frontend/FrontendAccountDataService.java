// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.config.security.AccountUser;
import com.nephest.battlenet.sc2.web.service.CommonPersonalDataService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

/**
 * The signed-in account's data ({@code /api/my/common}) for the page shell,
 * so pages that need it don't request it on load. Rendered as a JSON block,
 * see {@code layout/base.html}.
 */
@Service
public class FrontendAccountDataService
{

    /** Model attribute of the JSON block, null if there is nothing to embed. */
    public static final String MODEL_ATTRIBUTE = "accountDataJson";

    private final CommonPersonalDataService commonPersonalDataService;
    private final ObjectMapper objectMapper;

    @Autowired
    public FrontendAccountDataService
    (
        CommonPersonalDataService commonPersonalDataService,
        ObjectMapper objectMapper
    )
    {
        this.commonPersonalDataService = commonPersonalDataService;
        this.objectMapper = objectMapper;
    }

    /**
     * @return the signed-in account's data as JSON that is safe to embed in a
     * {@code script} element, null if the request isn't signed in with an
     * account
     */
    @Nullable
    public String getAccountDataJson()
    throws JsonProcessingException
    {
        Authentication authentication =
            FrontendRuntimeConfigService.getUserAuthentication();
        if(authentication == null
            || !(authentication.getPrincipal() instanceof AccountUser user))
            return null;

        return FrontendRuntimeConfigService.toEmbeddableJson
        (
            objectMapper,
            commonPersonalDataService.getCommonPersonalData(user)
        );
    }

}
