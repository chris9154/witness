REPLACEMENTS = [
    ("...", ", "),
    ("…", ", "),
    (":", ","),
    (" - ", ", "),
    (";", ", "),
    ("—", "-"),
    ("–", "-"),
    (" ,", ","),
    ("“", '"'),
    ("”", '"'),
    ("‘", "'"),
    ("’", "'"),
]
SENTENCE_ENDS = (".", "!", "?", "-", ",")


def normalize_punctuation(text, replacements=REPLACEMENTS, sentence_ends=SENTENCE_ENDS):
    if len(text) == 0:
        return "You need to add some text for me to talk."
    if text[0].islower():
        text = text[0].upper() + text[1:]
    text = " ".join(text.split())
    for old, new in replacements:
        text = text.replace(old, new)
    text = text.rstrip(" ")
    return text if text.endswith(sentence_ends) else text + "."
