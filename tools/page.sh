#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../src/serve/page"

whole_page() {
    awk '
        function contents(name,    is_font, command, line, all, gap) {
            is_font = name ~ /\.woff2$/
            command = (is_font ? "base64 < " : "cat ") name
            while ((command | getline line) > 0) {
                all = all gap filled(line)
                gap = is_font ? "" : "\n"
            }
            close(command)
            return all
        }

        function filled(line,    start, length_, name) {
            if (!match(line, /@[a-z0-9\/-]+\.[a-z0-9]+@/)) {
                return line
            }
            start = RSTART
            length_ = RLENGTH
            name = substr(line, start + 1, length_ - 2)
            return substr(line, 1, start - 1) contents(name) filled(substr(line, start + length_))
        }

        { print filled($0) }
    ' page.html
}

{
    printf 'namespace witness.serve.page\n\npub const TEXT: str = "'
    whole_page | sed -e 's/[\\"]/\\&/g' -e 's/\$/$$/g'
    printf '"\n'
} > ../page.blood
