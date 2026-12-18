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

    static renderAccount(account)
    {
        return Util.isFakeBattleTag(account.battleTag) ? account.id : account.battleTag;
    }

}
