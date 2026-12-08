// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import com.nephest.battlenet.sc2.config.openapi.InternalApi;
import com.nephest.battlenet.sc2.web.service.linked.LinkedAccountService;
import com.nephest.battlenet.sc2.web.service.linked.LinkedExternalAccounts;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/*TODO
    This should be public once the underlying syntax is improved. The endpoint itself is not
    deprecated.
 */
@InternalApi
@RestController
@RequestMapping("/api/account")
public class AccountController
{

    @Autowired
    private LinkedAccountService linkedAccountService;

    @GetMapping("/{id}/linked/external/account")
    public LinkedExternalAccounts getLinkedExternalAccounts
    (
        @PathVariable("id") long accountId
    )
    {
        return linkedAccountService.getAccounts(accountId)
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

}
