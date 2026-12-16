// Copyright (C) 2020-2023 Oleksandr Masniuk and contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

class GroupUtil
{

    static getGroup(groupParams, cache = false)
    {
        let cachedResult = {};
        if(cache) {
           const cached = GroupUtil.getGroupCache(groupParams);
           groupParams = cached.missedParams;
           cachedResult = cached.cached;
           if(groupParams.size == 0) return Promise.resolve(cachedResult);
        }
        const request = `${ROOT_CONTEXT_PATH}api/entities?${groupParams.toString()}`;
        return Session.beforeRequest()
           .then(n=>Session.fetch(request))
           .then(Session.verifyJsonResponse)
           .then(json=>{
                if(cache) {
                    GroupUtil.cacheGroup(json);
                    Util.concatObject(cachedResult, json);
                    return json;
                } else {
                    return json;
                }
           });
    }

    static getGroupCache(groupParams)
    {
        const missedParams = new URLSearchParams(groupParams);
        const result = {cached: {}, missedParams: missedParams, params: groupParams};
        for(const key of new Set(missedParams.keys())) {
            const cacheKey = GroupUtil.mapGroupCacheKey(key);
            result.cached[cacheKey] = [];
            if(!GroupUtil.CACHE[cacheKey]) GroupUtil.CACHE[cacheKey] = new Map();
            for(const value of missedParams.getAll(key)) {
                const cachedObj = GroupUtil.CACHE[cacheKey].get(parseInt(value));
                if(cachedObj) {
                    result.cached[cacheKey].push(cachedObj);
                    missedParams.delete(key, value);
                }
            }
        }
        return result;
    }

    static mapGroupCacheKey(key)
    {
        return key.substring(0, key.length - 2) + "s";
    }

    static cacheGroup(group)
    {
        for(const [key, values] of Object.entries(group)) {
            if(!GroupUtil.CACHE[key]) GroupUtil.CACHE[key] = new Map();
            values.forEach(val=>GroupUtil.CACHE[key].set(val.id, val));
        }
    }

    // React feature: features/group
    static generatePageTitle(params, hash)
    {
        const title = window.SC2PulseReact.groupTitle();
        return title == null ? "Group" : title + " - " + ElementUtil.getTabTitle(hash);
    }

    static fullUrlSearchParams(params)
    {
        const searchParams = new URLSearchParams();
        searchParams.append("type", "group");
        searchParams.append("m", "1");
        return new URLSearchParams("?" + searchParams.toString() + "&" + params.toString());
    }

    // React feature: features/group
    static onGroupLinkClick(evt)
    {
        evt.preventDefault();
        return window.SC2PulseReact.showGroup(Util.getHrefUrlSearchParams(evt.target.closest("a")));
    }

    static createGroupLink(params, text = "", eventListener = true)
    {
        const a = document.createElement("a");
        a.textContent = text;
        const fullParams = GroupUtil.fullUrlSearchParams(params);
        a.setAttribute("href", `${ROOT_CONTEXT_PATH}?${fullParams.toString()}#group-group`);
        if(eventListener) {
            a.addEventListener("click", GroupUtil.onGroupLinkClick);
        } else {
            a.setAttribute("target", "_blank");
        }
        return a;
    }
}

GroupUtil.CACHE = {};
GroupUtil.PARAMETER_KEYS = new Set(["characterId", "accountId", "proPlayerId", "clanId"]);
