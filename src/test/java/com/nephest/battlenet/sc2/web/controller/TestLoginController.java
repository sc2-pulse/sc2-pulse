// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import com.nephest.battlenet.sc2.config.security.AccountSecurityContextFactory;
import com.nephest.battlenet.sc2.config.security.WithBlizzardMockUser;
import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.AccountRoleDAO;
import io.swagger.v3.oas.annotations.Hidden;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Signs the browser in as an existing account without the Blizzard OAuth2
 * flow, for browser tests (e.g. {@code GeneralSeleniumIT}). The session gets
 * the authentication a real login creates: the account and its DB roles in a
 * Blizzard OIDC principal. Test sources only, never packaged.
 */
@Hidden
@RestController
@RequestMapping("/test")
public class TestLoginController
{

    private final AccountDAO accountDAO;
    private final AccountRoleDAO accountRoleDAO;
    private final SessionRegistry sessionRegistry;
    private final HttpSessionSecurityContextRepository securityContextRepository
        = new HttpSessionSecurityContextRepository();

    public TestLoginController
    (
        AccountDAO accountDAO,
        AccountRoleDAO accountRoleDAO,
        SessionRegistry sessionRegistry
    )
    {
        this.accountDAO = accountDAO;
        this.accountRoleDAO = accountRoleDAO;
        this.sessionRegistry = sessionRegistry;
    }

    @GetMapping("/login")
    public String login
    (
        @RequestParam("accountId") long accountId,
        HttpServletRequest request,
        HttpServletResponse response
    )
    {
        Account account = accountDAO.findByIds(Set.of(accountId)).stream()
            .findAny()
            .orElseThrow(()->new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Account not found: " + accountId));
        Authentication authentication = AccountSecurityContextFactory
            .createAuthentication
            (
                account,
                accountRoleDAO.getRoles(accountId),
                accountId,
                WithBlizzardMockUser.BLIZZARD_OAUTH_REGISTRATION_ID
            );
        // like a real login: a new session id, a registered session
        if(request.getSession(false) != null) request.changeSessionId();
        String sessionId = request.getSession(true).getId();
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);
        sessionRegistry.registerNewSession(
            sessionId, authentication.getPrincipal());
        // a page, not 204: browsers don't navigate on 204, WebDriver's get waits
        return "Signed in as " + account.getFakeOrRealBattleTag();
    }

}
