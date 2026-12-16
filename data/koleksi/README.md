# Koleksi (law collections)

A collection groups one law with the laws that amend it and the laws it replaced, under the
name people use for it ("UU ITE", "UU Minerba"). One file per named collection:

```yaml
slug: ite                       # URL: /koleksi/ite/
name: UU ITE                    # the common short name
title: Informasi dan Transaksi Elektronik
base: uu_11_2008                # the law the others amend
aliases: [ite]                  # extra search words
members: []                     # optional: laws to add that the relations do not link
```

Members are worked out from `relationships` in the law records (`hukum-rapih relations`):
the base law, every law that amends it, and the laws it revoked. Amended laws without a file
here get an unnamed collection automatically, titled after their subject.

A law keeps a collection of its own when it has amendments, even when a later law replaced it
(decision 0058). The later law's strip and steps list the laws its base replaced on the same
matter, one before the other (`lineage` and `_replaced` in
`pipeline/src/hukum_rapih/corpus/koleksi.py`): UU 23/2014 on Pemerintahan Daerah goes back to
UU 22/1948, each linking to that law's own page. A replaced law is one the base revoked whose
subject holds every word of the base's own, or whose words the base's subject all holds (Haji,
then Haji dan Umrah), framing words left out. A law about another law ("Pencabutan …") replaces
none. A collection holds only the
versions of its base law. A law that only revokes another without saying so in its text
(UU 22/1948 replaces UU 1/1945 in its Penjelasan alone) is not linked.
