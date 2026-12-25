function fail(why) {
    print FILENAME ":" FNR ": " why > "/dev/stderr"
    failed = 1
    exit 1
}

function plain(s) {
    gsub(/\\-/, "-", s)
    gsub(/\\e/, "\001", s)
    if (index(s, "\\")) fail("tools/manual.awk does not know the escape in " s)
    gsub(/\001/, "\\", s)
    return s
}

function prose(s) {
    s = plain(s)
    gsub(/[*_<>`]/, "\\\\&", s)
    return s
}

function title(s) { return substr(s, 1, 1) tolower(substr(s, 2)) }

function anchor(s) {
    s = tolower(s)
    gsub(/[^a-z0-9 -]/, "", s)
    gsub(/ /, "-", s)
    return s
}

function split_words(s,    c, word, inside, was_quoted) {
    count = 0
    word = ""
    for (s = s " "; s != ""; s = substr(s, 2)) {
        c = substr(s, 1, 1)
        if (c == "\"" && (inside || word == "")) {
            inside = !inside
            was_quoted = 1
        } else if (c != " " || inside) {
            word = word c
        } else if (word != "" || was_quoted) {
            words[++count] = word
            word = ""
            was_quoted = 0
        }
    }
}

function close_span() {
    if (span == "code") line = line "`" held "`"
    if (span == "italic") line = line "*" held "*"
    if (span == "text") line = line held
    span = held = ""
}

function add(kind, s, is_glued) {
    if (kind == "code" && span == "code") {
        held = held (is_glued ? "" : " ") s
        return
    }
    close_span()
    if (line != "" && !is_glued) line = line " "
    span = kind
    held = s
}

function add_word(kind, word, is_glued) {
    if (kind == "code") add("code", plain(word), is_glued)
    else if (kind == "italic") add("italic", prose(word), is_glued)
    else if (kind == "link") add("text", "[" title(word) "](#" anchor(word) ")", is_glued)
    else if (kind == "address") add("text", "<" word ">", is_glued)
    else add("text", prose(word), is_glued)
}

function inline(from,    i, word, kind, dashes, is_glued) {
    line = span = held = dashes = ""
    kind = "text"
    is_glued = 0
    for (i = from; i <= count; i++) {
        word = words[i]
        if (word == "Fl") {
            kind = "code"
            dashes = dashes "-"
            continue
        }
        if (dashes != "" && (word in KINDS || word ~ PUNCTUATION)) {
            add("code", dashes, is_glued)
            dashes = ""
        }
        if (word == "Ns") {
            is_glued = 1
            continue
        }
        if (word == "Nm") word = "witness"
        else if (word in KINDS) {
            kind = KINDS[word]
            continue
        }
        if (word ~ PUNCTUATION) add("text", word, word != "|")
        else if (word == "witness" && words[i] == "Nm") add("code", word, is_glued)
        else add_word(kind, dashes word, is_glued)
        dashes = ""
        is_glued = 0
    }
    if (dashes != "") add("code", dashes, is_glued)
    close_span()
    return line
}

function put(s,    margin) {
    margin = depth ? sprintf("%" 2 * depth "s", "") : ""
    if (item != "") {
        margin = substr(margin, 3) item
        item = ""
    }
    if (wants_gap && lines) page[++lines] = ""
    wants_gap = 0
    page[++lines] = margin s
}

function heading(level, s) {
    wants_gap = 1
    put(substr("###", 1, level) " " s)
    wants_gap = 1
    contents[++entries] = substr("  ", 1, 2 * (level - 2)) "- [" s "](#" anchor(s) ")"
}

function add_usage(    i, s, dashes) {
    for (i = words[1] == "Op" ? 2 : 1; i <= count; i++) {
        if (words[i] == "Fl") dashes = dashes "-"
        else if (words[i] != "Ar" && words[i] != "Cm") {
            s = s (s == "" ? "" : " ") dashes words[i]
            dashes = ""
        }
    }
    if (words[1] == "Op") s = "[" s "]"
    if (length(usage " " s) > 78) {
        put(usage)
        usage = "       "
    }
    usage = usage " " s
}

function row(    i, s) {
    s = "|"
    for (i = 2; i <= count; i++) {
        if (words[i] != "Sy") s = s " " (words[i] == "Ta" ? "|" : prose(words[i]))
    }
    return s " |"
}

function rule(    i, s) {
    s = "|---|"
    for (i = 2; i <= count; i++) if (words[i] == "Ta") s = s "---|"
    return s
}

function begin_list() {
    lists++
    list[lists] = words[2]
    is_compact[lists] = $0 ~ / -compact/
    items[lists] = 0
    if (list[lists] != "-column") depth++
    wants_gap = lists == 1 || !is_compact[lists]
}

function end_list() {
    if (list[lists] != "-column") depth--
    lists--
    wants_gap = 1
}

function add_item() {
    items[lists]++
    if (list[lists] == "-column") {
        put(row())
        if (items[lists] == 1) put(rule())
        return
    }
    if (items[lists] > 1) wants_gap = list[lists] == "-tag" && !is_compact[lists]
    item = "- "
    if (list[lists] == "-tag") put(inline(2) "<br>")
}

BEGIN {
    split("Cm Li Ql Pa Ev", code, " ")
    for (i in code) KINDS[code[i]] = "code"
    KINDS["Fl"] = KINDS["Nm"] = "code"
    KINDS["Ar"] = "italic"
    KINDS["Sx"] = "link"
    KINDS["Lk"] = "address"
    KINDS["An"] = "text"
    PUNCTUATION = "^[].,:;)|]$"
}

/^\.Ed$/ {
    put("```")
    is_literal = 0
    wants_gap = 1
    next
}

is_literal {
    put(plain($0))
    next
}

/^[^.]/ {
    put(prose($0))
    next
}

{
    split_words(substr($0, 2))
    macro = words[1]
}

macro ~ /^(Dd|Dt|Os|Nd)$/ { next }

macro == "Sh" {
    if (usage != "") {
        put(usage)
        put("```")
        usage = ""
    }
    section = title(substr($0, 5))
    if (section != "Name") heading(2, section)
    if (section == "Synopsis") put("```text")
    next
}

section == "Name" { next }

section == "Synopsis" && macro == "Nm" {
    if (usage != "") put(usage)
    usage = "witness"
    next
}

section == "Synopsis" { add_usage(); next }
macro == "Ss" { heading(3, substr($0, 5)); next }
macro == "Pp" { wants_gap = 1; next }
macro == "Bl" { begin_list(); next }
macro == "El" { end_list(); next }
macro == "It" { add_item(); next }

macro == "Bd" {
    wants_gap = 1
    put("```sh")
    is_literal = 1
    next
}

macro == "Xr" {
    put("`" words[2] "`" words[4])
    next
}

macro in KINDS { put(inline(1)); next }

{ fail("tools/manual.awk does not know ." macro) }

END {
    if (failed) exit 1
    print "# Manual"
    print ""
    print "The manual page of `witness`, for reading here. In a terminal: `man ./man/witness.1`."
    print ""
    for (i = 1; i <= entries; i++) print contents[i]
    print ""
    for (i = 1; i <= lines; i++) print page[i]
}
