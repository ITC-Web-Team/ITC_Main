import json
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction

from config.models import Body, CompetitionTeam

FIXTURES = Path(__file__).resolve().parents[2] / 'fixtures'
FIXTURE = FIXTURES / 'competitionteams.json'
LOGOS = FIXTURES / 'competition_logos'
CLUB = 0  # Body.type value for clubs


class Command(BaseCommand):
    help = (
        "Load the ITC competition teams (config/fixtures/competitionteams.json). Links each "
        "team to the club that runs its recruitment (matched by club name) and uploads a "
        "bundled logo only when the team has none. Safe to re-run. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument('--replace-logos', action='store_true', help='Overwrite a team\'s existing logo with the bundled one.')
        parser.add_argument('--dry-run', action='store_true', help='Show what would change without saving.')

    def find_club(self, needle):
        clubs = list(Body.objects.filter(type=CLUB, name__icontains=needle))
        if len(clubs) == 1:
            return clubs[0]
        if clubs:
            self.stdout.write(self.style.WARNING(f"    '{needle}' matches {len(clubs)} clubs, not linking one"))
        else:
            self.stdout.write(self.style.WARNING(f"    no club matches '{needle}', recruiting club left empty"))
        return None

    def handle(self, *args, **options):
        dry = options['dry_run']
        with open(FIXTURE, encoding='utf-8') as f:
            rows = json.load(f)

        created = updated = 0
        with transaction.atomic():
            for row in rows:
                club = self.find_club(row['club_match']) if row.get('club_match') else None
                defaults = {'focus': row['focus'], 'priority': row.get('priority', 0)}
                if row.get('description'):
                    defaults['description'] = row['description']
                if club is not None:
                    defaults['recruiting_club'] = club

                team = CompetitionTeam.objects.filter(name=row['name']).first()
                if team is None:
                    created += 1
                    self.stdout.write(f"  + create  {row['name']}  (recruits via {club.name if club else '-'})")
                    if dry:
                        continue
                    team = CompetitionTeam.objects.create(name=row['name'], **defaults)
                else:
                    updated += 1
                    self.stdout.write(f"  ~ update  {team.name}  (recruits via {club.name if club else '-'})")
                    if not dry:
                        for k, v in defaults.items():
                            setattr(team, k, v)
                        team.save()

                logo_file = LOGOS / row['logo'] if row.get('logo') else None
                if logo_file and logo_file.exists() and (options['replace_logos'] or not team.logo):
                    self.stdout.write(f"      uploading logo {logo_file.name}")
                    if not dry:
                        with open(logo_file, 'rb') as fh:
                            team.logo.save(logo_file.name, File(fh), save=True)
            if dry:
                transaction.set_rollback(True)

        prefix = 'DRY RUN, nothing saved. ' if dry else ''
        self.stdout.write(self.style.SUCCESS(f"{prefix}Competition teams: {created} created, {updated} updated"))
