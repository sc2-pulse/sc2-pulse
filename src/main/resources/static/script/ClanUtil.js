// Copyright (C) 2022 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

class ClanUtil
{

    static updateClanTable(table, clans)
    {
        const tBody = table.querySelector(":scope tbody")
        ElementUtil.removeChildren(tBody);
        for(const clan of clans)
        {
            const tr = tBody.insertRow();
            tr.setAttribute("data-clan-id", clan.id);
            if(clan.avgLeagueType) {
                const league = EnumUtil.enumOfId(clan.avgLeagueType, LEAGUE);
                tr.insertCell().appendChild(TeamUtil.createLeagueDivFromEnum(league, null));
            } else {
                tr.insertCell();
            }
            tr.insertCell().appendChild(ElementUtil.createImage("flag/", clan.region.toLowerCase(), "table-image-long"));
            tr.insertCell().appendChild(ClanUtil.createClanTagElem(clan));
            tr.insertCell().textContent = clan.activeMembers;
            tr.insertCell().textContent = clan.members;
            tr.insertCell().textContent = clan.avgRating;
            tr.insertCell().textContent = Util.DECIMAL_FORMAT.format(clan.games / clan.activeMembers / CLAN_STATS_DEPTH_DAYS);
            const nameCell = tr.insertCell();
            nameCell.classList.add("cell-main", "complex");
            nameCell.textContent = clan.name;
            const miscCell = tr.insertCell();
            miscCell.classList.add("text-nowrap", "misc", "text-right");
            miscCell.appendChild(BufferUtil.createClanToggle(clan));
        }
    }

    static createClanTagElem(clan)
    {
        const a = ElementUtil.createElement("a", null, "clan-auto-search", clan.tag);
        a.setAttribute("href", encodeURI(`${ROOT_CONTEXT_PATH}?type=group&clanId=${clan.id}#group-group`));
        a.addEventListener("click", GroupUtil.onGroupLinkClick);
        return a;
    }

    static getClanFromElement(parent)
    {
        const id = parent.closest("tr").getAttribute("data-clan-id");
        const searchData = Model.DATA.get(ViewUtil.getView(parent)).get(VIEW_DATA.SEARCH);
        return (searchData.clans || searchData.searchResult.result).find(t=>t.id==id);
    }

    static generateClanName(clan, includeName = false)
    {
        return `[${clan.tag}]` + (includeName && clan.name ? ` ${clan.name}` : "");
    }

}
