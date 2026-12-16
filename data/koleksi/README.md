# Koleksi (law collections)

A collection groups one law with the laws that amend it, under the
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
(decision 0058). A collection holds only the versions of its base law: the strip is "Teks asli"
and then each amendment, never a row for another law.

Amended and revoked are stated in the record (`amends`, `amended_by`, `revokes`, `revoked_by`)
and are all the law page says about how laws relate. "Replaced" is not modelled: a law that
replaces another says in its text that it revokes it, so the page words it as "Mencabut" and
"Dicabut oleh", each a link to that law's own page. A law that only revokes another without
saying so in its text (UU 22/1948 replaces UU 1/1945 in its Penjelasan alone) is not linked.
