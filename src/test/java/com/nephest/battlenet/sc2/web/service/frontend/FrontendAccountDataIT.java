// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.config.security.WithBlizzardMockUser;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.Partition;
import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.service.AccountFollowingService;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase
public class FrontendAccountDataIT
{

    public static final String BATTLE_TAG =
        "</script><script>alert(1)</script>#1";
    private static final Pattern ACCOUNT_DATA_PATTERN = Pattern.compile
    (
        "<script type=\"application/json\" id=\"sc2pulse-account\">"
            + "([^<]*)</script>"
    );

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AccountDAO accountDAO;

    @Autowired
    private AccountFollowingService accountFollowingService;

    @BeforeEach
    public void beforeEach()
    {
        // WithBlizzardMockUser's account id
        Account account = accountDAO
            .merge(new Account(null, Partition.GLOBAL, BATTLE_TAG));
        Account followed = accountDAO
            .merge(new Account(null, Partition.GLOBAL, "followed#2"));
        accountFollowingService.follow(account.getId(), followed.getId());
    }

    private Optional<String> getAccountData(String path)
    throws Exception
    {
        String html = mvc.perform(get(path).contentType(MediaType.TEXT_HTML))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        Matcher block = ACCOUNT_DATA_PATTERN.matcher(html);
        return block.find() ? Optional.of(block.group(1)) : Optional.empty();
    }

    @ValueSource(strings = {"/", "/personal/settings"})
    @ParameterizedTest
    @WithBlizzardMockUser(partition = Partition.GLOBAL, username = BATTLE_TAG)
    public void whenSignedInAccountPage_thenEmbedEscapedPersonalData
    (
        String path
    )
    throws Exception
    {
        String common = mvc.perform(get("/api/my/common"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        String block = getAccountData(path).orElseThrow();

        // the block must survive text that would end the script element
        assertFalse(block.contains("</script>"));
        JsonNode embedded = objectMapper.readTree(block);
        assertEquals(objectMapper.readTree(common), embedded);
        assertEquals(BATTLE_TAG, embedded.at("/account/battleTag").asText());
        assertEquals(1, embedded.get("accountFollowings").size());
    }

    @Test
    public void whenAnonymous_thenNoPersonalData()
    throws Exception
    {
        assertTrue(getAccountData("/").isEmpty());
    }

    @Test
    @WithBlizzardMockUser(partition = Partition.GLOBAL, username = BATTLE_TAG)
    public void whenSignedInPageWithoutAccount_thenNoPersonalData()
    throws Exception
    {
        assertTrue(getAccountData("/about").isEmpty());
    }

}
