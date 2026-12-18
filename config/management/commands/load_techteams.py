import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from config.models import Body

FIXTURE = Path(__file__).resolve().parents[2] / 'fixtures' / 'techteams.json'
TECH_TEAM = 1  # Body.type value for tech teams

# Fields copied onto a team. Links are only set when the fixture has a real
# value, so an existing link is never blanked out.
FIELDS = ('name', 'short_description', 'description', 'contact_email',
          'website', 'linkedin', 'instagram', 'github')


class Command(BaseCommand):
    help = (
        "Update tech team details from config/fixtures/techteams.json: matches existing "
        "tech teams by name (case-insensitive) and creates the ones that are missing. "
        "Safe to re-run; never touches uploaded logos. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Show what would change without saving.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        with open(FIXTURE, encoding='utf-8') as f:
            rows = json.load(f)

        created = updated = unchanged = 0
        with transaction.atomic():
            for row in rows:
                team = Body.objects.filter(type=TECH_TEAM, name__iexact=row['match']).first()
                values = {k: row[k] for k in FIELDS if row.get(k)}
                if team is None:
                    created += 1
                    self.stdout.write(f"  + create  {row['name']}")
                    if not dry:
                        # logo stays empty until one is uploaded in the admin
                        Body.objects.create(type=TECH_TEAM, logo='', **values)
                    continue

                changed = [k for k, v in values.items() if getattr(team, k) != v]
                if not changed:
                    unchanged += 1
                    self.stdout.write(f"  = same    {team.name}")
                    continue
                updated += 1
                self.stdout.write(f"  ~ update  {team.name}  ({', '.join(changed)})")
                if not dry:
                    for k in changed:
                        setattr(team, k, values[k])
                    team.save(update_fields=changed)
            if dry:
                transaction.set_rollback(True)

        prefix = 'DRY RUN, nothing saved. ' if dry else ''
        self.stdout.write(self.style.SUCCESS(
            f"{prefix}Tech teams: {created} created, {updated} updated, {unchanged} unchanged"))
