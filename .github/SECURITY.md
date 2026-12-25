# Security

Please report a security problem privately: [open a draft advisory](https://github.com/chris9154/witness/security/advisories/new). Do not write about it in a public issue. Say which version you use (`witness --version`), on which system, and how to show the problem. Leave out private texts and recordings.

This is a small project without a fixed time for answers. Fixes go into the newest version only, and the [change log](../CHANGELOG.md) names them.

## What counts

- **The server.** `witness serve` listens on 127.0.0.1 only and refuses requests from other web pages. A page or another computer that gets through is a security problem.
- **Files from others.** Recordings, voice files (`.pt`, `.cbv`) and model files must not crash the program, write outside its folders or run code. A `.pt` file is read as data, and nothing in it is executed.
- **Downloads.** `witness get` uses HTTPS and compares every file with a SHA-256 that is part of the program. A way around that counts, and so does one around the checksums of a release.
- **The Python package**, where it starts the program or reads a file.

## What is known

- The server has no password. Every program and every user on the same computer can use it while it runs, and read what its page shows.
- Texts, speech and voices are kept unencrypted in your home folder.
