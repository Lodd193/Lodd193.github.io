# Code from other people

| File | From | Version | Licence |
|---|---|---|---|
| `goatcounter.js` | [public/count.js in GoatCounter](https://github.com/arp242/goatcounter/blob/v2.7.0/public/count.js) | 2.7.0 | ISC |

`visits.js` loads `goatcounter.js` to count visits. The copy is kept here so that another site can't change the code that runs on this one. It still sends each count to GoatCounter, as `privacy.html` explains. GoatCounter [says a copy is fine](https://github.com/arp242/goatcounter/blob/main/tpl/help/countjs-host.md) and will keep working.

Don't edit the copy. A test in `visits.test.js` fails if it changes. To update it, download the file from a newer release, read what changed, check that `privacy.html` is still true, then put the new version here and the new fingerprint in the test. `sha256sum vendor/goatcounter.js` prints the fingerprint.
