# LCP editor

> [!WARNING]
> **This project is entirely AI slop.** An LLM (Claude) wrote all of it: the
> code, the tests, the workflow and this README. Do not assume that a person has
> reviewed any of it. Keep a copy of every pack that you care about.

Use it in the browser: <https://disconsented.github.io/lcp-editor/>

Source: <https://github.com/disconsented/lcp-editor>

This is an unofficial tool. It is not affiliated with Massif Press.

An editor for the GM side of Lancer content packs (`.lcp`): NPC classes,
templates and features, plus tags, statuses, sitreps, environments, tables and
the manifest. Player content (frames, systems, talents) is out of scope.

## Compared with the official editor

Massif Press has an official
[LCP editor](https://github.com/massif-press/cc-lcp-editor)
([hosted](https://cc-lcp-editor.netlify.app/)). **If you make player content,
use that one.** This table is from its version 0.3.7, read on 2026-12-31. It
comes from the source and the hosted bundle, not from a full test of the app.

|                             | This editor                               | Official editor                                              |
| --------------------------- | ----------------------------------------- | ------------------------------------------------------------ |
| Frames, weapons, talents... | No                                        | Yes                                                          |
| NPC classes and templates   | Yes                                       | Hidden. The home page says GM support comes with COMP/CON V3 |
| Eidolons                    | No                                        | Hidden, with the NPC editors                                 |
| Sitreps, environments       | Yes                                       | Hidden, with the NPC editors                                 |
| Where your work is          | Saved on each change (browser or folder)  | In memory until you export. We found no autosave             |
| Undo and redo               | Yes                                       | We found none                                                |
| Checks                      | Schemas, references, ID clashes           | Duplicate and missing IDs, manifest fields, unknown tags     |
| IDs                         | From names, and references follow renames | "Standardize IDs" and "Replace ID" tools                     |
| Export for Foundry (V2 NPC) | Yes                                       | We found none                                                |
| Edit files on disk, or LLM  | Yes, with the local server                | No                                                           |
| Maintained by people        | No                                        | Yes                                                          |

## In the browser

The hosted version keeps one pack in your browser (IndexedDB). Nothing is
uploaded. If you clear the site data, the pack is gone, so export the `.lcp` to
keep a copy. **Import .lcp** replaces the pack, and **New pack** empties it.

The folder features below need the local server.

## Local server

The local server works on an unzipped pack folder. The folder is the source of
truth: the editor writes each change to its file at once, and shows changes that
other programs make to the folder (an LLM, a text editor, `git checkout`) without
a reload.

```sh
npm install
npm run edit -- ./my-pack                 # edit ./my-pack (made if missing)
npm run edit -- ./my-pack --deps ./packs  # also offer tags/templates from other packs
```

Open http://localhost:5173. To start from an existing `.lcp`, use **Import .lcp**
(it replaces the folder contents) or `npm run lcp -- unpack file.lcp ./my-pack`.

Keys: `Ctrl+K` go to any record, `Alt+1`..`Alt+5` add a trait/system/reaction/
tech/weapon to the open template or class, `Alt+↑/↓` next/previous feature,
`Ctrl+D` duplicate, `Ctrl+Z`/`Ctrl+Shift+Z` undo/redo, `Ctrl+S` save now.

Prose fields (effects, descriptions, flavor) use a rich text editor that
stores the HTML Comp/Con and Foundry render: `<b>`, `<i>`, `<u>`, `<s>`, `<br>`
for Enter, lists, and the HORUS styles (`<code class="horus">`,
`<span class="horus--subtle">`; `horus--very--subtle` shows in Foundry only and
`ra-quiet` in Comp/Con only). `</>` edits the HTML directly. Dropdowns list every
known option and also take any typed value. Tiered values (stats, damage,
accuracy) are one value for all tiers or one per tier; typing `2/3/4` in the
flat box splits it.

Actions, bonuses, active effects, deployables and synergies have their own
forms. Weapon `on_hit`/`on_crit` and other `on_*` effects open as structured
forms, and empty forms write nothing. "Use plain text" switches a field to text;
text that is already in the pack stays plain until you convert it. "+ Damage",
"+ Status" and the other add buttons show only the parts a record does not have
yet. Keys the forms do not know are kept as they are.

### IDs

You do not type IDs. Set **Item prefix** in Pack settings once; new records get
IDs from their names:

| Record   | ID                              | File                        |
| -------- | ------------------------------- | --------------------------- |
| Template | `npct_<prefix>_<name>`          | `npct_<prefix>_<name>.json` |
| Class    | `npcc_<prefix>_<name>`          | `npcc_<prefix>_<name>.json` |
| Feature  | `npcf_<prefix>_<parent>_<name>` | in its parent's file        |
| Tag      | `tg_<prefix>_<name>`            | `tags.json`                 |
| Sitrep   | `sitrep_<prefix>_<name>`        | `sitreps.json`              |

An ID marked **auto** follows its name. When it changes, every reference in the
pack follows it, and a collection file moves to the matching name. An ID you set
by hand is **fixed** and stays put; `↺` returns it to the derived ID.

### Formats

The editor works on the V3 layout that Comp/Con reads: one `npct_*.json` or
`npcc_*.json` per template or class, holding the head record and its features
(`base: true` for base features). A pack in the V2 layout (`npc_templates.json`,
`npc_classes.json`, `npc_features.json`) shows a **Convert folder to V3** button.

**Export V2** writes the V2 layout that foundryvtt-lancer imports: capitalised
feature types, `origin` objects, tiered `damage` arrays, text `on_hit`, and flat
`bonus` objects. Fields V2 cannot hold are kept where possible and reported.

## Editing with an LLM

Run the editor, point the LLM at the pack folder, and watch its changes appear.
Give it this loop:

1. Edit the JSON files in the pack folder. Keep the V3 layout described above.
2. Run `npm run lcp -- validate <pack-dir>` and fix every `error` line. Each line
   is `file/json/pointer: severity: message`.

If the LLM writes a file while you have an unsaved edit to the same file, the
editor asks which version to keep. A file with a syntax error shows as an issue
and the editor keeps the last good version until it is fixed.

## Command line

```sh
npm run lcp -- validate <dir|file.lcp>
npm run lcp -- convert <dir|file.lcp> --to v3|v2 [--out <dir|file.lcp>]
npm run lcp -- pack <dir> [file.lcp]
npm run lcp -- unpack <file.lcp> <dir>
```

## Where the rules come from

- `schemas/` is vendored from
  [vscode-comp-con-content-authoring](https://github.com/massif-press/vscode-comp-con-content-authoring).
  Types in `src/lib/schema/generated/` come from it (`npm run gen:schemas`).
  Where Comp/Con accepts more than the schema, `patch()` in
  `src/lib/schema/validate.ts` widens it, with a pointer to the Comp/Con code.
- V3 loading rules follow Comp/Con's `src/io/ContentPackParser.ts`.
- V2 output follows foundryvtt-lancer's `src/module/util/lcps.ts` and
  `src/module/models/items/npc_feature.ts`.
- Core tags, statuses and NPC IDs are Massif Press content. This repository and
  the site do not include them. The editor and `validate` fetch them at start
  from `@massif/lancer-data` (jsDelivr) and the Comp/Con locale files (GitHub).
  Without them, those tags and checks are missing.

## Development

```sh
npm run test:unit -- --run   # Vitest: converter, IDs, ops, validator, pack folder
npm run test:e2e             # Playwright: live reload, disk writes, renames, export
npm run test:pages           # Playwright: the static build, with browser storage
npm run build                # static site in build/ (set BASE_PATH for a subfolder)
npm run check                # svelte-check
npm run lint
```

A push to `main` runs `.github/workflows/pages.yml`, which tests, builds and
deploys the site to GitHub Pages.

## License

[GPL-3.0-only](LICENSE). `schemas/` keeps its own [MIT license](schemas/LICENSE).
The tests download Massif Press content (`dustgrave-data`), which the GPL does
not cover.
