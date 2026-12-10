// Copyright (C) 2020 Oleksandr Masniuk and contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

class Session
{

    static getMyInfo()
    {
        if(!Session.isAuthenticated()) return Promise.resolve(1);
        return PersonalUtil.getMyAccount()
            .then(e=>{
                Session.updateMyInfoThen();
                Session.sessionStartTimestamp = Date.now();
                return e
            });
    }

    static onPersonalException(error, invalidatePage = false)
    {
        if(error.message.startsWith(Session.INVALID_API_VERSION_CODE)) {
            Session.updateApplicationVersion();
            return;
        }
        Session.setGeneratingStatus(STATUS.ERROR, error.message, error, invalidatePage);
    }

    static fetch(url, options)
    {
        return Session.REQUEST_RATE_LIMITER.fetch(url, options);
    }

    static getItem(key)
    {
        return Session.CACHED_LOCAL_STORAGE.getItem(key);
    }

    static beforeRequest()
    {
        return Promise.resolve();
    }

    static verifyResponse(resp, validStatuses = [200])
    {
        return Session.SC2_PULSE_API.verifyResponse(resp, {validStatuses});
    }

    static verifyJsonResponse(resp, validStatuses = [200])
    {
        return Session.SC2_PULSE_API.verifyJsonResponse(resp, {validStatuses});
    }

    static updateApplicationVersion()
    {
        Session.setGeneratingStatus(STATUS.SUCCESS);
        $("#application-version-update").modal();
    }


    static renewBlizzardRegistration()
    {
        if(Session.currentAccount != null)
        {
            Session.setGeneratingStatus(STATUS.SUCCESS);
            $("#error-session").modal();
        }
        else
        {
            return Session.doRenewBlizzardRegistration();
        }
    }

    static doRenewBlizzardRegistration()
    {
        Session.setGeneratingStatus(STATUS.BEGIN);
        Session.isSilent = true;
        document.cookie = "pre-auth-path=" + encodeURI(Util.getCurrentPathInContext() + window.location.search + window.location.hash)
            + ";path=" + ROOT_CONTEXT_PATH
            + ";max-age=300"
            + ";secure;SameSite=Lax";
        return BootstrapUtil.showGenericModal(
            "BattleNet authorization...",
            "Fetching your BattleNet identity and permissions. It usually takes ~5 seconds for BattleNet to respond, please standby.",
            true)
            .then(e=>{window.location.href=ROOT_CONTEXT_PATH + "oauth2/authorization/" + Util.getCookie("oauth-reg"); return "reauth"});
    }

    static updateMyInfoThen()
    {
        if (Session.currentAccount != null)
        {
            CharacterUtil.updatePersonalCharactersView();
            CharacterUtil.updateFollowingCharactersView();
            CharacterUtil.updateAllCharacterReports(localStorage.getItem("character-report-only-unreviewed") === "true");
            for(const e of document.querySelectorAll(".login-anonymous")) e.classList.add("d-none");
            for(const e of document.querySelectorAll(".login-user")) e.classList.remove("d-none");
        }
        else
        {
            for(const e of document.querySelectorAll(".login-anonymous")) e.classList.remove("d-none");
            for(const e of document.querySelectorAll(".login-user")) e.classList.add("d-none");
        }
    }

    static updateReportsNotifications()
    {
        if(!Session.currentRoles || !Session.currentRoles.find(r=>r == "MODERATOR")) return;

        const reports = Model.DATA.get(VIEW.CHARACTER_REPORTS).get("reports");
        if(!reports || reports.length == 0) return;

        let unreviewedReports = 0;
        reports.flatMap(r=>r.evidence).forEach(e=>{
            if(!e.votes || !e.votes.find(v=>v.vote.voterAccountId == Session.currentAccount.id)) unreviewedReports++;
        })
        const alerts = [
            document.querySelector("#all-character-reports-tab .tab-alert"),
            document.querySelector("#personal-tab .tab-alert")
        ];
        for(const alert of alerts) {
        alert.textContent = unreviewedReports;
            if(unreviewedReports > 0) {
                alert.classList.remove("d-none");
            } else {
                alert.classList.add("d-none");
            }
        }

    }

    static locationSearch()
    {
        return Session.isHistorical ? Session.currentRestorationSearch : window.location.search;
    }

    static locationHash()
    {
        return Session.isHistorical ? Session.currentRestorationHash : window.location.hash;
    }

    static restoreState(container = document)
    {
        for(const elem of container.querySelectorAll(".serializable"))
        {
            const savedState = localStorage.getItem(elem.id);
            if(savedState == null) continue;

            if(elem.getAttribute("type") == "checkbox" || elem.getAttribute("type") == "radio") {
                if(savedState == "true") {
                    elem.setAttribute("checked", "checked");
                } else {
                    elem.removeAttribute("checked");
                }
            } else if(elem.hasAttribute("multiple")) {
                FormUtil.setMultiSelectState(elem, savedState.split(Session.multiValueInputSeparator));
            } else {
                elem.value = savedState;
            }
        }
        container.querySelectorAll(".class-ctl").forEach(ElementUtil.applyClassCtl);
    }

    // The new frontend re-reads settings on this event (core/settings).
    static saveSerializedState(key, value)
    {
        localStorage.setItem(key, value);
        window.dispatchEvent(new CustomEvent("sc2pulse:settingschange", {detail: key}));
    }

    // Runs the handler after settings change, in legacy or in the React settings tab.
    // Changes of one interaction (radio groups write every radio) run it once.
    static onSettingsChange(matchesKey, handler, delayMillis = key=>1)
    {
        let timeout = null;
        window.addEventListener("sc2pulse:settingschange", e=>{
            if(typeof e.detail != "string" || !matchesKey(e.detail)) return;
            if(timeout != null) window.clearTimeout(timeout);
            timeout = window.setTimeout(()=>{timeout = null; handler();}, delayMillis(e.detail));
        });
    }

    static enhanceSerializable()
    {
        for(const elem of document.querySelectorAll(".serializable"))
        {
            if(elem.hasAttribute("multiple")) {
                elem.addEventListener("change", e=>Session.saveSerializedState(elem.id,
                    Array.from(elem.querySelectorAll("option:checked"), option=>option.value)
                        .join(Session.multiValueInputSeparator)));
                continue;
            }
            switch(elem.getAttribute("type"))
            {
                case "checkbox":
                    elem.addEventListener("change", e=>Session.saveSerializedState(elem.id, elem.checked));
                    break;
                case "radio":
                    elem.addEventListener("click", e=>e.target.closest("form")
                        .querySelectorAll(':scope input[name="' + e.target.getAttribute("name") + '"]')
                        .forEach(r=>Session.saveSerializedState(r.id, r.checked)));
                    break;
                default:
                    elem.addEventListener("change", e=>Session.saveSerializedState(elem.id, elem.value));
                    elem.addEventListener("input", e=>Session.saveSerializedState(elem.id, elem.value));
                    break;
            }
        }
    }

    static getCsrf()
    {
        return Session.beforeRequest()
           .then(n=>Session.fetch(`${ROOT_CONTEXT_PATH}api/security/csrf`))
           .then(Session.verifyJsonResponse);
    }

    static enhanceCsrfForms()
    {
        document.querySelectorAll(".form-csrf").forEach(f=>{
            f.addEventListener("submit", e=>{
                e.preventDefault();
                FormUtil.updateCsrfForm(e.target)
                    .then(updatedForm=>e.target.submit());
            });
        });
    }

    static setTheme(theme)
    {
        if(Session.theme == theme) return;

        Session.setDocumentTheme(theme);
        Session.setChartTheme(theme);
        Session.setMatrixTheme(theme);
        Session.theme = theme;

        document.cookie = "theme=" + theme.name
            + ";path=" + ROOT_CONTEXT_PATH
            + ";max-age=" + "315360000"
            + ";secure;SameSite=Lax";
    }

    static setDocumentTheme(theme)
    {
        const body = document.querySelector("body");
        const themesToRemove = [];
        let themeAdded;
        for(const cTheme of Object.values(THEME)) {
            if(cTheme == theme) {
                body.classList.add("theme-" + cTheme.name);
                themeAdded = Session.themeLinks.get(cTheme);
                themeAdded.onload = e=>themesToRemove.forEach(t=>t.remove());
                const themeOverride = document.querySelector("#bootstrap-theme-override");
                if(themeOverride.previousElementSibling != themeAdded)
                    document.querySelector("head").insertBefore(themeAdded, themeOverride);
            } else {
                body.classList.remove("theme-" + cTheme.name);
                const themeLink = document.querySelector("#bootstrap-theme-" + cTheme.name);
                if(themeLink != null) themesToRemove.push(themeLink);
            }
        }

        const prev = ElementUtil.INPUT_TIMEOUTS.get("bootstrap-theme-cleanup-timeout");
        if(prev != null)  window.clearTimeout(prev);
        ElementUtil.INPUT_TIMEOUTS.set("bootstrap-theme-cleanup-timeout", window.setTimeout(e=>themesToRemove.forEach(t=>t.remove()), 5000));
    }

    static setChartTheme(theme)
    {
        const color = theme == THEME.DARK ? "#242a30" : "rgba(0,0,0,0.1)";
        for(const chart of ChartUtil.CHARTS.values()) {
            chart.config.options.scales.y.grid.color = color;
            chart.config.options.scales.y.grid.zeroLineColor = color;
            chart.config.options.scales.y.border.color = color;
            chart.update();
        }
    }

    static setMatrixTheme(theme)
    {
        for(const matrix of MatrixUI.OBJECTS.values()) {
            matrix.setTheme(theme);
            if(matrix.getNode()) matrix.highlight();
        }
    }

    static initThemes()
    {
        const themeCookie = Util.getCookie("theme");
        Session.theme = themeCookie ? EnumUtil.enumOfName(themeCookie, THEME) : THEME.LIGHT;
        Session.themeLinks.set(THEME.LIGHT, document.querySelector("#bootstrap-theme-light"));
        let darkThemeLink = document.querySelector("#bootstrap-theme-dark");
        if(!darkThemeLink)
        {
            darkThemeLink = document.createElement("link");
            darkThemeLink.id = "bootstrap-theme-dark";
            darkThemeLink.setAttribute("rel", "stylesheet");
            darkThemeLink.setAttribute("href", RESOURCE_PATH + "bootstrap-dark.min.css");
        }
        Session.themeLinks.set(THEME.DARK, darkThemeLink);
    }

    static enhanceThemeInputs()
    {
        Session.onSettingsChange(key=>key.startsWith("theme-"), Session.refreshTheme);
    }

    static refreshTheme()
    {
        window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', Session.deviceThemeCallback);
        if(localStorage.getItem("theme-light") == "true") {
            Session.setTheme(THEME.LIGHT);
        } else if(localStorage.getItem("theme-dark") == "true") {
            Session.setTheme(THEME.DARK);
        } else {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', Session.deviceThemeCallback);
            Session.deviceThemeCallback();
        }
    }

    static getStyleOverride()
    {
        let style = document.querySelector("#personal-style-override");
        if(!style) {
            style = document.createElement("style");
            style.id = "personal-style-override";
            document.head.appendChild(style);
        }
        return style;
    }

    static updateCheaterVisibility()
    {
        const visible = localStorage.getItem("cheaters-visible") || "false";
        const sheet = Session.getStyleOverride().sheet;
        for(let i = 0; i < sheet.cssRules.length; i++) if(sheet.cssRules[i].cssText.startsWith("#cheater-visibility")) sheet.deleteRule(i);
        if(visible != "true") sheet.insertRule("#cheater-visibility, #ladder .team-cheater {display: none !important;}", 0);
    }

    static enhanceCheaterVisibilityInput()
    {
        Session.onSettingsChange(key=>key == "cheaters-visible", Session.updateCheaterVisibility);
    }

    static updateChartAspectRatio()
    {
        const aspectRatio = ChartUtil.ASPECT_RATIO + "/1";
        const sheet = Session.getStyleOverride().sheet;
        for(let i = 0; i < sheet.cssRules.length; i++) if(sheet.cssRules[i].cssText.startsWith("#chart-aspect-ratio")) sheet.deleteRule(i);
        sheet.insertRule("#chart-aspect-ratio, .container-chart {aspect-ratio: " + aspectRatio + " !important;}", 0);
    }

    static updateStyleOverride()
    {
        Session.updateCheaterVisibility();
        Session.updateChartAspectRatio();
    }

    static isAuthenticated()
    {
        return AUTHENTICATED == "anonymousUser" || AUTHENTICATED == "" || AUTHENTICATED == null ? false : true;
    }

    static onError(error, invalidatePage = false)
    {
        if(invalidatePage && !Array.from(document.head.children)
            .some(header=>header.tagName == "meta" && header.getAttribute("name") == "robots")
        )
            document.head.appendChild(ElementUtil.createElement(
                "meta", null, null, null, [["name", "robots"], ["content", "noindex, nofollow"]]));
        document.body.classList.add("js-error-detected");
    }

    static setGeneratingStatus(status, errorText = "Error", error = null, invalidatePageOnError = false)
    {
        switch(status)
        {
            case STATUS.BEGIN:
                Session.currentRequests++;
                if (Session.currentRequests > 1) return;
                ElementUtil.setElementsVisibility(document.getElementsByClassName("status-generating-begin"), true);
                ElementUtil.setElementsVisibility(document.getElementsByClassName("status-generating-success"), false);
                ElementUtil.setElementsVisibility(document.getElementsByClassName("status-generating-error"), false);
            break;
            case STATUS.SUCCESS:
            case STATUS.ERROR:
                Session.currentRequests--;
                if(status === STATUS.ERROR)
                {
                    Session.showGlobalError(error != null ? error : {message: errorText}, invalidatePageOnError);
                }
                if(Session.currentRequests > 0) return;
                ElementUtil.setElementsVisibility(document.getElementsByClassName("status-generating-begin"), false);
                ElementUtil.setElementsVisibility(document.getElementsByClassName("status-generating-" + status.name), true);
                Session.isHistorical = false;
            break;
        }
    }

    static showGlobalError(error, invalidatePage = false)
    {
        if(DEBUG == true) console.log(error);
        Session.onError(error, invalidatePage);
        document.getElementById("error-generation-text").textContent = Util.ERROR_MESSAGES.get(error.message.trim()) || error.message;
        if(!Session.isSilent) $("#error-generation").modal();
    }

    static successStatusPromise(e)
    {
        Session.setGeneratingStatus(STATUS.SUCCESS);
        return Promise.resolve(e);
    }

    static reload(id, ifLoaded = true)
    {
        ElementUtil.INPUT_TIMEOUTS.set(id, window.setTimeout(e=>{
                if(!ifLoaded || Session.currentRequests < 1) {
                    document.location.reload();
                } else {
                    Session.reload(id);
                }
            }, SC2Restful.REDIRECT_PAGE_TIMEOUT_MILLIS)
        );
    }

    static load(container, lazyPromise, showErrors = false, invalidatePageOnError = false)
    {
        return ElementUtil.executeTask(container.id,
            ()=>Session.doLoad(container, lazyPromise, showErrors, invalidatePageOnError));
    }

    static doLoad(container, lazyPromise, showErrors = false, invalidatePageOnError = false)
    {
        if(container.classList.contains(LOADING_STATUS.COMPLETE.className)
            || container.classList.contains(LOADING_STATUS.IN_PROGRESS.className)) return Promise.resolve();

        ElementUtil.setLoadingIndicator(container, LOADING_STATUS.IN_PROGRESS);
        return lazyPromise()
            .then(result=>{
                ElementUtil.setLoadingIndicator(container, result.status);
                if(result.status != LOADING_STATUS.COMPLETE && result.status != LOADING_STATUS.ERROR) {
                    const infiniteScrollElem = container.querySelector(":scope .indicator-loading-scroll-infinite");
                    if(infiniteScrollElem
                        && ElementUtil.isElementVisible(infiniteScrollElem)
                        && ElementUtil.rectContainsRect(
                            ElementUtil.getInfiniteScrollViewportRect(),
                            infiniteScrollElem.getBoundingClientRect()))
                                return Session.doLoad(container, lazyPromise, showErrors, invalidatePageOnError);
                }
                return result;
            })
            .catch(error=>{
                ElementUtil.setLoadingIndicator(container, LOADING_STATUS.ERROR);
                if(DEBUG == true && !showErrors) console.log(error);
                if(showErrors) {
                    Session.showGlobalError(error, invalidatePageOnError);
                } else {
                    Session.onError(error, invalidatePageOnError);
                }
            });
    }

    static resetLoadingIndicatorTree(container)
    {
        return Promise.allSettled([
            Session.resetLoadingIndicator(container),
            Session.resetNestedLoadingIndicators(container)
        ]);
    }

    static resetNestedLoadingIndicators(container)
    {
        return Promise.allSettled(Array.from(container.querySelectorAll(".container-loading"))
            .map(Session.resetLoadingIndicator));
    }

    static resetLoadingIndicator(container)
    {
        return ElementUtil.executeTask(container.id, ()=>ElementUtil.setLoadingIndicator(container, LOADING_STATUS.NONE));
    }

}

Session.isSilent = false;
Session.currentRequests = 0;
Session.currentSeasons = null;
Session.currentSeasonsMap = null;
Session.currentSeasonsIdMap = null;
Session.currentSeason = null;
Session.currentTeamFormat = null;
Session.currentTeamType = null;
Session.currentPersonalSeason = -1;
Session.currentPersonalTeamFormat = null;
Session.currentPersonalTeamType = null;
Session.currentAccount = null;
Session.currentFollowing = null;
Session.currentRoles = null;
Session.currentSearchParams = null;
Session.isHistorical = false;
Session.currentStateRestoration = Promise.resolve();
Session.statesRestored = 0;
Session.currentRestorationSearch = null;
Session.currentRestorationHash = null;
Session.lastNonModalParams = "?#stats";
Session.lastNonModalTitle = "Stats";
Session.titleAndUrlHistory = [["Stats", "?#stats"]];
Session.theme = null;
Session.themeLinks = new Map();
Session.deviceThemeCallback=function(e){Session.setTheme(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? THEME.DARK : THEME.LIGHT)};
Session.sessionStartTimestamp = null;
Session.INVALID_API_VERSION_CODE = 112233;
Session.confirmActionText = null;
Session.confirmAction = null;
Session.multiValueInputSeparator = "\t";
Session.REQUEST_RATE_LIMITER = new RequestRateLimiter();
Session.SC2_PULSE_API = new SC2PulseAPI({
    baseUrl: ROOT_CONTEXT_PATH + "api",
    requestRateLimiter: Session.REQUEST_RATE_LIMITER,
    beforeRequest: Session.beforeRequest,
    apiVersion: APPLICATION_VERSION,
    errorCodeOnInvalidVersion: Session.INVALID_API_VERSION_CODE
});
Session.CACHED_LOCAL_STORAGE = new CachedLocalStorage();

Session.sectionParams = new Map();

class PersonalUtil
{
    static getMyAccount()
    {
        Session.setGeneratingStatus(STATUS.BEGIN);
        const request = ROOT_CONTEXT_PATH + "api/my/common";
        return Session.beforeRequest()
            .then(e=>Session.fetch(request))
            .then(Session.verifyJsonResponse)
            .then(json => {
                Model.DATA.get(VIEW.PERSONAL_CHARACTERS).set(VIEW_DATA.SEARCH, json.characters);
                Model.DATA.get(VIEW.FOLLOWING_CHARACTERS).set(VIEW_DATA.SEARCH, json.followingCharacters);
                Session.currentFollowing = json.accountFollowings;
                Session.currentRoles = json.roles;
                PersonalUtil.updateMyAccount(json);
                Session.setGeneratingStatus(STATUS.SUCCESS);
            })
            .catch(error => Session.onPersonalException(error));
    }

    static updateMyAccount(data)
    {
        Session.currentAccount = data.account;
        const btagElem = document.querySelector("#login-battletag");
        if(btagElem) btagElem.textContent = Session.currentAccount.battleTag;
        const myTab = document.querySelector("#personal-tab");
        if(myTab) myTab.querySelector(":scope .tab-name").textContent = Session.currentAccount.battleTag;

        const rolesElem = document.querySelector("#login-roles");
        if(rolesElem) {
            rolesElem.textContent = data.roles.sort((a, b)=>a.localeCompare(b)).join(", ");
            const additionalInfo = document.querySelector("#account-additional-info");
            ElementUtil.removeChildren(additionalInfo);
        }
        PersonalUtil.updateAccountConnections(data);
    }

    static updateAccountConnections(data)
    {
        const table = document.querySelector("#account-linked-accounts-table");
        if(!table) return;

        table.querySelectorAll(".dynamic").forEach(ElementUtil.removeChildren);
        const section = document.querySelector("#account-linked-accounts");
        if(!data.characters) {
            section.querySelectorAll(":scope .eligible").forEach(e=>e.classList.add("d-none"));
            section.querySelectorAll(":scope .ineligible").forEach(e=>e.classList.remove("d-none"));
        } else {
            section.querySelectorAll(":scope .eligible").forEach(e=>e.classList.remove("d-none"));
            section.querySelectorAll(":scope .ineligible").forEach(e=>e.classList.add("d-none"));
            PersonalUtil.updateDiscordConnection(table, data);
        }
    }

    static updateDiscordConnection(table, data)
    {
        const tr = table.querySelector(":scope #account-connection-discord");
        if(!data.discordUser) {
            tr.querySelector(":scope .account-connection-action").appendChild(ElementUtil.createElement(
                "a",
                null,
                "btn btn-outline-success",
                "Link",
                [["href", ROOT_CONTEXT_PATH + "verify/discord"]]
            ));
        } else {
            tr.querySelector(":scope .account-connection-name").textContent =
                data.discordUser.user.name + (data.discordUser.user.discriminator ? "#" + data.discordUser.user.discriminator : "");

            const action = ElementUtil.createElement("a", null, "btn btn-outline-danger", "Unlink", [["href", "#"]]);
            action.addEventListener("click", PersonalUtil.unlinkDiscordAccount);
            tr.querySelector(":scope .account-connection-action").appendChild(action);

            const publicCtl = ElementUtil.createElement("input", null, "", null, [["type", "checkbox"]]);
            ElementUtil.changeInputValue(publicCtl, data.discordUser.meta.public);
            publicCtl.addEventListener("click", PersonalUtil.updateDiscordAccountVisibility);
            tr.querySelector(":scope .account-connection-public").appendChild(publicCtl);
        }
    }

    static unlinkDiscordAccount()
    {
        Session.setGeneratingStatus(STATUS.BEGIN);
        return Session.beforeRequest()
            .then(n=>Session.fetch(ROOT_CONTEXT_PATH + "api/my/discord/unlink", Util.addCsrfHeader({method: "POST"})))
            .then(Session.verifyResponse)
            .then(Session.getMyInfo)
            .then(Session.successStatusPromise)
            .catch(error => Session.onPersonalException(error));
    }

    static updateDiscordAccountVisibility(evt)
    {
        Session.setGeneratingStatus(STATUS.BEGIN);
        return Session.beforeRequest()
            .then(n=>Session.fetch(ROOT_CONTEXT_PATH + "api/my/discord/public/" + evt.target.checked, Util.addCsrfHeader({method: "POST"})))
            .then(Session.verifyResponse)
            .then(Session.getMyInfo)
            .then(Session.successStatusPromise)
            .catch(error => Session.onPersonalException(error));
    }

}
