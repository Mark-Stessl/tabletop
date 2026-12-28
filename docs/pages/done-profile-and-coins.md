<!-- built by scripts/pages.mjs -->

<p><a href="../../DONE.md">← Done and learned</a></p>

<p><img src="done-profile-and-coins-top.svg" width="100%" alt="Profile and coins"></p>

- ✅ Profile page as an inventory: 45 avatars for all six games, all Stadtgold characters and Orakel card portraits among them and 27 colours; the animals and eight colours are free, locked ones can be looked at with their price
- ✅ A colour picker on the profile page
- ✅ The shop is open: every figure and every colour that is not free can be bought with coins.
- ✅ Coins: every finished match pays by place and length to signed-in players, shown at the end and in the profile; the amount is worked out in the database (needs supabase/accounts.sql run again)
- ✅ Accounts: optional Google sign-in with a profile name, sign-out and account deletion, row level security (supabase/accounts.sql); switched on and working on the deployed site
- ✅ Account safety: tried the usual attacks on the live site (strangers reading or changing data, other sign-up ways, forged tokens, redirects elsewhere); all refused. Sign-in codes work once, "Abmelden" ends the session everywhere; no passwords, so nothing to reset

**What it taught us**

- 🎲 A figure keeps its number for good, purchases point to it

<p><a href="../../DONE.md">← Done and learned</a></p>
