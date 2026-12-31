# Test fixtures

`dustgrave/` is a git submodule of
https://github.com/massif-press/dustgrave-data. It is Massif Press content, used
here only as test input, and the GPL of this repository does not cover it. It
uses the V2 file layout with some V3 feature fields, which makes it a good
converter test. Get it with `git submodule update --init`.

`v2-classic/` is hand-written to the V2 schemas (`schemas/npc_*.schema.json`):
origin objects, capitalised types, `damage` arrays and flat `bonus` objects.

`v3/` is hand-written to the V3 schemas (`schemas/npc_v3/`).
