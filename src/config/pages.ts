/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "probestunde-buchen": {
    "slug": "probestunde-buchen",
    "shape": "entry",
    "frame": {
      "link": null
    },
    "sources": [
      {
        "role": "subject",
        "entity": "lehrkraefte",
        "parentRef": null,
        "mode": "all",
        "conditions": [
          {
            "field": "aktiv",
            "value": true
          }
        ],
        "maxRecords": null,
        "title": "lehrkraft_nachname",
        "body": [
          "lehrkraft_vorname"
        ],
        "scopedByDoor": false,
        "answers": [
          {
            "field": "instrumente",
            "answer": "instrument"
          }
        ]
      },
      {
        "role": "entries",
        "entity": "probestunden_buchungen",
        "columns": [
          "termin",
          "status"
        ],
        "by": "shown",
        "ref": "lehrkraft"
      },
      {
        "role": "display",
        "entity": "probestundenzeiten",
        "columns": [
          "lehrkraft",
          "wochentag",
          "startzeit",
          "dauer_minuten"
        ],
        "title": "startzeit",
        "sort": null,
        "refs": {
          "lehrkraft": {
            "entity": "lehrkraefte",
            "title": "lehrkraft_nachname"
          }
        },
        "by": {
          "via": "lehrkraft",
          "on": "lehrkraft",
          "label": "Lehrkraft"
        }
      },
      {
        "role": "display",
        "entity": "sperrzeiten",
        "columns": [
          "bezeichnung",
          "art",
          "startdatum",
          "enddatum"
        ],
        "title": "bezeichnung",
        "sort": "startdatum"
      }
    ],
    "creates": [
      {
        "role": "main",
        "entity": "probestunden_buchungen",
        "fields": [
          {
            "key": "instrument",
            "required": true
          },
          {
            "key": "termin",
            "required": true,
            "taken": {
              "with": [
                "lehrkraft"
              ],
              "statusField": "status",
              "free": [
                "abgesagt",
                "abgelehnt"
              ]
            },
            "window": {
              "earliestHours": 48,
              "latestDays": 42
            }
          },
          {
            "key": "schueler_vorname",
            "required": true
          },
          {
            "key": "schueler_nachname",
            "required": true
          },
          {
            "key": "geburtsdatum",
            "required": true
          },
          {
            "key": "vorkenntnisse",
            "required": true
          },
          {
            "key": "bisher_gespielt",
            "required": true,
            "when": {
              "field": "vorkenntnisse",
              "values": [
                "fortgeschritten"
              ],
              "op": "in"
            }
          },
          {
            "key": "email",
            "required": true
          },
          {
            "key": "telefon",
            "required": true
          },
          {
            "key": "eb_vorname",
            "required": true,
            "when": {
              "field": "geburtsdatum",
              "values": [
                "18"
              ],
              "op": "lt"
            }
          },
          {
            "key": "eb_nachname",
            "required": true,
            "when": {
              "field": "geburtsdatum",
              "values": [
                "18"
              ],
              "op": "lt"
            }
          },
          {
            "key": "einverstaendnis",
            "required": true,
            "when": {
              "field": "geburtsdatum",
              "values": [
                "18"
              ],
              "op": "lt"
            }
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": null,
        "shownRef": "lehrkraft",
        "customBlocks": [
          {
            "id": "freie_termine",
            "kind": "display",
            "binds": "",
            "fields": [],
            "uses": [
              "probestundenzeiten",
              "sperrzeiten",
              "probestunden_buchungen"
            ],
            "place": "after"
          }
        ]
      }
    ],
    "selections": [
      {
        "kind": "one",
        "field": "lehrkraft",
        "source": "lehrkraefte"
      }
    ],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {
      "lehrkraefte": [
        "aktiv",
        "instrumente"
      ],
      "probestunden_buchungen": [
        "lehrkraft",
        "termin",
        "status"
      ],
      "probestundenzeiten": [
        "lehrkraft"
      ]
    },
    "choices": []
  }
};
