# Test fixtures

`dustgrave/` is a clone of https://github.com/massif-press/dustgrave-data at a
fixed commit. It is Massif Press content, used here only as test input, and this
repository does not include it. `npm run test:unit` gets it (`npm run fixtures`).
It uses the V2 file layout with some V3 feature fields, which makes it a good
converter test.

`v2-classic/` is hand-written to the V2 schemas (`schemas/npc_*.schema.json`):
origin objects, capitalised types, `damage` arrays and flat `bonus` objects.

`v3/` is hand-written to the V3 schemas (`schemas/npc_v3/`).
