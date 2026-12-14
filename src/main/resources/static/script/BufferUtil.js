// Toggles of legacy team and clan rows for the React entity buffer
// (features/buffer, window.SC2PulseReact). REMOVE WHEN: the last legacy team
// and clan tables migrate (Phase 6).
class BufferUtil
{

    static createTeamToggle(team)
    {
        return BufferUtil.createToggleElement(
            window.SC2PulseReact.isTeamBuffered(team.id),
            ()=>window.SC2PulseReact.toggleTeamBuffer(team)
        );
    }

    static createClanToggle(clan)
    {
        return BufferUtil.createToggleElement(
            window.SC2PulseReact.isClanBuffered(clan.id),
            ()=>window.SC2PulseReact.toggleClanBuffer(clan)
        );
    }

    static createToggleElement(buffered, toggle)
    {
        const toggleElement = ElementUtil.createTagButton("div", "table-image table-image-square background-cover team-buffer-toggle d-inline-block " + (buffered ? "remove" : "add"));
        toggleElement.addEventListener("click", toggle);
        return toggleElement;
    }

    static updateToggles()
    {
        BufferUtil.updateRowToggles("data-team-id", window.SC2PulseReact.isTeamBuffered);
        BufferUtil.updateRowToggles("data-clan-id", window.SC2PulseReact.isClanBuffered);
    }

    static updateRowToggles(idAttribute, isBuffered)
    {
        // React rows render their own toggles.
        document.querySelectorAll("tr[" + idAttribute + "] .team-buffer-toggle:not([data-react-root] *)")
            .forEach(toggle=>{
                const buffered = isBuffered(Number(toggle.closest("tr").getAttribute(idAttribute)));
                toggle.classList.toggle("remove", buffered);
                toggle.classList.toggle("add", !buffered);
            });
    }

    static enhance()
    {
        // Dispatched by the React buffer (legacy-bridge/legacyBuffer).
        window.addEventListener("sc2pulse:bufferchange", BufferUtil.updateToggles);
    }

}
