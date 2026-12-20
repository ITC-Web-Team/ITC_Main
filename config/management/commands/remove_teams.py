from django.core.management.base import BaseCommand
from django.db import transaction

from config.models import Achievement, Body, Member

REMOVE = ['Team TorqueX', 'SPART (Solar Powered Airship Research Team)', 'Team Genesis']


class Command(BaseCommand):
    help = (
        "Delete Team TorqueX, SPART and Team Genesis, along with their members and "
        "achievements. Safe to re-run. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Show what would be deleted without deleting.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        with transaction.atomic():
            for name in REMOVE:
                body = Body.objects.filter(name__iexact=name).first()
                if body is None:
                    self.stdout.write(f"  = absent  {name}")
                    continue
                members = Member.objects.filter(body=body).count()
                achievements = Achievement.objects.filter(body=body).count()
                self.stdout.write(f"  - delete  {body.name}  ({members} members, {achievements} achievements)")
                if not dry:
                    body.delete()
            if dry:
                transaction.set_rollback(True)
        self.stdout.write(self.style.SUCCESS(('DRY RUN, nothing deleted. ' if dry else '') + 'Done.'))
