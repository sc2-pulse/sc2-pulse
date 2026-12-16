// Copyright (C) 2020 Oleksandr Masniuk and contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

class CharacterUtil
{

    // The character view is React (features/character).
    static onCharacterLinkClick(evt)
    {
        evt.preventDefault();
        return window.SC2PulseReact.openCharacter(
            parseInt(evt.currentTarget.getAttribute("data-character-id")));
    }

    static updateAllCharacterReportsModel(onlyUnreviewed = false)
    {
        return Session.beforeRequest()
            .then(n=>Session.fetch(`${ROOT_CONTEXT_PATH}api/character/report/list`))
            .then(Session.verifyJsonResponse)
            .then(json => Model.DATA.get(VIEW.CHARACTER_REPORTS).set("reports", CharacterUtil.filterCharacterReports(json, onlyUnreviewed)));
    }

    static filterCharacterReports(reports, onlyUnreviewed = false)
    {
        if(!onlyUnreviewed || !Session.currentAccount) return reports;

        for(const report of reports) report.evidence = report.evidence
            .filter(evidence=>!evidence.votes.find(v=>v.vote.voterAccountId == Session.currentAccount.id));
        reports = reports.filter(r=>r.evidence.length > 0);

        return reports;
    }

    static updateAllCharacterReports(onlyUnreviewed = false)
    {
        if(!document.querySelector("#all-character-reports")) return Promise.resolve();

        Session.setGeneratingStatus(STATUS.BEGIN);
        return CharacterUtil.updateAllCharacterReportsModel(onlyUnreviewed)
            .then(e=>{
                CharacterUtil.updateAllCharacterReportsView();
                Session.setGeneratingStatus(STATUS.SUCCESS);
            })
            .catch(error => Session.onPersonalException(error));
    }

    static updateCharacters(table, searchResult)
    {
        const tbody = table.getElementsByTagName("tbody")[0];
        ElementUtil.removeChildren(tbody);

        const includePrevious = localStorage.getItem("player-search-stats-include-previous") != "false";
        const grayOutPrevious = localStorage.getItem("player-search-stats-gray-out-previous") != "false";
        if(!includePrevious) searchResult.sort((a, b)=>{
            const ratingDiff = b.currentStats.rating - a.currentStats.rating;
            if(ratingDiff != 0) return ratingDiff;
            return b.ratingMax - a.ratingMax;
        })
        for(let i = 0; i < searchResult.length; i++)
        {
            const character = searchResult[i];
            const hasCurrentStats = character.currentStats.rating;
            const stats = includePrevious
                ? (hasCurrentStats ? character.currentStats : character.previousStats)
                : character.currentStats;
            const row = tbody.insertRow();
            row.insertCell().appendChild(ElementUtil.createImage("flag/", character.members.character.region.toLowerCase(), "table-image-long"));
            const leagueCell = row.insertCell();
            if(character.leagueMax != null) leagueCell.appendChild(ElementUtil.createImage("league/", EnumUtil.enumOfId(character.leagueMax, LEAGUE).name, "table-image table-image-square mr-1"));
            row.insertCell().textContent = character.ratingMax;
            row.insertCell().textContent = character.totalGamesPlayed;
            CharacterUtil.insertSearchStats(row, stats, "rating", hasCurrentStats, grayOutPrevious);
            CharacterUtil.insertSearchStats(row, stats, "gamesPlayed", hasCurrentStats, grayOutPrevious);
            const membersCell = row.insertCell();
            membersCell.classList.add("complex", "cell-main");
            const mRow = document.createElement("span");
            mRow.classList.add("row", "no-gutters");
            const mInfo = TeamUtil.createMemberInfo(character, character.members);
            mInfo.getElementsByClassName("player-name-container")[0].classList.add("c-divider");
            const bTag = document.createElement("span");
            bTag.classList.add("c-divider", "battle-tag");
            bTag.textContent = character.members.account.battleTag;
            if(Util.isFakeBattleTag(character.members.account.battleTag)) bTag.classList.add("d-none");
            mInfo.getElementsByClassName("player-link-container")[0].appendChild(bTag);
            mRow.appendChild(mInfo);
            membersCell.appendChild(mRow);
            tbody.appendChild(row);
        }
    }

    static insertSearchStats(row, stats, key,  hasCurrentStats, grayOutPreviousSeason)
    {
        const cell = row.insertCell();
        if(grayOutPreviousSeason && !hasCurrentStats) cell.classList.add("text-secondary");
        cell.textContent = stats[key];
    }

    static updatePersonalCharactersModel()
    {
        return Session.beforeRequest()
            .then(n=>Session.fetch(ROOT_CONTEXT_PATH + "api/my/characters"))
            .then(Session.verifyJsonResponse)
            .then(json => {
                Model.DATA.get(VIEW.PERSONAL_CHARACTERS).set(VIEW_DATA.SEARCH, json);
                return json;
            });
    }

    static updatePersonalCharactersView()
    {
        const personalCharTable = document.querySelector("#personal-characters-table");
        if(!personalCharTable) return;

        CharacterUtil.updateCharacters(personalCharTable, Model.DATA.get(VIEW.PERSONAL_CHARACTERS).get(VIEW_DATA.SEARCH));
    }

    static updatePersonalCharacters()
    {
        Session.setGeneratingStatus(STATUS.BEGIN);
        return CharacterUtil.updatePersonalCharactersModel()
            .then(json => {
                CharacterUtil.updatePersonalCharactersView();
                Session.setGeneratingStatus(STATUS.SUCCESS);
            })
            .catch(error => Session.onPersonalException(error));
    }

    static updateFollowingCharactersView()
    {
        const table = document.querySelector("#following-characters-table");
        if(!table) return;

        CharacterUtil.updateCharacters(table, Model.DATA.get(VIEW.FOLLOWING_CHARACTERS).get(VIEW_DATA.SEARCH));
    }

    static updateAllCharacterReportsView()
    {
        const reportsContainer = document.querySelector("#all-character-reports");
        const reportsBody = reportsContainer.querySelector(":scope .character-reports");
        const reports = Model.DATA.get(VIEW.CHARACTER_REPORTS).get("reports");
        if(!reports || reports.length == 0) return;
        CharacterUtil.updateCharacterReportsSection(reportsBody, reports, 4);
        Session.updateReportsNotifications();
    }

    static updateCharacterReportsSection(section, reports, headerLevel, removeChildren = true)
    {
        if(removeChildren) ElementUtil.removeChildren(section);
        for(const report of reports) section.appendChild(CharacterUtil.createReportElement(report, headerLevel));
        $(section).popover
        ({
            html: true,
            boundary: "body",
            placement: "auto",
            trigger: "hover",
            selector: '[data-toggle="popover"]',
            content: function(){return CharacterUtil.createDynamicVotersTable($(this)[0]).outerHTML;}
        });
    }

    static createReportElement(report, headerLevel)
    {
        const reportContainer = ElementUtil.createElement("section", null, "player-character-report text-left mb-5");

        const header = ElementUtil.createElement("h" + headerLevel, null, "header d-flex flex-wrap-gap-05 py-1 mb-3 em-1 font-weight-bold bg-transparent-05 rounded");
        header.appendChild(TeamUtil.createPlayerLink(null, report.member, false));
        if(report.additionalMember) header.appendChild(TeamUtil.createPlayerLink(null, report.additionalMember, false));
        header.appendChild(ElementUtil.createElement("span", null, "type", report.report.type));
        header.appendChild(CharacterUtil.createReportStatus(report.report.status));

        const evidenceContainer = ElementUtil.createElement("div", null, "evidence-container d-flex flex-column flex-wrap-gap-1-5");
        for(const evidence of report.evidence) evidenceContainer.appendChild(CharacterUtil.createEvidenceElement(evidence, headerLevel + 1));
        reportContainer.appendChild(header);
        reportContainer.appendChild(evidenceContainer);
        return reportContainer;
    }

    static createEvidenceElement(evidence, headerLevel)
    {
        const evidenceElement = ElementUtil.createElement("article", null, "evidence", null, [
            ["data-report-id", evidence.evidence.playerCharacterReportId],
            ["data-evidence-id", evidence.evidence.id],
        ]);
        evidenceElement.appendChild(CharacterUtil.createEvidenceHeader(evidence, headerLevel));
        evidenceElement.appendChild(ElementUtil.createElement("p", null, "content text-break", evidence.evidence.description));
        evidenceElement.appendChild(CharacterUtil.createEvidenceFooter(evidence));

        return evidenceElement;
    }

    static createEvidenceHeader(evidence, headerLevel)
    {
        const header = ElementUtil.createElement("h" + headerLevel, null, "header em-1 d-flex flex-wrap-gap-05");
        header.appendChild(ElementUtil.createElement("span", null, "reporter font-weight-bold",
            evidence.reporterAccount ? evidence.reporterAccount.battleTag : "Anonymous"));
        header.appendChild(ElementUtil.createElement("time", null, "reporter text-secondary",
            Util.DATE_TIME_FORMAT.format(Util.parseIsoDateTime(evidence.evidence.created)),
            [["datetime", evidence.evidence.created]]
        ));
        return header;
    }

    static createEvidenceFooter(evidence)
    {
        const footer = document.createElement("footer");
        footer.classList.add("d-flex", "flex-wrap-gap");
        footer.appendChild(CharacterUtil.createVotesCell(evidence.votes.filter(v=>v.vote.vote == true), "text-success", "bg-success", "true"));
        footer.appendChild(CharacterUtil.createReportStatus(evidence.evidence.status));
        footer.appendChild(CharacterUtil.createVotesCell(evidence.votes.filter(v=>v.vote.vote == false), "text-danger", "bg-danger", "false"));
        return footer;
    }
    
    static createReportStatus(status)
    {
        const statusCell = ElementUtil.createElement("span", null, "status px-1 rounded");
        if(status == true) {
            statusCell.classList.add("text-success", "border-success");
            statusCell.textContent = "Confirmed";
        } else if (status == false) {
            statusCell.classList.add("text-danger", "border-danger");
            statusCell.textContent = "Denied";
        } else {
            statusCell.classList.add("text-secondary", "border-secondary");
            statusCell.textContent = "Undecided";
        }
        return statusCell;
    }

    static createVotesCell(votes, textClass, bgClass, vote)
    {
        const votesCell = ElementUtil.createElement("span", null, "vote d-inline-block px-2 rounded",
            votes.length,
            [
                ["data-toggle", "popover"],
                ["data-vote", vote]
            ]
        );
        if(Session.currentAccount && votes.find(v=>v.vote.voterAccountId == Session.currentAccount.id)) {
            votesCell.classList.add("text-white", "font-weight-bold", bgClass);
        } else {
            votesCell.classList.add(textClass);
        }

        if(Session.currentRoles && Session.currentRoles.find(r=>r == "MODERATOR")) {
            votesCell.addEventListener("click", CharacterUtil.onEvidenceVote);
            votesCell.setAttribute("role", "button");
        }
        return votesCell;
    }

    static voteOnEvidence(id, vote)
    {
        return Session.beforeRequest()
            .then(n=>Session.fetch(`${ROOT_CONTEXT_PATH}api/character/report/vote/${id}/${vote}`, Util.addCsrfHeader({method: "POST"})))
            .then(Session.verifyJsonResponse)
    }

    static onEvidenceVote(evt)
    {
        const td = evt.target;
        Session.setGeneratingStatus(STATUS.BEGIN);
        //remove popovers to avoid the popover bug on td removal
        document.querySelectorAll(".popover").forEach(e=>e.remove());
        CharacterUtil.voteOnEvidence(td.closest("[data-evidence-id]").getAttribute("data-evidence-id"), td.getAttribute("data-vote"))
            .then(updatedVotes=>
            {
                CharacterUtil.updateEvidenceVotes(updatedVotes);
                window.SC2PulseReact.updateEvidenceVotes(updatedVotes);
                Session.setGeneratingStatus(STATUS.SUCCESS);
            })
            .catch(error => Session.onPersonalException(error));
    }

    // The evidence in the all-reports view; the character view is React and calls it too.
    static updateEvidenceVotes(updatedVotes)
    {
        const rows = document.querySelectorAll('#all-character-reports [data-evidence-id="' + updatedVotes[0].vote.evidenceId + '"]');
        for(const row of rows)
        {
            const evidence = Model.DATA.get(ViewUtil.getView(row)).get("reports")
                .flatMap(r=>r.evidence)
                .find(e=>e.evidence.id == updatedVotes[0].vote.evidenceId);
            evidence.votes = updatedVotes;
            row.querySelector(":scope footer").remove();
            row.appendChild(CharacterUtil.createEvidenceFooter(evidence));
        }
        Session.updateReportsNotifications();
    }

    static createDynamicVotersTable(parent)
    {
        const votersTable = TableUtil.createTable(["Date", "Moderator"], false);
        const tbody = votersTable.querySelector(":scope tbody");
        const row = parent.closest("[data-report-id]");
        const reportId = row.getAttribute("data-report-id");
        const evidenceId = row.getAttribute("data-evidence-id");
        const vote = parent.getAttribute("data-vote") == "true" ? true : false;
        Model.DATA.get(ViewUtil.getView(parent)).get("reports")
            .find(r=>r.report.id == reportId).evidence
            .find(e=>e.evidence.id == evidenceId).votes
            .filter(v=>v.vote.vote == vote)
            .forEach(v=>{
                const tr = tbody.insertRow();
                tr.insertCell().textContent = Util.DATE_TIME_FORMAT.format(Util.parseIsoDateTime(v.vote.updated));
                tr.insertCell().textContent = v.voterAccount ? v.voterAccount.battleTag : "Anonymous";
            });
        return votersTable;
    }

    static enhanceReportForm()
    {
        document.querySelector("#report-character-type").addEventListener("change", e=>CharacterUtil.updateReportForm());
        $(document.querySelector("#report-character-modal"))
            .on("show.bs.modal", CharacterUtil.updateReportAlternativeCharacterList);
        document.querySelector("#report-character-form").addEventListener("submit", e=>{
            e.preventDefault();
            const fd = new FormData(document.querySelector("#report-character-form"));
            fd.set("playerCharacterId", Model.DATA.get(VIEW.CHARACTER).get(VIEW_DATA.VAR).members.character.id);
            Session.setGeneratingStatus(STATUS.BEGIN);
            CharacterUtil.reportCharacter(fd)
                .then(e => Session.setGeneratingStatus(STATUS.SUCCESS))
                .catch(error => Session.onPersonalException(error));
        })
    }

    static updateReportAlternativeCharacterList()
    {
        const select = document.querySelector("#report-character-additional");
        select.querySelectorAll("option").forEach(o=>o.remove());
        for(const team of window.SC2PulseReact.bufferedTeams()) {
            team.members.forEach(m=>
            {
                if(m.character.id == Model.DATA.get(VIEW.CHARACTER).get(VIEW_DATA.VAR).members.character.id) return;

                const unmasked = Util.unmaskName(m);
                const option = document.createElement("option");
                option.textContent = (unmasked.unmaskedTeam ? "[" + unmasked.unmaskedTeam + "]" : "")
                    + unmasked.unmaskedName;
                option.value = m.character.id;
                select.appendChild(option);
            })
        }
    }

    static reportCharacter(fd)
    {
        return Session.beforeRequest()
           .then(n=>Session.fetch(ROOT_CONTEXT_PATH + "api/character/report/new", Util.addCsrfHeader({method: "POST", body: fd})))
           .then(resp => {
                if (!resp.ok) {
                    let desc;
                    switch(resp.status)
                    {
                        case 429:
                            desc = "Daily report cap reached";
                            break;
                        case 409:
                            desc= "Confirmed evidence per report cap reached"
                            break
                        default:
                            desc = "";
                            break;
                    }
                    throw new Error(resp.status + " " + resp.statusText + " " + desc);
                }
                return Session.verifyJsonResponse(resp);
            })
            .then(e=>{
                $("#report-character-modal").modal('hide');
                return BootstrapUtil.showGenericModal(
                    "Report submitted",
                    "Report has been submitted. It will be reviewed by moderators."
                );
            });
    }

    static updateReportForm()
    {
        const select = document.querySelector("#report-character-type");
        const additionalGroup = document.querySelector("#report-character-additional-group");
        const additionalInput = additionalGroup.querySelector(":scope #report-character-additional");
        if(select.value != "LINK") {
           additionalGroup.classList.add("d-none");
           additionalInput.setAttribute("disabled", "disabled");
        } else {
            additionalGroup.classList.remove("d-none");
            additionalInput.removeAttribute("disabled");
        }
    }

    static enhanceAllCharacterReportsControls()
    {
        const form = document.querySelector("#load-all-character-reports");
        if(form) form.addEventListener("submit", e=>{
            e.preventDefault();
            const formData = new FormData(e.target);
            CharacterUtil.updateAllCharacterReports(formData.get("only-unreviewed"));
        });
    }

    static renderLadderProPlayer(proPlayer)
    {
        return (proPlayer.proTeam != null ? "[" + proPlayer.proTeam.shortName + "]" : "")
            + proPlayer.proPlayer.nickname;
    }

    static renderLadderProPlayerGroupLink(ladderProPlayer)
    {
        return GroupUtil.createGroupLink(
            new URLSearchParams([["proPlayerId", ladderProPlayer.proPlayer.id]]),
            CharacterUtil.renderLadderProPlayer(ladderProPlayer)
        );
    }

    static renderAccount(account)
    {
        return Util.isFakeBattleTag(account.battleTag) ? account.id : account.battleTag;
    }

    static createAccountGroupLink(account)
    {
        return GroupUtil.createGroupLink(
            new URLSearchParams([["accountId", account.id]]),
            CharacterUtil.renderAccount(account)
        );
    }

    static createCharacterTable(header)
    {
        const table = TableUtil.createTable([
            "Region",
            "Best All League",
            "Best All MMR",
            "Total Games",
            "Last 1v1 MMR",
            "Last 1v1 Games",
            "Player"
        ]);
        const tableElement = table.querySelector(":scope table");
        tableElement.classList.add("table-character")
        if(header != null) {
            const caption = document.createElement("caption");
            caption.appendChild(header);
            tableElement.prepend(caption);
        }
        return table;
    }

    static renderCharacters(characters, header)
    {
        const table = CharacterUtil.createCharacterTable(header);
        CharacterUtil.updateCharacters(table, characters);
        return table;
    }

}
