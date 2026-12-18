import re

from django import template

register = template.Library()


@register.filter
def initials(name):
    """'Team Shunya' -> 'TS', 'SeDriCa' -> 'SE': first letters of up to two words."""
    words = [w for w in re.split(r'[\s\-_/&]+', str(name or '')) if w and w.lower() not in {'the', 'of', 'and'}]
    if not words:
        return ''
    if len(words) == 1:
        return words[0][:2].upper()
    return (words[0][0] + words[1][0]).upper()
