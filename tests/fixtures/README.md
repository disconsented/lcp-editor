# Test fixtures

`dustgrave/` is copied from https://github.com/massif-press/dustgrave-data
(commit 2f14289134a13561e9c59af9f250eaa17663cfef, `lib/`). It is Massif Press
content, used here only as test input. It uses the V2 file layout with some V3
feature fields, which makes it a good converter test.

`v2-classic/` is hand-written to the V2 schemas (`schemas/npc_*.schema.json`):
origin objects, capitalised types, `damage` arrays and flat `bonus` objects.

`v3/` is hand-written to the V3 schemas (`schemas/npc_v3/`).
