# 0106 Free legal aid from BPHN's list

Date: 2026-12-28

## What

- The site lists the legal aid organisations (OBH) accredited by the government, from the list of BPHN, Kementerian Hukum: `data/bantuan-hukum/obh.yaml`, as printed, with the day it was copied.
- The phone numbers and emails are shown on the site but are not in the public repository. `import-obh` writes them to `data/bantuan-hukum/kontak.yaml`, which git ignores; the deploy fetches that file from `private/bantuan-hukum/kontak.yaml` in the R2 bucket, which the site does not serve. A checkout without the file builds the pages without contacts.
- `/bantuan-hukum/` explains who gets free legal aid and how to apply, from UU 16/2011, and lists the provinces. `/bantuan-hukum/<provinsi>/` lists that province's organisations with a field for a city or a name.
- The page stands under "Tanya" in the menu, beside the chat and the law firms (decision 0107), so a reader who opens one finds the others. The footer has the same three under "Butuh bantuan?" (adds to decision 0105), and in the breadcrumbs (decision 0099) both lists stand below "Tanya".
- The chat offers the list before the first question and under its newest answer, unless it has asked something back. The reader picks a province; picking asks no AI.
- The order is BPHN's and is not a ranking. The page says so, and says that the site takes no payment from the organisations.
- BPHN's page asks visitors to prove they are human. We do not get around that: a person saves the pages and `import-obh` reads them (`docs/sources.md`). A list with a missing page is refused.
- Provinces are BPHN's, not worked out from the addresses. The export writes their names in the usual case ("Jawa Timur"); `data/` keeps the capitals of the list. It has no Papua provinces newer than Papua Barat, and lists an organisation in Tarakan under Kalimantan Timur; the page says where to look.
- A phone number is shown as printed and can be dialled only when it is one whole number.

## Why not matched to the reader's problem

BPHN's list has no field for the kind of case an organisation takes. Guessing it from a name would send people to the wrong place, so the list is narrowed by place only.

## Why the contacts are not in the repository

Most emails are at free providers and nearly every organisation lists a mobile number, so many are one person's own. Under UU 27/2022 a person can ask to have their data deleted (Pasal 8 and 43). The history of `data/` is never rewritten, and CC0 invites copies, so a contact committed once could not be taken back. Law firms (decision 0107) are different: theirs are office contacts from their own sites.

## What we gave up

- Contacts under version control: whoever imports a new list also uploads `kontak.yaml` to R2.

- A list that updates itself: it is as old as the last saved copy, and the page shows that date.
- Ranked lists of law firms: the rankings of legal directories belong to them.
