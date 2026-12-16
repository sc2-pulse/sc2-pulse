// Copyright (C) 2020-2024 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.security;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.test.context.support.WithSecurityContextFactory;
import org.springframework.stereotype.Component;

@Component
public class AccountSecurityContextFactory
implements WithSecurityContextFactory<WithBlizzardMockUser>
{

    @Autowired
    private AccountDAO accountDAO;

    @Override
    public SecurityContext createSecurityContext(WithBlizzardMockUser withMockUser)
    {
        Authentication auth = createAuthentication
        (
            new Account
            (
                withMockUser.id(),
                withMockUser.partition(),
                withMockUser.username()
            ),
            List.of(withMockUser.roles()),
            withMockUser.subject(),
            withMockUser.authorizedClientRegistrationId()
        );
        SecurityContext ctxt = SecurityContextHolder.createEmptyContext();
        ctxt.setAuthentication(auth);
        return ctxt;
    }

    /**
     * A signed-in Blizzard OIDC user, like {@link WithBlizzardMockUser}, for
     * requests outside its test method scope, e.g. MockMvc's
     * {@code authentication(...)} request post processor.
     */
    public static Authentication createAuthentication
    (
        Account account,
        List<SC2PulseAuthority> roles,
        long subject,
        String authorizedClientRegistrationId
    )
    {
        OidcUser oidcUser = mock(OidcUser.class);
        Map<String, Object> subMap = Map.of("sub", String.valueOf(subject));
        when(oidcUser.getAttributes()).thenReturn(subMap);
        when(oidcUser.getClaims()).thenReturn(subMap);
        OAuth2User principal = new BlizzardOidcUser
        (
            oidcUser,
            account,
            "password",
            // like a real login: /api/my/common lists the principal's roles
            roles
        );
        return new OAuth2AuthenticationToken
        (
            principal,
            roles,
            authorizedClientRegistrationId
        );
    }

}
