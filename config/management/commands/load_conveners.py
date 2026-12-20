import json
import re
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from config.models import Body, Member, TeamMember

FIXTURE = Path(__file__).resolve().parents[2] / 'fixtures' / 'conveners.json'


def norm(name):
    return re.sub(r'\s+', ' ', name or '').strip().lower()


class Command(BaseCommand):
    help = (
        "Replace each club's conveners with the list in config/fixtures/conveners.json. "
        "People who are already managers on the Team page are left out so nobody appears twice. "
        "Managers and any other members are not touched. Safe to re-run. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Show what would change without saving.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        with open(FIXTURE, encoding='utf-8') as f:
            clubs = json.load(f)
        managers = {norm(m.name) for m in TeamMember.objects.all()}

        with transaction.atomic():
            for club, names in clubs.items():
                body = Body.objects.filter(name__iexact=club).first()
                if body is None:
                    raise CommandError(f"No club named {club!r}; add it in the admin first.")
                people = [n for n in names if norm(n) not in managers]
                removed = Member.objects.filter(body=body, position__iexact='Convener')
                self.stdout.write(
                    f"  ~ {body.name}: {removed.count()} old conveners -> {len(people)} new "
                    f"({len(names) - len(people)} skipped as managers)"
                )
                if not dry:
                    removed.delete()
                    Member.objects.bulk_create([
                        Member(body=body, name=n, position='Convener', priority=i)
                        for i, n in enumerate(people, start=1)
                    ])
            if dry:
                transaction.set_rollback(True)
        self.stdout.write(self.style.SUCCESS(('DRY RUN, nothing saved. ' if dry else '') + 'Done.'))
