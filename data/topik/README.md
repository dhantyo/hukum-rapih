# Topik (tags)

Tags group laws, nested from broad to narrow (decision 0064). There are three levels:

1. **BPK's subjects.** The `subjek` of each law record, as peraturan.bpk.go.id prints it
   ("PERTAMBANGAN MIGAS, MINERAL DAN ENERGI"), is a top topic, with no file. A law with
   several subjects is in each.
2. **Topic files.** A file without `law` adds a topic of its own, below another topic or at
   the top:

   ```yaml
   slug: tambang                   # URL: /topik/tambang/
   name: Pertambangan              # shown as written
   parent: pertambangan-migas-mineral-dan-energi   # optional: the topic above
   laws: [uu_30_2007]              # each law comes with its family (below)
   ```

3. **A law's own tag.** A file with `law` names one law and the laws that amend it, under the
   name people use for them ("UU ITE", "UU Minerba"). It has no topic page: its name links the
   law's page (decision 0038).

   ```yaml
   slug: ite
   name: UU ITE                    # the common short name
   title: Informasi dan Transaksi Elektronik
   law: uu_11_2008                 # the law the others amend
   parent: telekomunikasi-informatika-siber-dan-internet   # optional: the topic above
   aliases: [ite]                  # extra search words
   members: []                     # optional: laws to add that the relations do not link
   ```

A file has `law` or `laws`, never both. A topic's slug must not repeat a BPK subject's slug
(`slugify` of its name) or another topic's. A `parent` must name a topic, never a law's tag.
Reading the corpus fails on any of these (`corpus/topik.py`, `tag_files.py`).

## A law's family

The members of a law's tag come from `relationships` in the law records (`hukum-rapih
relations`): the law, every law that amends it, and the laws it revoked. A law that is amended
and has no file here gets an unnamed tag automatically, titled after its subject. A topic that
names a law in `laws` takes in that law's tag without the laws it revoked.

A law keeps a tag of its own when it has amendments, even when a later law replaced it
(decision 0058). The tag holds only the versions of its law: the strip is "Teks asli" and then
each amendment, never a row for another law.

Amended and revoked are stated in the record (`amends`, `amended_by`, `revokes`, `revoked_by`)
and are all the law page says about how laws relate. "Replaced" is not modelled: a law that
replaces another says in its text that it revokes it, so the page words it as "Mencabut" and
"Dicabut oleh", each a link to that law's own page. A law that only revokes another without
saying so in its text (UU 22/1948 replaces UU 1/1945 in its Penjelasan alone) is not linked.
