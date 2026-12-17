// Copyright (C) 2020-2022 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

class VersusUtil
{

    // React feature: features/versus
    static generateVersusTitle()
    {
        return window.SC2PulseReact.versusTitle();
    }

    static createEmptyVersusLink()
    {
        return ElementUtil.createElement(
            "a",
            null,
            "font-weight-bold d-inline-block mr-3 link-versus",
            "VS",
            [["rel", "noopener"], ["target", "_blank"], ["role", "button"]]
        );
    }

    static getVersusUrl(itemName = "matches-type-versus")
    {
        const type = localStorage.getItem(itemName);
        return `${ROOT_CONTEXT_PATH}?type=versus&m=1${type && type != "all" ? "&matchType=" + encodeURIComponent(type) : ''}`;
    }

    // React feature: features/versus
    static onVersusLinkClick(evt)
    {
        evt.preventDefault();
        return window.SC2PulseReact.showVersus(Util.getHrefUrlSearchParams(evt.target.closest("a")));
    }

}
