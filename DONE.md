<!-- built by scripts/pages.mjs from docs/notes/DONE.md – edit that file, not this one -->

# Done and learned

<p align="center"><img src="docs/pages/done.svg" width="100%" alt="The Trophy Room: everything finished and what it taught us"></p>

<p align="center"><a href="#games">Game by game</a> · <a href="#lessons">What we learned</a> · <a href="#mistakes">Mistakes we fixed</a> &nbsp;|&nbsp; <a href="GOALS.md">Goals</a> · <a href="PATCHNOTES.md">Patch notes</a></p>

<p align="center"><img src="docs/pages/done-shelf.svg" width="100%" alt="On the shelf: Wolkenkurbel (1), Die zersplitterte Krone (2), Glutruine (4), Donnerbalken (3), Zinnenwacht (1), Eichhörnchenalarm (3), Schnappalarm (1), Seeschlacht (2), Flutwacht (3), Farbblitz (2), Hoppelstumpf (4), Stadtgold (9), Orakel (8), Platform (9), Profile and coins (5)"></p>

<a name="games"></a>

<p><img src="docs/pages/done-games.svg" width="100%" alt="Game by game"></p>

<p><a href="docs/pages/done-lately.md"><img src="docs/pages/done-lately.svg" width="100%" alt="Lately"></a></p>

<p><a href="docs/pages/done-wolkenkurbel.md"><img src="docs/pages/done-wolkenkurbel.svg" width="100%" alt="Wolkenkurbel"></a></p>

<p><a href="docs/pages/done-die-zersplitterte-krone.md"><img src="docs/pages/done-die-zersplitterte-krone.svg" width="100%" alt="Die zersplitterte Krone"></a></p>

<p><a href="docs/pages/done-glutruine.md"><img src="docs/pages/done-glutruine.svg" width="100%" alt="Glutruine"></a></p>

<p><a href="docs/pages/done-donnerbalken.md"><img src="docs/pages/done-donnerbalken.svg" width="100%" alt="Donnerbalken"></a></p>

<p><a href="docs/pages/done-zinnenwacht.md"><img src="docs/pages/done-zinnenwacht.svg" width="100%" alt="Zinnenwacht"></a></p>

<p><a href="docs/pages/done-eichh-rnchenalarm.md"><img src="docs/pages/done-eichh-rnchenalarm.svg" width="100%" alt="Eichhörnchenalarm"></a></p>

<p><a href="docs/pages/done-schnappalarm.md"><img src="docs/pages/done-schnappalarm.svg" width="100%" alt="Schnappalarm"></a></p>

<p><a href="docs/pages/done-seeschlacht.md"><img src="docs/pages/done-seeschlacht.svg" width="100%" alt="Seeschlacht"></a></p>

<p><a href="docs/pages/done-flutwacht.md"><img src="docs/pages/done-flutwacht.svg" width="100%" alt="Flutwacht"></a></p>

<p><a href="docs/pages/done-farbblitz.md"><img src="docs/pages/done-farbblitz.svg" width="100%" alt="Farbblitz"></a></p>

<p><a href="docs/pages/done-hoppelstumpf.md"><img src="docs/pages/done-hoppelstumpf.svg" width="100%" alt="Hoppelstumpf"></a></p>

<p><a href="docs/pages/done-stadtgold.md"><img src="docs/pages/done-stadtgold.svg" width="100%" alt="Stadtgold"></a></p>

<p><a href="docs/pages/done-orakel.md"><img src="docs/pages/done-orakel.svg" width="100%" alt="Orakel"></a></p>

<p><a href="docs/pages/done-platform.md"><img src="docs/pages/done-platform.svg" width="100%" alt="Platform"></a></p>

<p><a href="docs/pages/done-profile-and-coins.md"><img src="docs/pages/done-profile-and-coins.svg" width="100%" alt="Profile and coins"></a></p>

<a name="lessons"></a>

<p><img src="docs/pages/done-lessons.svg" width="100%" alt="What we learned"></p>

<table>
<tr>
<td width="33%" valign="top">💡 <b>Every new database table</b><br>needs row level security before it ships, and the browser is never trusted (supabase/accounts.sql shows how).</td>
<td width="33%" valign="top">💡 <b>Ask before big things</b><br>Redesigns, new looks and new games go faster when the plan and a preview (Blender render or a sketch of the options) are agreed first.</td>
<td width="33%" valign="top">💡 <b>Animation decides the turn</b><br>A turn may only start once everything before it has visibly finished (the bot's piece walked, the die landed, the rabbit hopped, the trick was swept). Bots wait for the same animation time (<code>animTime</code>, <code>busyUntil</code>), the HUD waits for its event queue.</td>
</tr>
<tr>
<td width="33%" valign="top">💡 <b>Blender to game</b><br>glTF export carries no materials, so every mesh is named <code>&lt;part&gt;_&lt;kind&gt;</code> and the game picks the material from the kind. Vertex colours carry the colour and the baked shading.</td>
<td width="33%" valign="top">💡 <b>Fixed random seeds</b><br>keep the city's layout stable (<code>Random(7)</code>); new detail code needs its own random stream, or the towers move and the colliders no longer match.</td>
<td width="33%" valign="top">💡 <b>Speed in Blender</b><br>build primitives from cached templates; calling <code>bmesh.ops.create_*</code> on huge meshes made the export take 25 minutes.</td>
</tr>
<tr>
<td width="33%" valign="top">💡 <b>Phones first-class</b><br>every screen needs its own phone layout check (strip instead of table, bottom sheets, camera limits).</td>
<td width="33%" valign="top">💡 <b>Hidden information stays on the host</b><br>Each player gets their own view (<code>viewFor</code>, <code>eventsFor</code>), so nobody's browser ever has other hands.</td>
<td width="33%" valign="top">💡 <b>Editing files</b><br>shell one-liners break <code>\n</code> inside strings, and most files are CRLF; use the edit tool or a small script that keeps the line endings.</td>
</tr>
</table>

<a name="mistakes"></a>

<p><img src="docs/pages/done-mistakes.svg" width="100%" alt="Mistakes we fixed"></p>

<p><a href="docs/pages/done-cases.md"><img src="docs/pages/done-cases.svg" width="100%" alt="The case files"></a></p>
