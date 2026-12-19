import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from config.models import Achievement, Body

FIXTURE = Path(__file__).resolve().parents[2] / 'fixtures' / 'achievements.json'


class Command(BaseCommand):
    help = (
        "Add achievements from config/fixtures/achievements.json. The body is matched by "
        "name (case-insensitive); an achievement with the same body and title is skipped, "
        "so it is safe to re-run. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Show what would change without saving.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        with open(FIXTURE, encoding='utf-8') as f:
            rows = json.load(f)

        created = skipped = 0
        with transaction.atomic():
            for row in rows:
                body = Body.objects.filter(name__iexact=row['body']).first()
                if body is None:
                    raise CommandError(f"No body named {row['body']!r}; add it in the admin first.")
                if Achievement.objects.filter(body=body, title=row['title']).exists():
                    skipped += 1
                    self.stdout.write(f"  = exists  {row['title']}")
                    continue
                created += 1
                self.stdout.write(f"  + create  {row['date']}  {row['title']}")
                if not dry:
                    Achievement.objects.create(
                        body=body, date=row['date'], title=row['title'], description=row['description'])
            if dry:
                transaction.set_rollback(True)

        prefix = 'DRY RUN, nothing saved. ' if dry else ''
        self.stdout.write(self.style.SUCCESS(f"{prefix}{created} created, {skipped} already there."))
